//! Test users for dev and staging.
//!
//! ## Why this exists
//!
//! The single migration is pure DDL, so a fresh database has nobody in it and
//! nobody can sign in. Until now the only way to get a working admin was the
//! hand-written `UPDATE users SET roles = ...` that `docs/routes.md` documents
//! as a manual SQL step.
//!
//! ## What it will and will not touch
//!
//! Accounts and the pathway catalogue — the two tables the schema has. Both
//! are things the frontend cannot fake for itself: nobody can sign in to a
//! fresh database, and `/admin/pathways` now renders rows rather than
//! `lib/mock/pathways.ts`, so an unseeded database draws an empty grid under a
//! "0 pathways" badge.
//!
//! The six pathways here are a transcription of that fixture, which stays in
//! the repo and stays authoritative for everything else: only the LIST moved.
//! The pathway detail page, its curriculum, learners, overview and stats are
//! still mock, and so are the admin dashboard's pathway tile, the cohorts
//! pathway dropdown and `lib/mock/analytics.ts`. Every cohort, group, notice
//! and event on the admin screens still lives in the frontend's own process
//! memory (`apps/frontend/lib/mock/*`) with no table behind it.
//!
//! ## The guards, and why each is load-bearing
//!
//! 1. `AppEnv::is_seedable()` is an allow-list, because an unrecognised
//!    `APP_ENV` falls back to `Local` and a deny-list would then seed a
//!    misconfigured production box.
//! 2. `SEED_PASSWORD` unset means skip — THE ACCOUNTS. It does not gate the
//!    pathway catalogue, which needs no password, so a box with a misspelled
//!    `APP_ENV` would get six pathway rows on guard 1 alone. A deliberate
//!    trade: those rows are public, non-privileged content on fixed slugs,
//!    `ON CONFLICT DO NOTHING` means they can never overwrite a real pathway,
//!    and gating a catalogue on a password variable would make
//!    `SEED_PASSWORD` mean two unrelated things. An account carrying the admin
//!    role deserves a second guard; a draft pathway does not.
//!
//!    For accounts it is the guard that actually
//!    protects a production database, and it is worth being precise about why:
//!    guard 1 sits on top of a fallback and is only as good as the spelling of
//!    one environment variable, whereas this one demands positive evidence —
//!    a value nothing upstream can synthesise by accident. Production would
//!    have to both mis-set `APP_ENV` *and* define the password. It is also why
//!    nothing is committed.
//! 3. `pg_try_advisory_xact_lock`, because Railway does rolling replacements
//!    and two containers can boot against one database. `sqlx::migrate!` takes
//!    a lock internally; this would otherwise have none. Transaction-scoped, so
//!    Postgres drops it on commit or rollback and a pooled session cannot carry
//!    it into the next boot. `try_` rather than blocking: whoever holds it is
//!    already seeding, so move on instead of delaying the listener.
//! 4. Nothing here panics. `main` `.expect()`s on migration failure, and
//!    `railway.json` sets `restartPolicyMaxRetries: 3` — a panicking seeder
//!    would take staging down for good after three boots. Seeding is a
//!    convenience and must never stop the service starting.
//!
//! The lock is not the only thing keeping two replicas honest: the existence
//! query runs inside the same transaction, and `ON CONFLICT DO NOTHING` is the
//! atomic backstop underneath both.
//!
//! One transaction also makes the whole set all-or-nothing. A row that fails a
//! CHECK part-way through rolls the earlier inserts back rather than leaving a
//! half-seeded database that the next boot would read as "nothing missing here
//! but the one row that cannot be written" — verified by blocking the last
//! user and confirming zero rows land.
//!
//! ## Cost on a warm database
//!
//! `make dev-api` runs `cargo watch -x run`, so this fires on every file save —
//! dozens of times an hour — against a `pgdata` volume that outlives
//! `docker compose down`. So the warm path does one existence query and no
//! hashing at all.
//!
//! Measured, because two guesses were wrong before the cause turned up: a warm
//! boot spends ~35-45 ms here on macOS, and only ~4 ms of it is query time. The
//! rest is a *surplus Postgres connection*. `sqlx::migrate!` returns its pooled
//! connection from a spawned task that first awaits a ping, so when this code
//! calls `pool.acquire()` on the very next line the idle queue is still empty
//! and the pool opens a second socket rather than waiting. Proved by setting
//! `DB_MAX_CONNECTIONS=1`, which forces the acquire to wait for the migrator's
//! connection instead: the gap collapses to ~3.8 ms, reproducibly.
//!
//! It is left alone. The extra connect is mostly Docker Desktop's port-forward
//! and a Postgres backend `fork()` — on Railway's private network it is closer
//! to 5-15 ms — and either way it is immaterial against the multi-second
//! rebuild `cargo watch` does before each restart.
//!
//! ## The email domain is a security decision
//!
//! This argument used to be about OAuth account linking. Removing social login
//! did not retire it, only changed the mechanism: `handlers::auth::forgot_password`
//! also resolves by a plain `SELECT ... WHERE email = $1`, with no precondition
//! beyond receiving the mail. Seed a real address and whoever reads that inbox
//! can take the row over through the reset flow — inheriting its roles, admin
//! included. `example.com` is RFC 2606 reserved and unroutable, so nobody can
//! receive the code and the path is closed by construction. Do not change these
//! to a domain anyone can receive mail at.

