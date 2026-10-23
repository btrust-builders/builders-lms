//! Seed data for dev and staging: the pathway catalogue and test content.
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
//! Nothing at all in production: its catalogue is whatever admins create, and
//! the onboarding picker lists only what they publish.
//!
//! **The pathway catalogue** (`seed_pathways`), which the onboarding picker
//! reads through `GET /catalogue/pathways`. It runs once: if `pathways` holds
//! ANY row it does nothing, so a catalogue someone has curated is never
//! touched, and a deleted seed pathway is not resurrected on the next boot.
//!
//! **The test content**: accounts, learners, curriculum, enrolments, cohorts,
//! groups, notices and events — what every admin screen reads, all of it from
//! tables now (no screen reads a frontend fixture any more).
//!
//! ## The guards, and why each is load-bearing
//!
//! 1. `AppEnv::is_seedable()` is an allow-list, because an unrecognised
//!    `APP_ENV` falls back to `Local` and a deny-list would then seed a
//!    misconfigured production box.
//! 2. `SEED_PASSWORD` unset means skip — THE ACCOUNTS. It does not gate the
//!    catalogue or the rest of the dev content, which need no password:
//!    gating learners and cohorts on a password variable would make
//!    `SEED_PASSWORD` mean two unrelated things. An account carrying the admin role deserves a second
//!    guard; a fictional learner does not.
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
use crate::models::user::{ROLE_ADMIN, ROLE_FACULTY, ROLE_STUDENT};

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
        email: "faculty@example.com",
        name: "Fiona Faculty",
        roles: &[ROLE_FACULTY],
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

    // None of this needs a password, and an unseeded database draws an empty
    // grid, an empty curriculum and a "0 users" roster. Order matters —
    // curriculum needs its pathway, enrolments need both their learner and
    // their pathway.
    seed_pathways(&mut tx).await?;
    seed_curriculum(&mut tx).await?;
    seed_faculty_users(&mut tx).await?;
    seed_learners(&mut tx).await?;
    seed_enrolments(&mut tx).await?;
    seed_self_paced_enrolments(&mut tx).await?;
    // After the enrolments it places into "MB - Cohort 1", and after the
    // faculty accounts it assigns.
    seed_cohorts(&mut tx).await?;
    seed_overview(&mut tx).await?;
    // After the cohorts its groups belong to.
    seed_groups(&mut tx).await?;
    seed_notices(&mut tx).await?;
    // After the faculty accounts that host its events.
    seed_events(&mut tx).await?;

    // Guard 2 covers accounts only — see the module docs.
    match cfg.seed_password.as_deref() {
        Some(password) => {
            seed_users(&mut tx, password).await?;
            // After the account it assigns, and after the cohorts.
            seed_test_faculty_cohorts(&mut tx).await?;
        }
        None => tracing::info!(
            env = %cfg.app_env,
            "SEED_PASSWORD is not set, so no test users were seeded"
        ),
    }

    tx.commit().await?;

    Ok(())
}

/// The cohorts the `faculty@example.com` test login teaches: MB (a full
/// roster with homegroups) and RB (an empty one), so both faculty states can be
/// signed into.
const TEST_FACULTY_COHORTS: &[&str] = &["MB - Cohort 1", "RB - Cohort 1"];