use sqlx::PgPool;
use std::collections::HashMap;
use uuid::Uuid;

use crate::config::Config;
use crate::handlers::auth::argon2_hash;
use crate::models::pathway::{MODE_LIVE_COHORT, MODE_SELF_PACED, STATUS_DRAFT, STATUS_PUBLISHED};
use crate::models::user::{ROLE_ADMIN, ROLE_INSTRUCTOR, ROLE_STUDENT};

/// Arbitrary but fixed — any two processes must pick the same number for the
/// lock to mean anything.
const SEED_LOCK_KEY: i64 = 0x5EED_0001;

struct SeedUser {
    /// Lowercase. Every entry point normalises with `.trim().to_lowercase()`
    /// and the UNIQUE index is on the raw column, so a mixed-case row would be
    /// invisible to login and would fail to collide where colliding is the
    /// point.
    email: &'static str,
    name: &'static str,
    roles: &'static [&'static str],
    /// `false` gives a NULL `password_hash`. Login refuses such a row outright,
    /// so the account's only way in is `/auth/forgot-password` — and this
    /// fixture is the only thing that exercises that branch end to end.
    has_password: bool,
}

const SEED_USERS: &[SeedUser] = &[
    SeedUser {
        email: "admin@example.com",
        name: "Ada Admin",
        roles: &[ROLE_STUDENT, ROLE_ADMIN],
        has_password: true,
    },
    SeedUser {
        email: "instructor@example.com",
        name: "Ivan Instructor",
        roles: &[ROLE_INSTRUCTOR],
        has_password: true,
    },
    SeedUser {
        email: "student@example.com",
        name: "Sam Student",
        roles: &[ROLE_STUDENT],
        has_password: true,
    },
    SeedUser {
        email: "no-password@example.com",
        name: "Nora Nopassword",
        roles: &[ROLE_STUDENT],
        has_password: false,
    },
];

/// Insert anything missing. Never fails the caller.
pub async fn run(pool: &PgPool, cfg: &Config) {
    if !cfg.app_env.is_seedable() {
        return;
    }

    if let Err(err) = seed(pool, cfg).await {
        // Deliberately not fatal — see guard 4.
        tracing::error!(error = %err, "Seeding failed; continuing without it");
    }
}

async fn seed(pool: &PgPool, cfg: &Config) -> Result<(), sqlx::Error> {
    // One transaction for the lock and the work. An early return rolls it
    // back, which is also what releases the lock — there is no unlock to
    // forget, and no way for a failure here to strand it on a pooled session.
    let mut tx = pool.begin().await?;

    let locked: bool = sqlx::query_scalar!("SELECT pg_try_advisory_xact_lock($1)", SEED_LOCK_KEY)
        .fetch_one(&mut *tx)
        .await?
        .unwrap_or(false);

    if !locked {
        tracing::info!("Another process holds the seed lock; skipping");
        return Ok(());
    }

    // All unconditional: none of this needs a password, and an unseeded
    // database draws an empty grid, an empty curriculum and a "0 users"
    // roster. Order matters — curriculum needs its pathway, enrolments need
    // both their learner and their pathway.
    seed_pathways(&mut tx).await?;
    seed_curriculum(&mut tx).await?;
    seed_learners(&mut tx).await?;
    seed_enrolments(&mut tx).await?;

    // Guard 2 covers accounts only — see the module docs.
    match cfg.seed_password.as_deref() {
        Some(password) => seed_users(&mut tx, password).await?,
        None => tracing::info!(
            env = %cfg.app_env,
            "SEED_PASSWORD is not set, so no test users were seeded"
        ),
    }

    tx.commit().await?;

    Ok(())
}

async fn seed_users(tx: &mut sqlx::PgTransaction<'_>, password: &str) -> Result<(), sqlx::Error> {
    let emails: Vec<&str> = SEED_USERS.iter().map(|u| u.email).collect();
    let existing: std::collections::HashSet<String> = sqlx::query_scalar!(
        "SELECT email FROM users WHERE email = ANY($1)",
        &emails as &[&str]
    )
    .fetch_all(&mut **tx)
    .await?
    .into_iter()
    .collect();

    let missing: Vec<&SeedUser> = SEED_USERS
        .iter()
        .filter(|u| !existing.contains(u.email))
        .collect();

    // The warm path ends here, before any hashing.
    if missing.is_empty() {
        return Ok(());
    }

    // Hashed once rather than once per user: argon2 is deliberately expensive
    // (~100 ms a call) and the input never varies, so three calls would burn
    // ~200 ms proving the same thing twice. The password users therefore share
    // a salt and a hash, which leaks nothing — they already share a password
    // that whoever set `SEED_PASSWORD` knows.
    let hash = match argon2_hash(password.to_string()).await {
        Ok(hash) => hash,
        Err(_) => {
            // `argon2_hash` returns a `StatusCode`, which carries no cause
            // worth logging. See its docblock.
            tracing::error!("Could not hash SEED_PASSWORD; no test users were seeded");
            return Ok(());
        }
    };

    let mut created = Vec::with_capacity(missing.len());

    for user in missing {
        let roles: Vec<String> = user.roles.iter().map(|r| r.to_string()).collect();

        // `ON CONFLICT` as well as the filter above: another replica may have
        // inserted between the two.
        let inserted = sqlx::query_scalar!(
            r#"INSERT INTO users (email, name, password_hash, roles)
               VALUES ($1, $2, $3, $4)
               ON CONFLICT (email) DO NOTHING
               RETURNING id"#,
            user.email,
            user.name,
            user.has_password.then_some(hash.as_str()),
            &roles as &[String]
        )
        .fetch_optional(&mut **tx)
        .await?;

        if inserted.is_some() {
            created.push(user.email);
        }
    }

    if !created.is_empty() {
        tracing::info!(
            users = %created.join(", "),
            "Seeded test users; they share the SEED_PASSWORD value"
        );
    }

    Ok(())
}

struct SeedPathway {
    slug: &'static str,
    title: &'static str,
    description: &'static str,
    level: &'static str,
    status: &'static str,
    duration_weeks: i32,
    modes: &'static [&'static str],
}

/// The six pathways the Academy Pathways grid drew from
/// `apps/frontend/lib/mock/pathways.ts` before there was a table. Slugs and
/// titles come from `lib/data/pathways.ts` (`PATHWAY_OPTIONS`), which is the
/// one vocabulary; the rest from the fixture built on top of it.
///
/// Order is the design's, and the insert ages each row a minute older than the
/// one above, so `list_pathways`'s `ORDER BY created_at DESC` reproduces the
/// grid exactly — and a pathway created through the wizard lands at the top,
/// which is where `addPathway`'s `unshift` put it. Without that, all six would
/// share the transaction's `NOW()` and the order would be whatever Postgres
/// felt like.
///
/// `cover_url` is not a field: every one is `/images/pathways/<slug>.webp`,
/// derived below exactly as the fixture's `option()` helper derived it.
const SEED_PATHWAYS: &[SeedPathway] = &[
    SeedPathway {
        slug: "mastering-bitcoin",
        title: "Mastering Bitcoin",
        description: "Theory-based study of Bitcoin fundamentals",
        // The index card drew "Beginner" and the detail header "Intermediate"
        // for this one pathway; the fixture resolved it to Intermediate because
        // the detail page is the more specific screen. Kept.
        level: "Intermediate",
        status: STATUS_PUBLISHED,
        duration_weeks: 8,
        modes: &[MODE_LIVE_COHORT, MODE_SELF_PACED],
    },
    SeedPathway {
        slug: "bitcoin-from-cli",
        title: "Bitcoin from CLI",
        description: "Hands-on learning with bitcoin-cli",
        level: "Intermediate",
        status: STATUS_DRAFT,
        duration_weeks: 7,
        modes: &[MODE_LIVE_COHORT, MODE_SELF_PACED],
    },
    SeedPathway {
        slug: "rust-for-bitcoiners",
        title: "Rust for Bitcoiners",
        description: "Learn Rust to contribute to Bitcoin open-source",
        level: "Int./Adv.",
        status: STATUS_DRAFT,
        duration_weeks: 6,
        modes: &[MODE_LIVE_COHORT],
    },
    SeedPathway {
        slug: "language-clubs",
        title: "Language Clubs",
        description: "Learn programming languages used in Bitcoin development (Python, C++)",
        level: "Int./Adv.",
        status: STATUS_PUBLISHED,
        duration_weeks: 6,
        modes: &[MODE_LIVE_COHORT, MODE_SELF_PACED],
    },
    SeedPathway {
        slug: "open-source-fellowship",
        title: "Open Source Fellowship",
        description: "Immersive contribution-driven program for top pathway performers",
        level: "Advanced",
        status: STATUS_PUBLISHED,
        duration_weeks: 10,
        modes: &[MODE_LIVE_COHORT],
    },
    SeedPathway {
        slug: "start-your-career-in-boss-challenge",
        title: "Start Your Career in BOSS Challenge",
        description: "Intensive program to build proof of work in OSS",
        level: "All Levels",
        status: STATUS_DRAFT,
        duration_weeks: 4,
        modes: &[MODE_LIVE_COHORT, MODE_SELF_PACED],
    },
];