/// Assign the faculty test login to `TEST_FACULTY_COHORTS`.
///
/// Its own idempotent step rather than an entry in `SEED_COHORTS`' faculty
/// lists: those are written only when a cohort is first created, so a database
/// seeded before this existed would never pick it up. Matched by title, not
/// slug, because a slug may have been suffixed on collision.
async fn seed_test_faculty_cohorts(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    sqlx::query!(
        "INSERT INTO cohort_faculty (cohort_id, user_id, role, added_on)
              SELECT c.id, u.id, 'Bitcoin Educator', DATE '2026-06-24'
                FROM cohorts c, users u
               WHERE c.title = ANY($1) AND u.email = 'faculty@example.com'
         ON CONFLICT (cohort_id, user_id) DO NOTHING",
        TEST_FACULTY_COHORTS as &[&str],
    )
    .execute(&mut **tx)
    .await?;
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

        // `ON CONFLICT` as well as the emptiness check: the lock makes a race
        // unlikely, and this makes it harmless.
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

/// The six pathways the Academy Pathways grid drew before there was a table,
/// seeded into an empty catalogue.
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

/// The six pathways, only into an EMPTY table. Any row at all means the
/// catalogue exists — seeded earlier, or built by an admin — and is left
/// exactly as it is: no top-up of missing slugs, no resurrecting a pathway
/// someone deleted. One query on every later boot.
async fn seed_pathways(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let any = sqlx::query_scalar!(r#"SELECT EXISTS (SELECT 1 FROM pathways) AS "any!""#)
        .fetch_one(&mut **tx)
        .await?;
    if any {
        return Ok(());
    }

    let mut created = Vec::new();

    for (index, pathway) in SEED_PATHWAYS.iter().enumerate() {
        let modes: Vec<String> = pathway.modes.iter().map(|m| m.to_string()).collect();
        let cover_url = format!("/images/pathways/{}.webp", pathway.slug);
        let age_minutes = index as i32;

        // `ON CONFLICT` as well as the emptiness check: the lock makes a race
        // unlikely, and this makes it harmless.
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

/// How long each `completed` learner took, in days, in roster order.
///
/// `enrolments_completed_at_valid` requires a `completed` row to carry an
/// instant, so these are not optional. They are offsets from `enrolled_on`
/// rather than absolute dates because the figure they feed is a DURATION —
/// "Avg Completion Time", median — and an absolute date would make that
/// duration grow as the fixed `enrolled_on` recedes.
///
/// 38 / 41 / 45 gives a median of 41, which is the comp's number. That is a
/// chosen fixture, not a coincidence, and unlike the comp it is computed from
/// rows that exist.
///
/// Consequence worth knowing: "Total Learners Graduated **this quarter**"
/// reads 0 from October 2026, because `enrolled_on` is anchored in June–July
/// 2026 and these completions land in August–September. The comp says 320. 0
/// is what the rows say.
const SEED_COMPLETION_DAYS: [i32; 3] = [38, 41, 45];

/// Twenty learners: the seven the roster drew, transcribed from the fixture
/// with their email domains rewritten, plus thirteen more.
///
/// The first seven are verbatim and stay in their original order, so the
/// screen still opens on the roster the comp drew. The rest exist so the list
/// paginates — at a page size of ten, seven rows never exercised the
/// pagination the design draws, and a roster is the one screen where "does
/// page two work" is worth being able to answer.
///
/// All live-cohort on Mastering Bitcoin. Self-paced enrolments on OTHER
/// pathways are `SEED_SELF_PACED`, so a learner can be on both — one row per
/// (learner, pathway), which is the table's own rule.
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
    let mut completions = 0usize;

    for (index, learner) in SEED_LEARNERS.iter().enumerate() {
        let Some(user_id) = by_email.get(learner.email) else {
            continue;
        };

        // Required, not optional: `enrolments_completed_at_valid` makes
        // "completed with no instant" unrepresentable. Taken in roster order
        // so the median is the one `SEED_COMPLETION_DAYS` documents.
        let completed_days = if learner.status == "completed" {
            let days = SEED_COMPLETION_DAYS[completions % SEED_COMPLETION_DAYS.len()];
            completions += 1;
            Some(days)
        } else {
            None
        };

        // Each row two days older than the one above, so `ORDER BY
        // enrolled_on DESC` reproduces the fixture's roster order, and the
        // twenty spread across June and July 2026 — before "MB - Cohort 1"
        // starts on 3 August, and inside the Analytics chart's twelve months.
        // Literal, not `NOW()`-relative (lesson 49).
        //
        // All live-cohort. The fixture handed the SAME learner array to both
        // modes, so all seven showed under each — impossible against a table
        // without seeding fourteen rows and double-counting the badge. The
        // self-paced tab therefore shows the empty state the design already
        // draws, and the header reads live 7 / self 0 / total 7 from real rows.
        let inserted = sqlx::query_scalar!(
            // No group here: groups belong to cohorts, which are seeded after
            // this. `seed_groups` places each learner by `learner.homegroup`.
            r#"INSERT INTO enrolments (user_id, pathway_slug, mode, status, progress,
                                       enrolled_on, completed_at)
                    VALUES ($1, $2, $3, $4, $5,
                            TIMESTAMPTZ '2026-07-20 12:00:00+00'
                              - make_interval(days => $6),
                            -- `make_interval` is STRICT, so a NULL $7 makes the
                            -- whole sum NULL: not-completed needs no CASE.
                            TIMESTAMPTZ '2026-07-20 12:00:00+00'
                              - make_interval(days => $6)
                              + make_interval(days => $7::int))
               ON CONFLICT (user_id, pathway_slug) DO NOTHING
                 RETURNING id"#,
            user_id,
            SEED_CURRICULUM_SLUG,
            MODE_LIVE_COHORT,
            learner.status,
            learner.progress,
            index as i32 * 2,
            completed_days,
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

/// Self-paced enrolments: the extra thirteen seed learners plus one, on the
/// three other pathways that offer self-paced. They give the Analytics
/// Self-paced tab, its per-pathway bars and the monthly enrolments chart real
/// rows; the fixture's self-paced population was invented.
///
/// `enrolled_on` dates are literals spread from October 2025 to September
/// 2026 (lesson 49), so the chart's twelve months have bars. `completed_days`
/// is required exactly when the status is `completed` —
/// `enrolments_completed_at_valid`.
struct SeedSelfPaced {
    email: &'static str,
    pathway_slug: &'static str,
    status: &'static str,
    progress: i32,
    enrolled_on: &'static str,
    completed_days: Option<i32>,
}

const SEED_SELF_PACED: &[SeedSelfPaced] = &[
    SeedSelfPaced {
        email: "samuelmwangi@example.com",
        pathway_slug: "bitcoin-from-cli",
        status: "completed",
        progress: 100,
        enrolled_on: "2025-10-14",
        completed_days: Some(52),
    },
    SeedSelfPaced {
        email: "ngozieze@example.com",
        pathway_slug: "bitcoin-from-cli",
        status: "on-track",
        progress: 82,
        enrolled_on: "2025-11-03",
        completed_days: None,
    },
    SeedSelfPaced {
        email: "yawmensah@example.com",
        pathway_slug: "language-clubs",
        status: "on-track",
        progress: 64,
        enrolled_on: "2025-12-09",
        completed_days: None,
    },
    SeedSelfPaced {
        email: "leratodlamini@example.com",
        pathway_slug: "start-your-career-in-boss-challenge",
        status: "behind",
        progress: 38,
        enrolled_on: "2026-01-20",
        completed_days: None,
    },
    SeedSelfPaced {
        email: "ibrahimtraore@example.com",
        pathway_slug: "bitcoin-from-cli",
        status: "at-risk",
        progress: 12,
        enrolled_on: "2026-02-11",
        completed_days: None,
    },
    SeedSelfPaced {
        email: "graceachieng@example.com",
        pathway_slug: "language-clubs",
        status: "completed",
        progress: 100,
        enrolled_on: "2026-02-25",
        completed_days: Some(61),
    },
    SeedSelfPaced {
        email: "tendaimoyo@example.com",
        pathway_slug: "start-your-career-in-boss-challenge",
        status: "on-track",
        progress: 91,
        enrolled_on: "2026-03-17",
        completed_days: None,
    },
    SeedSelfPaced {
        email: "hawasesay@example.com",
        pathway_slug: "bitcoin-from-cli",
        status: "on-track",
        progress: 73,
        enrolled_on: "2026-04-08",
        completed_days: None,
    },
    SeedSelfPaced {
        email: "emekaobi@example.com",
        pathway_slug: "language-clubs",
        status: "suspended",
        progress: 20,
        enrolled_on: "2026-04-29",
        completed_days: None,
    },
    SeedSelfPaced {
        email: "miriamhaile@example.com",
        pathway_slug: "start-your-career-in-boss-challenge",
        status: "on-track",
        progress: 57,
        enrolled_on: "2026-05-19",
        completed_days: None,
    },
    SeedSelfPaced {
        email: "amaranwosu@example.com",
        pathway_slug: "bitcoin-from-cli",
        status: "behind",
        progress: 44,
        enrolled_on: "2026-06-23",
        completed_days: None,
    },
    SeedSelfPaced {
        email: "thabomolefe@example.com",
        pathway_slug: "language-clubs",
        status: "on-track",
        progress: 68,
        enrolled_on: "2026-07-28",
        completed_days: None,
    },
    SeedSelfPaced {
        email: "aishabello@example.com",
        pathway_slug: "start-your-career-in-boss-challenge",
        status: "at-risk",
        progress: 9,
        enrolled_on: "2026-08-18",
        completed_days: None,
    },
    SeedSelfPaced {
        email: "gloria@example.com",
        pathway_slug: "language-clubs",
        status: "on-track",
        progress: 30,
        enrolled_on: "2026-09-08",
        completed_days: None,
    },
];

/// The self-paced enrolments. All-or-nothing on "no self-paced enrolment
/// exists yet" — one query on a warm boot — and `ON CONFLICT DO NOTHING` per
/// row besides. A missing learner or pathway skips its row.
async fn seed_self_paced_enrolments(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let seeded = sqlx::query_scalar!(
        r#"SELECT EXISTS (SELECT 1 FROM enrolments WHERE mode = $1) AS "seeded!""#,
        MODE_SELF_PACED,
    )
    .fetch_one(&mut **tx)
    .await?;
    if seeded {
        return Ok(());
    }

    let mut created = 0usize;
    for row in SEED_SELF_PACED {
        let inserted = sqlx::query_scalar!(
            r#"INSERT INTO enrolments (user_id, pathway_slug, mode, status, progress,
                                       enrolled_on, completed_at)
                    SELECT u.id, p.slug, $3, $4, $5,
                           $6::text::date + TIME '12:00',
                           $6::text::date + TIME '12:00' + make_interval(days => $7::int)
                      FROM users u, pathways p
                     WHERE u.email = $1 AND p.slug = $2
               ON CONFLICT (user_id, pathway_slug) DO NOTHING
                 RETURNING id"#,
            row.email,
            row.pathway_slug,
            MODE_SELF_PACED,
            row.status,
            row.progress,
            row.enrolled_on,
            row.completed_days,
        )
        .fetch_optional(&mut **tx)
        .await?;
        created += usize::from(inserted.is_some());
    }

    if created > 0 {
        tracing::info!(count = created, "Seeded self-paced enrolments");
    }
    Ok(())
}

/* -------------------------------------------------------------------------- *
 * Overview tab
 * -------------------------------------------------------------------------- */

/// The five faculty the frontend once hardcoded as slugs, as real accounts
/// with the `faculty` role.
///
/// `@example.com` for the same reason the learners are: `forgot_password`
/// resolves by email alone, so seeding a real-looking address would let
/// whoever owns that inbox claim the account.
///
/// Passwordless, also like the learners. They are content — the Faculty card
/// needs someone to render — not test logins, and `SEED_USERS` is the
/// password-gated list.
struct SeedFaculty {
    email: &'static str,
    name: &'static str,
    /// The job title the card prints. Free text, per assignment; see the
    /// migration for why it cannot be `users.roles`.
    role: &'static str,
}

const SEED_FACULTY: &[SeedFaculty] = &[
    SeedFaculty {
        email: "joshjoshua@example.com",
        name: "Josh Joshua",
        role: "Faculty",
    },
    SeedFaculty {
        email: "mathewanders@example.com",
        name: "Mathew Anders",
        role: "Developer Advocate",
    },
    SeedFaculty {
        email: "conorstraff@example.com",
        name: "Conor Straff",
        role: "Bitcoin Developer",
    },
    SeedFaculty {
        email: "abdulwahab@example.com",
        name: "Abdul Wahab",
        role: "Developer Advocate",
    },
    SeedFaculty {
        email: "umarkol@example.com",
        name: "Umar Kol",
        role: "Bitcoin Developer",
    },
];

/// The pathway's learning objectives — per pathway, shown in both modes.
const SEED_OBJECTIVES: [&str; 4] = [
    // The typo is the comp's. Copied rather than corrected so the seed can be
    // diffed against the fixture it replaces; fix it in the UI, not here.
    "Expore how blockchain consensus and proof of work secure the network",
    "Manage keys, wallets, and transactions with sound custody practices",
    "Evaluate scaling solutions including the Lightning network",
    "Reason critically about Bitcoin's economics, risks, and security tradeoffs",
];

/// What the pathway asks of a self-paced learner moving up into its live
/// cohort. Drawn on the self-paced tab; a property of the pathway.
const SEED_ELIGIBILITY: [&str; 4] = [
    "Complete at least 80% of self-paced weekly assignments",
    "Maintain an average score of 75% or higher",
    "Submit an application with faculty endorsement",
    "Available live cohort seats for your pathway",
];

/// The six topics, once. Live cohort renders them as dated sessions, self-paced
/// as a weekly ladder — see `pathway_sessions` in the migration for why that is
/// one table.
///
/// `live_day` is a June/July THURSDAY, which the comp names in every session
/// line and in the self-paced "Office hours: Thursdays" link. The comp also
/// writes Jun 14, 21, 28 / Jul 5, 12 — correctly spaced a week apart, but
/// Sundays in 2026, the year the rest of the fixture dates use. The weekday is
/// derived at render, so one of the two had to give: the weekday is what the
/// design states and what a recurring class is actually pinned to, so these
/// are the real 2026 Thursdays and the day-of-month shifts by three.
///
/// Sessions 1 and 2 share a day, as the comp has them, so six sessions span
/// five Thursdays.
struct SeedSession {
    title: &'static str,
    live_day: &'static str,
    week: i32,
}

const SEED_SESSIONS: &[SeedSession] = &[
    SeedSession {
        title: "Intro to Bitcoin & Blockchain Fundamentals",
        live_day: "2026-06-11",
        week: 1,
    },
    SeedSession {
        title: "Wallets, Keys & Transactions",
        live_day: "2026-06-11",
        week: 2,
    },
    SeedSession {
        title: "Mining & Proof of Work Consensus",
        live_day: "2026-06-18",
        week: 3,
    },
    SeedSession {
        title: "The Lightning Network & Scaling",
        live_day: "2026-06-25",
        week: 4,
    },
    SeedSession {
        title: "Bitcoin Economics & Security Practices",
        live_day: "2026-07-02",
        week: 5,
    },
    SeedSession {
        title: "Capstone: Building on Bitcoin",
        live_day: "2026-07-09",
        week: 6,
    },
];

/// The live cohort's one community channel, and self-paced's three.
struct SeedLink {
    mode: &'static str,
    kind: &'static str,
    title: &'static str,
    handle: &'static str,
}

const SEED_LINKS: &[SeedLink] = &[
    SeedLink {
        mode: MODE_LIVE_COHORT,
        kind: "discord",
        title: "Live cohort community channel",
        handle: "Nostrdev-team-cohort",
    },
    SeedLink {
        mode: MODE_SELF_PACED,
        kind: "discord",
        title: "Pathway discord channel",
        handle: "Nostrdev-team",
    },
    SeedLink {
        mode: MODE_SELF_PACED,
        kind: "discord",
        title: "Self-paced community channel",
        handle: "Nostrdev-self-paced",
    },
    SeedLink {
        mode: MODE_SELF_PACED,
        kind: "video-call",
        title: "Office hours",
        handle: "Thursdays, 4:00-5:00 PM GMT • Details",
    },
];

/// The hour the design gives every live session and every breakout group.
const SESSION_STARTS_AT: &str = "16:00:00";
const SESSION_ENDS_AT: &str = "17:00:00";
const SESSION_TIMEZONE: &str = "Etc/GMT";
const SESSION_TIMEZONE_LABEL: &str = "GMT";

/// Faculty accounts, in ONE statement.
///
/// `unnest` over the two columns rather than an INSERT per person: this runs
/// on every boot, including every `cargo watch` rebuild, and five no-op
/// round trips per rebuild is what `seed_learners`' pre-SELECT exists to avoid.
/// One `ON CONFLICT DO NOTHING ... RETURNING` is one round trip warm or cold,
/// and the RETURNING says which were new.
async fn seed_faculty_users(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let emails: Vec<&str> = SEED_FACULTY.iter().map(|f| f.email).collect();
    let names: Vec<&str> = SEED_FACULTY.iter().map(|f| f.name).collect();
    let roles = vec![ROLE_FACULTY.to_string()];

    let created = sqlx::query_scalar!(
        r#"INSERT INTO users (email, name, roles)
                SELECT email, name, $3 FROM unnest($1::text[], $2::text[]) AS f(email, name)
           ON CONFLICT (email) DO NOTHING
             RETURNING email"#,
        &emails as &[&str],
        &names as &[&str],
        &roles as &[String],
    )
    .fetch_all(&mut **tx)
    .await?;

    if !created.is_empty() {
        tracing::info!(faculty = %created.join(", "), "Seeded faculty accounts");
    }

    Ok(())
}

/// The Overview tab's content for the fixture pathway.
///
/// All-or-nothing per pathway, like `seed_curriculum` and for the same reason:
/// none of these rows has a natural key, so "insert what is missing" is not
/// defined for them, and an admin who has since edited the tab must not be
/// fought on the next boot.
///
/// `objectives` and `eligibility` are columns, so they get their own guard —
/// an empty array is the "not seeded" signal, and `coalesce` would be wrong:
/// an admin who deletes every objective means it.
async fn seed_overview(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let objectives: Vec<String> = SEED_OBJECTIVES.iter().map(|s| s.to_string()).collect();
    let eligibility: Vec<String> = SEED_ELIGIBILITY.iter().map(|s| s.to_string()).collect();

    // `WHERE cardinality(objectives) = 0` is the idempotency guard: it writes
    // once and never again, without a separate round trip to ask.
    let filled = sqlx::query_scalar!(
        r#"UPDATE pathways SET objectives = $2, eligibility = $3, updated_at = NOW()
            WHERE slug = $1
              AND cardinality(objectives) = 0
              AND cardinality(eligibility) = 0
        RETURNING slug"#,
        SEED_CURRICULUM_SLUG,
        &objectives as &[String],
        &eligibility as &[String],
    )
    .fetch_optional(&mut **tx)
    .await?;

    if filled.is_some() {
        tracing::info!(
            pathway = SEED_CURRICULUM_SLUG,
            "Seeded objectives and eligibility"
        );
    }

    let seeded: bool = sqlx::query_scalar!(
        "SELECT EXISTS(SELECT 1 FROM pathway_sessions WHERE pathway_slug = $1)",
        SEED_CURRICULUM_SLUG
    )
    .fetch_one(&mut **tx)
    .await?
    .unwrap_or(false);

    // Asked only on the cold path. Sessions cannot exist without their
    // pathway — the FK — so a seeded pathway never pays for this, and the
    // objectives UPDATE above already touches nothing for a missing slug.
    if seeded || !pathway_exists(tx, SEED_CURRICULUM_SLUG).await? {
        return Ok(());
    }

    for (index, session) in SEED_SESSIONS.iter().enumerate() {
        // Live cohort: an absolute Thursday with a start and an end.
        sqlx::query!(
            r#"INSERT INTO pathway_sessions
                   (pathway_slug, mode, position, title, publish_by,
                    starts_on, starts_at, ends_at, timezone, timezone_label)
               VALUES ($1, $2, $3, $4, 'date',
                       $5::text::date, $6::text::time, $7::text::time, $8, $9)"#,
            SEED_CURRICULUM_SLUG,
            MODE_LIVE_COHORT,
            index as i32,
            format!("Session {}: {}", index + 1, session.title),
            session.live_day,
            SESSION_STARTS_AT,
            SESSION_ENDS_AT,
            SESSION_TIMEZONE,
            SESSION_TIMEZONE_LABEL,
        )
        .execute(&mut **tx)
        .await?;

        // Self-paced: the same topic as an offset from the start date. The
        // title loses its "Session N: " prefix, which is what the Pacing card
        // draws.
        sqlx::query!(
            r#"INSERT INTO pathway_sessions
                   (pathway_slug, mode, position, title, publish_by, days_after_start)
               VALUES ($1, $2, $3, $4, 'days', $5)"#,
            SEED_CURRICULUM_SLUG,
            MODE_SELF_PACED,
            index as i32,
            session.title,
            session.week * 7,
        )
        .execute(&mut **tx)
        .await?;
    }

    for (index, link) in SEED_LINKS.iter().enumerate() {
        sqlx::query!(
            r#"INSERT INTO pathway_external_links
                   (pathway_slug, mode, position, kind, title, handle)
               VALUES ($1, $2, $3, $4, $5, $6)"#,
            SEED_CURRICULUM_SLUG,
            link.mode,
            index as i32,
            link.kind,
            link.title,
            link.handle,
        )
        .execute(&mut **tx)
        .await?;
    }

    // One faculty assignment, as the comp draws: Josh Joshua on the live
    // cohort. The other four are accounts without an assignment, which is the
    // state the "Add" picker will work against.
    sqlx::query!(
        r#"INSERT INTO pathway_faculty (user_id, pathway_slug, mode, role, added_on)
                SELECT u.id, $1, $2, $3, DATE '2026-06-24'
                  FROM users u WHERE u.email = $4
           ON CONFLICT (user_id, pathway_slug) DO NOTHING"#,
        SEED_CURRICULUM_SLUG,
        MODE_LIVE_COHORT,
        SEED_FACULTY[0].role,
        SEED_FACULTY[0].email,
    )
    .execute(&mut **tx)
    .await?;

    tracing::info!(
        pathway = SEED_CURRICULUM_SLUG,
        "Seeded overview: sessions, links, faculty"
    );
    Ok(())
}

/* -------------------------------------------------------------------------- *
 * Cohorts
 * -------------------------------------------------------------------------- */

/// The six cohorts the fixture drew, one per pathway, chosen so every state
/// the cards draw is reachable: live, upcoming, two faculty, one, none.
///
/// Rosters are REAL: the 20 Mastering Bitcoin enrolments go into
/// "MB - Cohort 1" and the other five hold nobody, because nobody is enrolled
/// on those pathways. The fixture's 35 / 40 / 22 … were numbers a roster was
/// generated to match.
struct SeedCohort {
    pathway_slug: &'static str,
    title: &'static str,
    start: &'static str,
    end: &'static str,
    capacity: i32,
    published: bool,
    /// (faculty email, job title on this cohort)
    faculty: &'static [(&'static str, &'static str)],
}

const SEED_COHORTS: &[SeedCohort] = &[
    SeedCohort {
        pathway_slug: SEED_CURRICULUM_SLUG,
        title: "MB - Cohort 1",
        start: "2026-08-03",
        end: "2026-11-06",
        capacity: 40,
        published: true,
        faculty: &[
            ("joshjoshua@example.com", "Bitcoin Developer"),
            ("mathewanders@example.com", "Developer Advocate"),
        ],
    },
    SeedCohort {
        pathway_slug: "bitcoin-from-cli",
        title: "BC - Cohort 2",
        start: "2026-09-01",
        end: "2026-12-18",
        capacity: 40,
        published: true,
        faculty: &[("conorstraff@example.com", "Bitcoin Developer")],
    },
    SeedCohort {
        pathway_slug: "rust-for-bitcoiners",
        title: "RB - Cohort 1",
        start: "2026-07-13",
        end: "2026-10-16",
        capacity: 30,
        published: false,
        faculty: &[],
    },
    SeedCohort {
        pathway_slug: "language-clubs",
        title: "LC - Cohort 3",
        start: "2026-10-12",
        end: "2027-01-15",
        capacity: 50,
        published: false,
        faculty: &[
            ("abdulwahab@example.com", "Developer Advocate"),
            ("umarkol@example.com", "Bitcoin Developer"),
        ],
    },
    SeedCohort {
        pathway_slug: "open-source-fellowship",
        title: "OS - Cohort 1",
        start: "2026-11-02",
        end: "2027-02-05",
        capacity: 25,
        published: false,
        faculty: &[("joshjoshua@example.com", "Bitcoin Developer")],
    },
    SeedCohort {
        pathway_slug: "start-your-career-in-boss-challenge",
        title: "SB - Cohort 1",
        start: "2026-12-01",
        end: "2027-03-05",
        capacity: 60,
        published: false,
        faculty: &[
            ("mathewanders@example.com", "Developer Advocate"),
            ("conorstraff@example.com", "Bitcoin Developer"),
        ],
    },
];

/// Cohorts, their faculty, and the Mastering Bitcoin roster.
///
/// Idempotent per slug through `ON CONFLICT DO NOTHING ... RETURNING`, and
/// the faculty and the roster are written ONLY for a cohort this boot just
/// created. Re-applying them every boot would fight the admin: a learner
/// removed from the cohort, or a faculty member unassigned, would come back
/// on the next `cargo watch` rebuild.
///
/// The slugs already present are read up front, so a warm boot — every
/// `cargo watch` rebuild — costs one query rather than one per cohort.
async fn seed_cohorts(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let slugs: Vec<String> = SEED_COHORTS
        .iter()
        .map(|cohort| crate::services::slug::slugify(cohort.title, "cohort"))
        .collect();
    let existing: std::collections::HashSet<String> =
        sqlx::query_scalar!("SELECT slug FROM cohorts WHERE slug = ANY($1)", &slugs)
            .fetch_all(&mut **tx)
            .await?
            .into_iter()
            .collect();
    let mut created = Vec::new();

    for (index, (cohort, slug)) in SEED_COHORTS.iter().zip(&slugs).enumerate() {
        if existing.contains(slug) {
            continue;
        }
        // No row back means the pathway is missing (the SELECT is empty) or
        // the slug was taken since the read; either way, nothing to place.
        let id = sqlx::query_scalar!(
            // `created_at` a second older per row: every insert in one
            // transaction shares NOW(), and the grid's newest-first sort
            // would fall through to random UUIDs. Staggered, it reproduces
            // the fixture's order — the pathway seed's trick.
            r#"INSERT INTO cohorts (slug, title, pathway_slug, start_date, end_date,
                                    capacity, published, created_at)
                SELECT $1, $2, p.slug, $4::text::date, $5::text::date, $6, $7,
                       NOW() - make_interval(secs => $8)
                  FROM pathways p WHERE p.slug = $3
               ON CONFLICT (slug) DO NOTHING
                 RETURNING id"#,
            slug,
            cohort.title,
            cohort.pathway_slug,
            cohort.start,
            cohort.end,
            cohort.capacity,
            cohort.published,
            index as f64,
        )
        .fetch_optional(&mut **tx)
        .await?;

        let Some(cohort_id) = id else { continue };
        created.push(cohort.title);

        for (email, role) in cohort.faculty {
            sqlx::query!(
                "INSERT INTO cohort_faculty (cohort_id, user_id, role, added_on)
                      SELECT $1, id, $2, DATE '2026-06-24' FROM users WHERE email = $3
                 ON CONFLICT (cohort_id, user_id) DO NOTHING",
                cohort_id,
                role,
                email,
            )
            .execute(&mut **tx)
            .await?;
        }

        // The pathway's live-cohort learners nobody has placed yet. Only MB
        // has any; for the others this touches nothing.
        sqlx::query!(
            "UPDATE enrolments SET cohort_id = $1
              WHERE pathway_slug = $2 AND mode = 'live-cohort' AND cohort_id IS NULL",
            cohort_id,
            cohort.pathway_slug,
        )
        .execute(&mut **tx)
        .await?;
    }

    if !created.is_empty() {
        tracing::info!(cohorts = %created.join(", "), "Seeded cohorts");
    }
    Ok(())
}

/* -------------------------------------------------------------------------- *
 * Groups
 * -------------------------------------------------------------------------- */

/// The eleven homegroups the fixture drew, across five of the six cohorts —
/// "OS - Cohort 1" gets none, which is the per-tab empty state.
///
/// Only Mastering Bitcoin's have members, because only Mastering Bitcoin has
/// learners: `SEED_LEARNERS.homegroup` says who is in which. The others are
/// real, empty groups.
struct SeedGroup {
    /// The seeded cohort's title; its slug is minted from it, and the group
    /// finds its cohort by that slug — titles are not unique.
    cohort_title: &'static str,
    name: &'static str,
    capacity: i32,
    discord: Option<&'static str>,
    /// MB's groups keep the meeting slot the Overview's Breakout Groups card
    /// draws; the fixture gave the others none.
    scheduled: bool,
}

const SEED_GROUPS: &[SeedGroup] = &[
    SeedGroup {
        cohort_title: "MB - Cohort 1",
        name: "Homegroup A",
        capacity: 7,
        discord: Some("mb-cohort1-a"),
        scheduled: true,
    },
    SeedGroup {
        cohort_title: "MB - Cohort 1",
        name: "Homegroup B",
        capacity: 8,
        discord: Some("mb-cohort1-b"),
        scheduled: true,
    },
    SeedGroup {
        cohort_title: "MB - Cohort 1",
        name: "Homegroup C",
        capacity: 10,
        discord: None,
        scheduled: true,
    },
    SeedGroup {
        cohort_title: "MB - Cohort 1",
        name: "Homegroup D",
        capacity: 8,
        discord: Some("mb-cohort1-d"),
        scheduled: true,
    },
    SeedGroup {
        cohort_title: "MB - Cohort 1",
        name: "Homegroup E",
        capacity: 7,
        discord: None,
        scheduled: true,
    },
    SeedGroup {
        cohort_title: "BC - Cohort 2",
        name: "Homegroup A",
        capacity: 8,
        discord: Some("bc-cohort2-a"),
        scheduled: false,
    },
    SeedGroup {
        cohort_title: "BC - Cohort 2",
        name: "Homegroup B",
        capacity: 12,
        discord: None,
        scheduled: false,
    },
    SeedGroup {
        cohort_title: "RB - Cohort 1",
        name: "Homegroup A",
        capacity: 6,
        discord: None,
        scheduled: false,
    },
    SeedGroup {
        cohort_title: "LC - Cohort 3",
        name: "Homegroup A",
        capacity: 5,
        discord: Some("lc-cohort3-a"),
        scheduled: false,
    },
    SeedGroup {
        cohort_title: "LC - Cohort 3",
        name: "Homegroup B",
        capacity: 3,
        discord: None,
        scheduled: false,
    },
    SeedGroup {
        cohort_title: "SB - Cohort 1",
        name: "Homegroup A",
        capacity: 5,
        discord: None,
        scheduled: false,
    },
];

/// Groups, and their members.
///
/// Idempotent per (cohort, name), and members are placed ONLY into a group
/// this boot just created — so a learner an admin has moved or removed is not
/// put back on the next rebuild. Placement is by name from
/// `SEED_LEARNERS.homegroup`, restricted to learners in the group's cohort
/// with no group yet. Like the cohorts, a warm boot is one query.
async fn seed_groups(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    use crate::services::slug::slugify;

    let slugs: Vec<String> = SEED_GROUPS
        .iter()
        .map(|group| slugify(&format!("{} {}", group.cohort_title, group.name), "group"))
        .collect();
    let existing: std::collections::HashSet<String> = sqlx::query_scalar!(
        "SELECT slug FROM cohort_groups WHERE slug = ANY($1)",
        &slugs
    )
    .fetch_all(&mut **tx)
    .await?
    .into_iter()
    .collect();
    let mut created = 0usize;

    for (group, slug) in SEED_GROUPS.iter().zip(&slugs) {
        if existing.contains(slug) {
            continue;
        }
        let (meets_on, starts_at, ends_at, timezone) = if group.scheduled {
            (
                Some("2026-06-11"),
                Some(SESSION_STARTS_AT),
                Some(SESSION_ENDS_AT),
                SESSION_TIMEZONE_LABEL,
            )
        } else {
            (None, None, None, "")
        };
        let id = sqlx::query_scalar!(
            r#"INSERT INTO cohort_groups
                   (cohort_id, name, slug, capacity, discord_channel,
                    meets_on, starts_at, ends_at, timezone_label)
                SELECT c.id, $2, $3, $4, $5,
                       $6::text::date, $7::text::time, $8::text::time, $9
                  FROM cohorts c WHERE c.slug = $1
           ON CONFLICT DO NOTHING
             RETURNING id"#,
            slugify(group.cohort_title, "cohort"),
            group.name,
            slug,
            group.capacity,
            group.discord,
            meets_on,
            starts_at,
            ends_at,
            timezone,
        )
        .fetch_optional(&mut **tx)
        .await?;

        let Some(group_id) = id else { continue };
        created += 1;

        let emails: Vec<&str> = SEED_LEARNERS
            .iter()
            .filter(|l| l.homegroup == group.name)
            .map(|l| l.email)
            .collect();

        sqlx::query!(
            "UPDATE enrolments e SET group_id = $1
               FROM users u, cohort_groups g
              WHERE u.id = e.user_id AND g.id = $1
                AND e.cohort_id = g.cohort_id AND e.group_id IS NULL
                AND u.email = ANY($2)",
            group_id,
            &emails as &[&str],
        )
        .execute(&mut **tx)
        .await?;
    }

    if created > 0 {
        tracing::info!(groups = created, "Seeded cohort groups");
    }
    Ok(())
}

/* -------------------------------------------------------------------------- *
 * Notices & Events
 * -------------------------------------------------------------------------- */

/// The six notices `apps/frontend/lib/mock/notices.ts` drew, instants and all.
/// Six rather than three so the Notices card's scroller is exercised.
struct SeedNotice {
    kind: &'static str,
    created_at: &'static str,
    title: &'static str,
    body: &'static str,
    audience: &'static [&'static str],
}

const SEED_NOTICES: &[SeedNotice] = &[
    SeedNotice {
        kind: "Announcement",
        created_at: "2026-09-24T09:15:00Z",
        title: "Bitcoin Seminar #24 Scheduled",
        body: "Join us this Friday as we review recent PRs in Bitcoin Core and discuss BIP324 updates. Prepare your questions!",
        audience: &["All users"],
    },
    SeedNotice {
        kind: "Deadline",
        created_at: "2026-09-19T16:40:00Z",
        title: "Week 4 Exercise Submission Due",
        body: "A reminder for the Live Cohort students: your raw transaction scripting scripts must be submitted by Monday 12:00 UTC.",
        audience: &["Learner - Live cohort"],
    },
    SeedNotice {
        kind: "Resources",
        created_at: "2026-06-12T11:00:00Z",
        title: "Updated bitcoin-cli Reference Guide",
        body: "We've added a cheat sheet for transaction encoding commands to the CLI resources page.",
        audience: &["Learner - Self-paced", "Faculty"],
    },
    SeedNotice {
        kind: "Announcement",
        created_at: "2026-09-22T08:05:00Z",
        title: "Demo day moved to the main room",
        body: "Capacity was tighter than expected, so October's demo day runs in the main room instead of Room 2.",
        audience: &["All users"],
    },
    SeedNotice {
        kind: "Deadline",
        created_at: "2026-09-15T13:30:00Z",
        title: "Mentor applications close Friday",
        body: "If you are planning to mentor next cohort, get your application in before 17:00 UTC on Friday.",
        audience: &["Mentor", "Faculty"],
    },
    SeedNotice {
        kind: "Resources",
        created_at: "2026-08-30T10:20:00Z",
        title: "New signet faucet for workshop exercises",
        body: "The workshop track now has its own faucet so you are not competing with the public one for coins.",
        audience: &["Learner - Self-paced", "Moderator"],
    },
];

/// The fixture's notices.
///
/// All-or-nothing, `seed_curriculum`'s rule: a notice has no natural key, so
/// "insert the missing ones" is not defined, and an empty table is the only
/// honest "not seeded yet". One query on a warm boot. No author: they predate
/// anyone posting them.
async fn seed_notices(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let seeded = sqlx::query_scalar!(r#"SELECT EXISTS (SELECT 1 FROM notices) AS "seeded!""#)
        .fetch_one(&mut **tx)
        .await?;
    if seeded {
        return Ok(());
    }

    for notice in SEED_NOTICES {
        sqlx::query!(
            "INSERT INTO notices (kind, title, body, audience, created_at, updated_at)
                  VALUES ($1, $2, $3, $4, $5::text::timestamptz, $5::text::timestamptz)",
            notice.kind,
            notice.title,
            notice.body,
            notice.audience as &[&str],
            notice.created_at,
        )
        .execute(&mut **tx)
        .await?;
    }

    tracing::info!(count = SEED_NOTICES.len(), "Seeded notices");
    Ok(())
}

/// The twelve events `apps/frontend/lib/mock/events.ts` drew, chosen so every
/// drawn state is reachable: July is the comp's month with a four-event day
/// (the "N more…" overflow), August is a six-row month, and all six types and
/// all three platform pills appear. Dates are literals and age out of
/// "upcoming"; that is data, not code.
struct SeedEvent {
    title: &'static str,
    event_type: &'static str,
    date: &'static str,
    starts_at: &'static str,
    ends_at: &'static str,
    location: &'static str,
    capacity: Option<i32>,
    audience: &'static [&'static str],
    description: &'static str,
    /// The hosting faculty account. `None` for the comp's Stephanie Titcombe,
    /// who has no account here — her events render without a host, the
    /// state a deleted host's events are in.
    host_email: Option<&'static str>,
}

const SEED_EVENTS: &[SeedEvent] = &[
    SeedEvent {
        title: "Socratic Seminar #24: Raw Transactions & Script PubKey",
        event_type: "Guest lecture",
        date: "2026-07-09",
        starts_at: "09:00",
        ends_at: "10:00",
        location: "https://us02web.zoom.us/j/8842019",
        capacity: Some(50),
        audience: &["All users"],
        description: "A walk through raw transaction construction and scriptPubKey.",
        host_email: None,
    },
    SeedEvent {
        title: "Mastering Bitcoin — weekly cohort call",
        event_type: "Cohort session",
        date: "2026-07-16",
        starts_at: "15:00",
        ends_at: "16:30",
        location: "https://meet.google.com/xqv-mnop-rst",
        capacity: Some(40),
        audience: &["Learner - Live cohort"],
        description: "Week 6: transaction fees and replace-by-fee.",
        host_email: Some("joshjoshua@example.com"),
    },
    SeedEvent {
        title: "Office hours with the Rust faculty",
        event_type: "Office hours",
        date: "2026-07-17",
        starts_at: "10:00",
        ends_at: "11:00",
        location: "https://us02web.zoom.us/j/5510223",
        capacity: None,
        audience: &["Learner - Self-paced", "Faculty"],
        description: "Drop in with questions on the Rust for Bitcoiners track.",
        host_email: Some("conorstraff@example.com"),
    },
    SeedEvent {
        title: "Demo day rehearsal",
        event_type: "Demo day",
        date: "2026-07-17",
        starts_at: "13:00",
        ends_at: "14:00",
        location: "Lagos Hub, Room 2",
        capacity: Some(25),
        audience: &["Learner - Live cohort", "Mentor"],
        description: "Run-through ahead of Friday's demo day.",
        host_email: Some("mathewanders@example.com"),
    },
    SeedEvent {
        title: "Workshop: signing a PSBT end to end",
        event_type: "Workshop",
        date: "2026-07-17",
        starts_at: "16:00",
        ends_at: "18:00",
        location: "https://meet.google.com/abc-defg-hij",
        capacity: Some(30),
        audience: &["All users"],
        description: "Bring a laptop with Bitcoin Core built.",
        host_email: Some("abdulwahab@example.com"),
    },
    SeedEvent {
        title: "Community stand-up",
        event_type: "Other",
        date: "2026-07-17",
        starts_at: "18:30",
        ends_at: "19:00",
        location: "Discord — #general",
        capacity: None,
        audience: &["All users"],
        description: "Open floor.",
        host_email: Some("umarkol@example.com"),
    },
    SeedEvent {
        title: "Guest lecture: Lightning routing economics",
        event_type: "Guest lecture",
        date: "2026-08-12",
        starts_at: "14:00",
        ends_at: "15:30",
        location: "https://us02web.zoom.us/j/7781004",
        capacity: Some(100),
        audience: &["All users"],
        description: "How routing fees actually settle in practice.",
        host_email: None,
    },
    SeedEvent {
        title: "Bitcoin from CLI — cohort check-in",
        event_type: "Cohort session",
        date: "2026-09-26",
        starts_at: "11:00",
        ends_at: "12:00",
        location: "https://meet.google.com/klm-nopq-rst",
        capacity: Some(40),
        audience: &["Learner - Live cohort"],
        description: "Progress review and blockers.",
        host_email: Some("joshjoshua@example.com"),
    },
    SeedEvent {
        title: "Open Source Fellowship office hours",
        event_type: "Office hours",
        date: "2026-09-29",
        starts_at: "09:30",
        ends_at: "10:30",
        location: "https://us02web.zoom.us/j/9930112",
        capacity: None,
        audience: &["Faculty", "Mentor"],
        description: "Mentors and faculty only.",
        host_email: Some("conorstraff@example.com"),
    },
    SeedEvent {
        title: "Demo day — Mastering Bitcoin cohort 1",
        event_type: "Demo day",
        date: "2026-10-02",
        starts_at: "15:00",
        ends_at: "17:00",
        location: "Lagos Hub, Main Room",
        capacity: Some(80),
        audience: &["All users"],
        description: "Eight projects, ten minutes each.",
        host_email: Some("mathewanders@example.com"),
    },
    SeedEvent {
        title: "Workshop: running a signet node",
        event_type: "Workshop",
        date: "2026-10-07",
        starts_at: "13:00",
        ends_at: "15:00",
        location: "https://meet.google.com/uvw-xyza-bcd",
        capacity: Some(30),
        audience: &["Learner - Self-paced"],
        description: "From clone to first block.",
        host_email: Some("abdulwahab@example.com"),
    },
    SeedEvent {
        title: "Moderator sync",
        event_type: "Other",
        date: "2026-10-14",
        starts_at: "17:00",
        ends_at: "17:45",
        location: "Discord — #moderators",
        capacity: None,
        audience: &["Moderator"],
        description: "Fortnightly.",
        host_email: Some("umarkol@example.com"),
    },
];

/// The fixture's events. All-or-nothing on an empty table, like the notices.
/// Hosts resolve by email; a missing account leaves the event hostless rather
/// than failing the seed.
async fn seed_events(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let seeded = sqlx::query_scalar!(r#"SELECT EXISTS (SELECT 1 FROM events) AS "seeded!""#)
        .fetch_one(&mut **tx)
        .await?;
    if seeded {
        return Ok(());
    }

    for event in SEED_EVENTS {
        sqlx::query!(
            "INSERT INTO events (title, type, held_on, starts_at, ends_at, location, capacity,
                                 audience, description, host_id)
                  VALUES ($1, $2, $3::text::date, $4::text::time, $5::text::time, $6, $7, $8, $9,
                          (SELECT id FROM users WHERE email = $10))",
            event.title,
            event.event_type,
            event.date,
            event.starts_at,
            event.ends_at,
            event.location,
            event.capacity,
            event.audience as &[&str],
            event.description,
            event.host_email,
        )
        .execute(&mut **tx)
        .await?;
    }

    tracing::info!(count = SEED_EVENTS.len(), "Seeded events");
    Ok(())
}