async fn seed_pathways(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let slugs: Vec<&str> = SEED_PATHWAYS.iter().map(|p| p.slug).collect();
    let existing: std::collections::HashSet<String> = sqlx::query_scalar!(
        "SELECT slug FROM pathways WHERE slug = ANY($1)",
        &slugs as &[&str]
    )
    .fetch_all(&mut **tx)
    .await?
    .into_iter()
    .collect();

    let mut created = Vec::new();

    for (index, pathway) in SEED_PATHWAYS.iter().enumerate() {
        if existing.contains(pathway.slug) {
            continue;
        }

        let modes: Vec<String> = pathway.modes.iter().map(|m| m.to_string()).collect();
        let cover_url = format!("/images/pathways/{}.webp", pathway.slug);
        let age_minutes = index as i32;

        // `ON CONFLICT` as well as the filter above: another replica may have
        // inserted between the two.
        let inserted = sqlx::query_scalar!(
            r#"INSERT INTO pathways (slug, title, description, level, status,
                                     duration_weeks, modes, cover_url,
                                     created_at, updated_at)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8,
                            NOW() - make_interval(mins => $9), NOW())
               ON CONFLICT (slug) DO NOTHING
                 RETURNING slug"#,
            pathway.slug,
            pathway.title,
            pathway.description,
            pathway.level,
            pathway.status,
            pathway.duration_weeks,
            &modes as &[String],
            &cover_url,
            age_minutes
        )
        .fetch_optional(&mut **tx)
        .await?;

        if inserted.is_some() {
            created.push(pathway.slug);
        }
    }

    if !created.is_empty() {
        tracing::info!(pathways = %created.join(", "), "Seeded pathways");
    }

    Ok(())
}

/// The pathway whose curriculum and roster the fixtures populated. Every other
/// pathway rendered the empty state, and still does.
const SEED_CURRICULUM_SLUG: &str = "mastering-bitcoin";

struct SeedWeek {
    title: &'static str,
    published: bool,
    /// Only meaningful when `published`. Week 1's fixture `timing` read
    /// "12 hours ago", which the wizard's own `timingLabel` has no branch for
    /// — it is a relative render of a real publication instant, so it is
    /// seeded as one and will honestly drift to "13 hours ago".
    published_hours_ago: i32,
    scheduled: bool,
    publish_by: &'static str,
    publish_date: Option<&'static str>,
    publish_time: Option<&'static str>,
    timezone: &'static str,
    timezone_label: &'static str,
    days_after_enrolment: Option<i32>,
    lectures: &'static [&'static str],
}

/// The five weeks of Mastering Bitcoin, transcribed from
/// `apps/frontend/lib/mock/pathways.ts`.
///
/// Titles really are all "Week Title" — that is the fixture, not a placeholder
/// left here by accident.
///
/// One divergence, deliberate and unavoidable: week 3's fixture string read
/// "To be published on 2026-08-24 12:00PM GMT+1", which is hand-written comp
/// copy in a format the wizard cannot produce — its time input is `HH:mm` and
/// its zone labels look like "(GMT+01:00) Africa/Lagos". The structured values
/// below are what the wizard would collect, so it renders as
/// "...2026-08-24 12:00 (GMT+01:00) Africa/Lagos". Do not write a parser to
/// reproduce the comp string.
const SEED_WEEKS: &[SeedWeek] = &[
    SeedWeek {
        title: "Week Title",
        published: true,
        published_hours_ago: 12,
        scheduled: false,
        publish_by: "date",
        publish_date: None,
        publish_time: None,
        timezone: "",
        timezone_label: "",
        days_after_enrolment: None,
        lectures: &[
            "Study Materials",
            "Discussion Questions",
            "Weekly Gameplan",
            "Assignments",
        ],
    },
    SeedWeek {
        title: "Week Title",
        published: false,
        published_hours_ago: 0,
        scheduled: true,
        publish_by: "days",
        publish_date: None,
        publish_time: None,
        timezone: "",
        timezone_label: "",
        days_after_enrolment: Some(7),
        lectures: &[],
    },
    SeedWeek {
        title: "Week Title",
        published: false,
        published_hours_ago: 0,
        scheduled: true,
        publish_by: "date",
        publish_date: Some("2026-08-24"),
        publish_time: Some("12:00"),
        timezone: "Africa/Lagos",
        timezone_label: "(GMT+01:00) Africa/Lagos",
        days_after_enrolment: None,
        lectures: &[],
    },
    SeedWeek {
        title: "Week Title",
        published: false,
        published_hours_ago: 0,
        scheduled: true,
        publish_by: "days",
        publish_date: None,
        publish_time: None,
        timezone: "",
        timezone_label: "",
        days_after_enrolment: Some(14),
        lectures: &[],
    },
    SeedWeek {
        title: "Week Title",
        published: false,
        published_hours_ago: 0,
        scheduled: true,
        publish_by: "days",
        publish_date: None,
        publish_time: None,
        timezone: "",
        timezone_label: "",
        days_after_enrolment: Some(21),
        lectures: &[],
    },
];

/// Both curriculum and enrolments key off one pathway, and both bail if it is
/// missing. Same transaction, same advisory lock, so the second answer cannot
/// differ from the first.
async fn pathway_exists(tx: &mut sqlx::PgTransaction<'_>, slug: &str) -> Result<bool, sqlx::Error> {
    Ok(sqlx::query_scalar!(
        "SELECT EXISTS(SELECT 1 FROM pathways WHERE slug = $1)",
        slug
    )
    .fetch_one(&mut **tx)
    .await?
    .unwrap_or(false))
}

/// All-or-nothing per pathway, not row by row.
///
/// Weeks and lectures have no natural key — `w1`/`i1` were frontend strings
/// and the primary keys are generated — so "insert what is missing" is not
/// defined for them the way it is for a slug or an email. One existence check
/// instead, which also means this never fights an admin who has edited the
/// curriculum since it was seeded.
///
/// That guard is also what makes the inserts below the plain form: with the
/// advisory lock and the single transaction, the conflict cannot happen, so
/// there is no `ON CONFLICT DO NOTHING RETURNING` yielding `None` and leaving
/// a child insert with no parent id.
async fn seed_curriculum(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let seeded: bool = sqlx::query_scalar!(
        "SELECT EXISTS(SELECT 1 FROM pathway_weeks WHERE pathway_slug = $1)",
        SEED_CURRICULUM_SLUG
    )
    .fetch_one(&mut **tx)
    .await?
    .unwrap_or(false);

    if seeded {
        return Ok(());
    }

    if !pathway_exists(tx, SEED_CURRICULUM_SLUG).await? {
        return Ok(());
    }

    for (index, week) in SEED_WEEKS.iter().enumerate() {
        let publish_date = week
            .publish_date
            .map(|d| d.parse::<chrono::NaiveDate>())
            .transpose()
            .expect("SEED_WEEKS publish_date must be yyyy-mm-dd");
        let publish_time = week
            .publish_time
            .map(|t| t.parse::<chrono::NaiveTime>())
            .transpose()
            .expect("SEED_WEEKS publish_time must be HH:MM");

        let week_id: Uuid = sqlx::query_scalar!(
            r#"INSERT INTO pathway_weeks (pathway_slug, position, title, published,
                                          published_at, scheduled, publish_by,
                                          publish_date, publish_time, timezone,
                                          timezone_label, days_after_enrolment)
                    VALUES ($1, $2, $3, $4,
                            CASE WHEN $4 THEN NOW() - make_interval(hours => $5) END,
                            $6, $7, $8, $9, $10, $11, $12)
                 RETURNING id"#,
            SEED_CURRICULUM_SLUG,
            index as i32,
            week.title,
            week.published,
            week.published_hours_ago,
            week.scheduled,
            week.publish_by,
            publish_date,
            publish_time,
            week.timezone,
            week.timezone_label,
            week.days_after_enrolment,
        )
        .fetch_one(&mut **tx)
        .await?;

        for (position, title) in week.lectures.iter().enumerate() {
            sqlx::query!(
                r#"INSERT INTO pathway_lectures (week_id, position, title, description)
                        VALUES ($1, $2, $3, 'Brief description of lecture')"#,
                week_id,
                position as i32,
                title,
            )
            .execute(&mut **tx)
            .await?;
        }
    }

    // No block seeding: the fixture has zero blocks on every lecture. A loop
    // here would be dead code pretending to be data.

    tracing::info!(
        pathway = SEED_CURRICULUM_SLUG,
        weeks = SEED_WEEKS.len(),
        "Seeded curriculum"
    );

    Ok(())
}

struct SeedLearner {
    name: &'static str,
    /// `@example.com`, and that is a security decision rather than tidiness.
    /// The fixture used real-looking addresses — `gloria@gmail.com` and six
    /// more — and `handlers::auth::forgot_password` resolves by email alone,
    /// so seeding those would let whoever reads that inbox take the account.
    /// RFC 2606 reserved, unroutable, nobody can receive the code.
    email: &'static str,
    country: &'static str,
    github_handle: &'static str,
    discord_handle: &'static str,
    progress: i32,
    homegroup: &'static str,
    status: &'static str,
}

/// Twenty learners: the seven the roster drew, transcribed from the fixture
/// with their email domains rewritten, plus thirteen more.
///
/// The first seven are verbatim and stay in their original order, so the
/// screen still opens on the roster the comp drew. The rest exist so the list
/// paginates — at a page size of ten, seven rows never exercised the
/// pagination the design draws, and a roster is the one screen where "does
/// page two work" is worth being able to answer.
///
/// All still live-cohort, so the Self-paced tab keeps showing the empty state
/// the design specifies. Splitting them across modes is a one-line change if
/// both tabs should be populated.
///
/// Passwordless, like `no-password@example.com`: login refuses a NULL hash
/// outright, so these cannot be signed into, and they therefore need no
/// `SEED_PASSWORD` and seed unconditionally. They are content in the same
/// sense the pathway catalogue is — an unseeded roster is an empty tab under a
/// "0 users" badge. They deliberately do NOT join `SEED_USERS`, which is
/// password-gated by design.
const SEED_LEARNERS: &[SeedLearner] = &[
    SeedLearner {
        name: "Gloria Yusuf",
        email: "gloria@example.com",
        country: "NG",
        github_handle: "gloriayusuf",
        discord_handle: "gloriayusuf",
        progress: 70,
        homegroup: "Homegroup A",
        status: "on-track",
    },
    SeedLearner {
        name: "Abubakar Yusuf",
        email: "yusufabubakar@example.com",
        country: "GH",
        github_handle: "abubakaryusuf",
        discord_handle: "abubakaryusuf",
        progress: 50,
        homegroup: "Homegroup B",
        status: "on-track",
    },
    SeedLearner {
        name: "Kofi Appiah",
        email: "appiahkofy@example.com",
        country: "UG",
        github_handle: "kofiappiah",
        discord_handle: "kofiappiah",
        progress: 100,
        homegroup: "Homegroup C",
        status: "completed",
    },
    SeedLearner {
        name: "Fatima Diallo",
        email: "diallof@example.com",
        country: "KE",
        github_handle: "fatimadiallo",
        discord_handle: "fatimadiallo",
        progress: 30,
        homegroup: "Homegroup D",
        status: "behind",
    },
    SeedLearner {
        name: "Eliah Kiprop",
        email: "eliahkiprop@example.com",
        country: "EG",
        github_handle: "eliahkiprop",
        discord_handle: "eliahkiprop",
        progress: 40,
        homegroup: "Homegroup E",
        status: "behind",
    },
    SeedLearner {
        name: "Zainab Alao",
        email: "zeealao@example.com",
        country: "NG",
        github_handle: "zainabalao",
        discord_handle: "zainabalao",
        progress: 10,
        homegroup: "Homegroup A",
        status: "at-risk",
    },
    SeedLearner {
        name: "Chinedu Okafor",
        email: "chineduokafor@example.com",
        country: "RW",
        github_handle: "chineduokafor",
        discord_handle: "chineduokafor",
        progress: 20,
        homegroup: "Homegroup B",
        status: "at-risk",
    },
    SeedLearner {
        name: "Amara Nwosu",
        email: "amaranwosu@example.com",
        country: "NG",
        github_handle: "amaranwosu",
        discord_handle: "amaranwosu",
        progress: 85,
        homegroup: "Homegroup C",
        status: "on-track",
    },
    SeedLearner {
        name: "Thabo Molefe",
        email: "thabomolefe@example.com",
        country: "ZA",
        github_handle: "thabomolefe",
        discord_handle: "thabomolefe",
        progress: 65,
        homegroup: "Homegroup D",
        status: "on-track",
    },
    SeedLearner {
        name: "Aisha Bello",
        email: "aishabello@example.com",
        country: "NG",
        github_handle: "aishabello",
        discord_handle: "aishabello",
        progress: 100,
        homegroup: "Homegroup A",
        status: "completed",
    },
    SeedLearner {
        name: "Samuel Mwangi",
        email: "samuelmwangi@example.com",
        country: "KE",
        github_handle: "samuelmwangi",
        discord_handle: "samuelmwangi",
        progress: 45,
        homegroup: "Homegroup B",
        status: "behind",
    },
    SeedLearner {
        name: "Ngozi Eze",
        email: "ngozieze@example.com",
        country: "NG",
        github_handle: "ngozieze",
        discord_handle: "ngozieze",
        progress: 90,
        homegroup: "Homegroup E",
        status: "on-track",
    },
    SeedLearner {
        name: "Yaw Mensah",
        email: "yawmensah@example.com",
        country: "GH",
        github_handle: "yawmensah",
        discord_handle: "yawmensah",
        progress: 15,
        homegroup: "Homegroup C",
        status: "at-risk",
    },
    SeedLearner {
        name: "Lerato Dlamini",
        email: "leratodlamini@example.com",
        country: "ZA",
        github_handle: "leratodlamini",
        discord_handle: "leratodlamini",
        progress: 55,
        homegroup: "Homegroup D",
        status: "on-track",
    },
    SeedLearner {
        name: "Ibrahim Traore",
        email: "ibrahimtraore@example.com",
        country: "BF",
        github_handle: "ibrahimtraore",
        discord_handle: "ibrahimtraore",
        progress: 100,
        homegroup: "Homegroup A",
        status: "completed",
    },
    SeedLearner {
        name: "Grace Achieng",
        email: "graceachieng@example.com",
        country: "KE",
        github_handle: "graceachieng",
        discord_handle: "graceachieng",
        progress: 35,
        homegroup: "Homegroup B",
        status: "behind",
    },
    SeedLearner {
        name: "Tendai Moyo",
        email: "tendaimoyo@example.com",
        country: "ZW",
        github_handle: "tendaimoyo",
        discord_handle: "tendaimoyo",
        progress: 5,
        homegroup: "Homegroup E",
        status: "suspended",
    },
    SeedLearner {
        name: "Hawa Sesay",
        email: "hawasesay@example.com",
        country: "SL",
        github_handle: "hawasesay",
        discord_handle: "hawasesay",
        progress: 75,
        homegroup: "Homegroup C",
        status: "on-track",
    },
    SeedLearner {
        name: "Emeka Obi",
        email: "emekaobi@example.com",
        country: "NG",
        github_handle: "emekaobi",
        discord_handle: "emekaobi",
        progress: 25,
        homegroup: "Homegroup D",
        status: "at-risk",
    },
    SeedLearner {
        name: "Miriam Haile",
        email: "miriamhaile@example.com",
        country: "ET",
        github_handle: "miriamhaile",
        discord_handle: "miriamhaile",
        progress: 60,
        homegroup: "Homegroup A",
        status: "on-track",
    },
];

async fn seed_learners(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let emails: Vec<&str> = SEED_LEARNERS.iter().map(|l| l.email).collect();
    let existing: std::collections::HashSet<String> = sqlx::query_scalar!(
        "SELECT email FROM users WHERE email = ANY($1)",
        &emails as &[&str]
    )
    .fetch_all(&mut **tx)
    .await?
    .into_iter()
    .collect();

    let mut created = Vec::new();

    for learner in SEED_LEARNERS {
        if existing.contains(learner.email) {
            continue;
        }

        let roles = vec![ROLE_STUDENT.to_string()];

        // `pathway` and `engagement_mode` left NULL on purpose: `enrolments`
        // is the source of truth for both, and writing them here would create
        // rows the backfill-and-drop follow-up then has to clean up.
        let inserted = sqlx::query_scalar!(
            r#"INSERT INTO users (email, name, roles, country, github_handle, discord_handle)
                    VALUES ($1, $2, $3, $4, $5, $6)
               ON CONFLICT (email) DO NOTHING
                 RETURNING id"#,
            learner.email,
            learner.name,
            &roles as &[String],
            learner.country,
            learner.github_handle,
            learner.discord_handle,
        )
        .fetch_optional(&mut **tx)
        .await?;

        if inserted.is_some() {
            created.push(learner.email);
        }
    }

    if !created.is_empty() {
        tracing::info!(learners = %created.join(", "), "Seeded learner accounts");
    }

    Ok(())
}

async fn seed_enrolments(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    if !pathway_exists(tx, SEED_CURRICULUM_SLUG).await? {
        return Ok(());
    }

    // The warm-path exit the other passes have. Without it this was the one
    // pass that re-read 20 user ids and issued 20 no-op INSERTs on every
    // `cargo watch` rebuild — 22 of the seed phase's 29 round trips.
    let seeded: bool = sqlx::query_scalar!(
        "SELECT EXISTS(SELECT 1 FROM enrolments WHERE pathway_slug = $1)",
        SEED_CURRICULUM_SLUG
    )
    .fetch_one(&mut **tx)
    .await?
    .unwrap_or(false);

    if seeded {
        return Ok(());
    }

    // Resolved by SELECT rather than collected from `seed_learners`, which
    // may have inserted nothing if the accounts already existed.
    let emails: Vec<&str> = SEED_LEARNERS.iter().map(|l| l.email).collect();
    let rows = sqlx::query!(
        "SELECT id, email FROM users WHERE email = ANY($1)",
        &emails as &[&str]
    )
    .fetch_all(&mut **tx)
    .await?;

    let by_email: HashMap<String, Uuid> = rows.into_iter().map(|row| (row.email, row.id)).collect();

    let mut created = 0usize;

    for (index, learner) in SEED_LEARNERS.iter().enumerate() {
        let Some(user_id) = by_email.get(learner.email) else {
            continue;
        };

        // Each row a second older than the one above, so `ORDER BY enrolled_on
        // DESC` reproduces the fixture's roster order — the same trick the
        // pathway seed uses for the grid. Anchored at midday so subtracting
        // seconds cannot roll the displayed date back to the 23rd.
        //
        // All live-cohort. The fixture handed the SAME learner array to both
        // modes, so all seven showed under each — impossible against a table
        // without seeding fourteen rows and double-counting the badge. The
        // self-paced tab therefore shows the empty state the design already
        // draws, and the header reads live 7 / self 0 / total 7 from real rows.
        let inserted = sqlx::query_scalar!(
            r#"INSERT INTO enrolments (user_id, pathway_slug, mode, status, progress,
                                       homegroup, enrolled_on)
                    VALUES ($1, $2, $3, $4, $5, $6,
                            TIMESTAMPTZ '2024-06-24 12:00:00+00'
                              - make_interval(secs => $7))
               ON CONFLICT (user_id, pathway_slug) DO NOTHING
                 RETURNING id"#,
            user_id,
            SEED_CURRICULUM_SLUG,
            MODE_LIVE_COHORT,
            learner.status,
            learner.progress,
            learner.homegroup,
            index as f64,
        )
        .fetch_optional(&mut **tx)
        .await?;

        if inserted.is_some() {
            created += 1;
        }
    }

    if created > 0 {
        tracing::info!(
            count = created,
            pathway = SEED_CURRICULUM_SLUG,
            "Seeded enrolments"
        );
    }

    Ok(())
}
