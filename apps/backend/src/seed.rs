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
use crate::models::live_session::{PHASE_AFTER, PHASE_BEFORE, STATUS_ENDED};
use crate::models::pathway::{MODE_LIVE_COHORT, MODE_SELF_PACED, STATUS_DRAFT, STATUS_PUBLISHED};
use crate::models::submission::{AUTHOR_FACULTY, AUTHOR_LEARNER};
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
    // Before `seed_cohorts`, which places them into the cohort it makes.
    let os_placed = seed_os_enrolments(&mut tx).await?;
    seed_self_paced_enrolments(&mut tx).await?;
    // After the enrolments it places into "MB - Cohort 1" and "OS - Cohort 1",
    // and after the faculty accounts it assigns.
    seed_cohorts(&mut tx).await?;
    seed_overview(&mut tx).await?;
    // After the cohorts its groups belong to.
    seed_groups(&mut tx).await?;
    // After the cohort roster whose enrolments submit, and after the faculty
    // accounts that review.
    seed_submissions(&mut tx).await?;
    // After the cohorts, their faculty, roster and homegroups.
    seed_live_sessions(&mut tx, os_placed).await?;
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
/// signed into, and OS — still running, with a roster and homegroups, so its
/// live sessions are upcoming and a new one can be scheduled.
const TEST_FACULTY_COHORTS: &[&str] = &["MB - Cohort 1", "RB - Cohort 1", "OS - Cohort 1"];

/// Assign the faculty test login to `TEST_FACULTY_COHORTS`.
///
/// Its own idempotent step rather than an entry in `SEED_COHORTS`' faculty
/// lists: those are written only when a cohort is first created, so a database
/// seeded before this existed would never pick it up.
///
/// Only the seeder's own cohorts (`fixture_cohorts`), never one an admin made
/// with the same title: titles are not unique, and the test login must not
/// land in a real cohort nobody assigned it to.
///
/// The flip side: unassigning deletes the row, so on a seeded database an
/// admin's removal of one of these comes back on the next boot. Accepted — it
/// grants nothing new, since `admin@example.com` shares the same password —
/// but remove the cohort from this list rather than unassigning it there.
async fn seed_test_faculty_cohorts(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let cohorts: Vec<&SeedCohort> = SEED_COHORTS
        .iter()
        .filter(|cohort| TEST_FACULTY_COHORTS.contains(&cohort.title))
        .collect();
    let ids: Vec<Uuid> = fixture_cohorts(tx, &cohorts)
        .await?
        .into_iter()
        .map(|(id, _)| id)
        .collect();
    sqlx::query!(
        "INSERT INTO cohort_faculty (cohort_id, user_id, role, added_on)
              SELECT c.id, u.id, 'Bitcoin Educator', DATE '2026-06-24'
                FROM unnest($1::uuid[]) AS c(id), users u
               WHERE u.email = 'faculty@example.com'
         ON CONFLICT (cohort_id, user_id) DO NOTHING",
        &ids,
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
        slug: OS_PATHWAY_SLUG,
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

/// The pathway exists and nobody is enrolled on it yet — an enrolment pass's
/// guard, in one round trip: on a warm boot the pathway has its enrolments.
async fn pathway_awaits_enrolments(
    tx: &mut sqlx::PgTransaction<'_>,
    slug: &str,
) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar!(
        r#"SELECT EXISTS(SELECT 1 FROM pathways WHERE slug = $1)
              AND NOT EXISTS(SELECT 1 FROM enrolments WHERE pathway_slug = $1) AS "awaits!""#,
        slug
    )
    .fetch_one(&mut **tx)
    .await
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

/// The Open Source Fellowship pathway, whose live cohort is "OS - Cohort 1".
const OS_PATHWAY_SLUG: &str = "open-source-fellowship";

/// "OS - Cohort 1"'s twelve learners — the running cohort, so the faculty test
/// login can schedule into a cohort with a roster (Schedule Live Session picks
/// participants, deals breakouts and builds them on homegroups). New people,
/// not MB's: a learner on both would show twice in the faculty member's lists,
/// who teaches both.
///
/// Passwordless and unconditional, like `SEED_LEARNERS`. Progress and status
/// suit week 8 of 14; four to each of the cohort's three homegroups.
const SEED_OS_LEARNERS: &[SeedLearner] = &[
    SeedLearner {
        name: "Chidi Okafor",
        email: "chidiokafor@example.com",
        country: "NG",
        github_handle: "chidiokafor",
        discord_handle: "chidiokafor",
        progress: 62,
        homegroup: "Homegroup A",
        status: "on-track",
    },
    SeedLearner {
        name: "Akosua Boateng",
        email: "akosuaboateng@example.com",
        country: "GH",
        github_handle: "akosuaboateng",
        discord_handle: "akosuaboateng",
        progress: 58,
        homegroup: "Homegroup B",
        status: "on-track",
    },
    SeedLearner {
        name: "Daniel Mutua",
        email: "danielmutua@example.com",
        country: "KE",
        github_handle: "danielmutua",
        discord_handle: "danielmutua",
        progress: 55,
        homegroup: "Homegroup C",
        status: "on-track",
    },
    SeedLearner {
        name: "Fatou Diallo",
        email: "fatoudiallo@example.com",
        country: "SN",
        github_handle: "fatoudiallo",
        discord_handle: "fatoudiallo",
        progress: 48,
        homegroup: "Homegroup A",
        status: "on-track",
    },
    SeedLearner {
        name: "Joseph Nsubuga",
        email: "josephnsubuga@example.com",
        country: "UG",
        github_handle: "josephnsubuga",
        discord_handle: "josephnsubuga",
        progress: 30,
        homegroup: "Homegroup B",
        status: "behind",
    },
    SeedLearner {
        name: "Nomvula Khumalo",
        email: "nomvulakhumalo@example.com",
        country: "ZA",
        github_handle: "nomvulakhumalo",
        discord_handle: "nomvulakhumalo",
        progress: 60,
        homegroup: "Homegroup C",
        status: "on-track",
    },
    SeedLearner {
        name: "Tunde Bakare",
        email: "tundebakare@example.com",
        country: "NG",
        github_handle: "tundebakare",
        discord_handle: "tundebakare",
        progress: 52,
        homegroup: "Homegroup A",
        status: "on-track",
    },
    SeedLearner {
        name: "Esi Asante",
        email: "esiasante@example.com",
        country: "GH",
        github_handle: "esiasante",
        discord_handle: "esiasante",
        progress: 22,
        homegroup: "Homegroup B",
        status: "at-risk",
    },
    SeedLearner {
        name: "Peter Kamau",
        email: "peterkamau@example.com",
        country: "KE",
        github_handle: "peterkamau",
        discord_handle: "peterkamau",
        progress: 57,
        homegroup: "Homegroup C",
        status: "on-track",
    },
    SeedLearner {
        name: "Halima Juma",
        email: "halimajuma@example.com",
        country: "TZ",
        github_handle: "halimajuma",
        discord_handle: "halimajuma",
        progress: 35,
        homegroup: "Homegroup A",
        status: "behind",
    },
    SeedLearner {
        name: "Samuel Tesfaye",
        email: "samueltesfaye@example.com",
        country: "ET",
        github_handle: "samueltesfaye",
        discord_handle: "samueltesfaye",
        progress: 50,
        homegroup: "Homegroup B",
        status: "on-track",
    },
    SeedLearner {
        name: "Zainab Sesay",
        email: "zainabsesay@example.com",
        country: "SL",
        github_handle: "zainabsesay",
        discord_handle: "zainabsesay",
        progress: 54,
        homegroup: "Homegroup C",
        status: "on-track",
    },
];

/// Both cohort rosters: MB's (`SEED_LEARNERS`) and OS's.
fn all_seed_learners() -> impl Iterator<Item = &'static SeedLearner> {
    SEED_LEARNERS.iter().chain(SEED_OS_LEARNERS)
}

async fn seed_learners(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let emails: Vec<&str> = all_seed_learners().map(|l| l.email).collect();
    let existing: std::collections::HashSet<String> = sqlx::query_scalar!(
        "SELECT email FROM users WHERE email = ANY($1)",
        &emails as &[&str]
    )
    .fetch_all(&mut **tx)
    .await?
    .into_iter()
    .collect();

    let mut created = Vec::new();

    for learner in all_seed_learners() {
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
    // The warm-path exit the other passes have. Without it this was the one
    // pass that re-read 20 user ids and issued 20 no-op INSERTs on every
    // `cargo watch` rebuild — 22 of the seed phase's 29 round trips.
    if !pathway_awaits_enrolments(tx, SEED_CURRICULUM_SLUG).await? {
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

/// "OS - Cohort 1"'s enrolments (`SEED_OS_LEARNERS`), once, as
/// `seed_enrolments` is.
///
/// On a fresh database `seed_cohorts` places them when it makes the cohort.
/// On one seeded before they existed, they are placed here, into the
/// seeder's own cohort only (`fixture_cohorts`), which comes back for
/// `seed_live_sessions` to give its history.
async fn seed_os_enrolments(
    tx: &mut sqlx::PgTransaction<'_>,
) -> Result<Option<(Uuid, &'static SeedCohort)>, sqlx::Error> {
    if !pathway_awaits_enrolments(tx, OS_PATHWAY_SLUG).await? {
        return Ok(None);
    }

    let emails: Vec<&str> = SEED_OS_LEARNERS.iter().map(|l| l.email).collect();
    let statuses: Vec<&str> = SEED_OS_LEARNERS.iter().map(|l| l.status).collect();
    let progress: Vec<i32> = SEED_OS_LEARNERS.iter().map(|l| l.progress).collect();
    // Two days apart in roster order, through October 2026 — before the
    // cohort's first Tuesday in November. Literal, not `NOW()`-relative
    // (lesson 49).
    let created = sqlx::query!(
        "INSERT INTO enrolments (user_id, pathway_slug, mode, status, progress, enrolled_on)
              SELECT u.id, $2, $3, l.status, l.progress,
                     TIMESTAMPTZ '2026-10-26 12:00:00+00' - make_interval(days => (l.ord - 1)::int * 2)
                FROM unnest($1::text[], $4::text[], $5::int[])
                     WITH ORDINALITY AS l(email, status, progress, ord)
                JOIN users u ON u.email = l.email
         ON CONFLICT (user_id, pathway_slug) DO NOTHING",
        &emails as &[&str],
        OS_PATHWAY_SLUG,
        MODE_LIVE_COHORT,
        &statuses as &[&str],
        &progress,
    )
    .execute(&mut **tx)
    .await?
    .rows_affected();
    tracing::info!(
        count = created,
        pathway = OS_PATHWAY_SLUG,
        "Seeded enrolments"
    );

    let os: Vec<&'static SeedCohort> = SEED_COHORTS
        .iter()
        .filter(|cohort| cohort.pathway_slug == OS_PATHWAY_SLUG)
        .collect();
    let Some((id, cohort)) = fixture_cohorts(tx, &os).await?.into_iter().next() else {
        return Ok(None);
    };
    place_unplaced(tx, id, OS_PATHWAY_SLUG).await?;

    // Back into their homegroups, when those are already there — the roster
    // re-enrolled after an admin removed it; `seed_groups` fills only the
    // groups it makes. These enrolments are all new, so no admin's placement
    // is touched.
    let homegroups: Vec<String> = SEED_OS_LEARNERS
        .iter()
        .map(|l| group_slug(cohort.title, l.homegroup))
        .collect();
    sqlx::query!(
        "UPDATE enrolments e SET group_id = g.id
           FROM unnest($1::text[], $2::text[]) AS l(email, group_slug)
           JOIN users u ON u.email = l.email
           JOIN cohort_groups g ON g.slug = l.group_slug
          WHERE e.user_id = u.id AND e.pathway_slug = $3
            AND e.cohort_id = $4 AND g.cohort_id = $4 AND e.group_id IS NULL",
        &emails as &[&str],
        &homegroups,
        OS_PATHWAY_SLUG,
        id,
    )
    .execute(&mut **tx)
    .await?;
    Ok(Some((id, cohort)))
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
/// "MB - Cohort 1", the 12 Open Source Fellowship ones into "OS - Cohort 1",
/// and the other four hold nobody, because nobody is enrolled on those
/// pathways. The fixture's 35 / 40 / 22 … were numbers a roster was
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

impl SeedCohort {
    /// The faculty's emails, in seed order — the history's facilitators.
    fn faculty_emails(&self) -> Vec<&'static str> {
        self.faculty.iter().map(|(email, _)| *email).collect()
    }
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
        pathway_slug: OS_PATHWAY_SLUG,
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
    let slugs: Vec<String> = SEED_COHORTS.iter().map(fixture_slug).collect();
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

        // Only MB and OS have learners to place; for the others this touches
        // nothing.
        place_unplaced(tx, cohort_id, cohort.pathway_slug).await?;
    }

    if !created.is_empty() {
        tracing::info!(cohorts = %created.join(", "), "Seeded cohorts");
    }
    Ok(())
}

/// Places the pathway's live-cohort learners nobody has placed yet into
/// `cohort` — a fixture cohort, which the seeder's learners belong to.
async fn place_unplaced(
    tx: &mut sqlx::PgTransaction<'_>,
    cohort: Uuid,
    pathway_slug: &str,
) -> Result<(), sqlx::Error> {
    sqlx::query!(
        "UPDATE enrolments SET cohort_id = $1
          WHERE pathway_slug = $2 AND mode = $3 AND cohort_id IS NULL",
        cohort,
        pathway_slug,
        MODE_LIVE_COHORT,
    )
    .execute(&mut **tx)
    .await?;
    Ok(())
}

/// The slug `seed_cohorts` gives a fixture cohort: the title's canonical slug,
/// never a suffixed one — a taken slug means the cohort is already there.
fn fixture_slug(cohort: &SeedCohort) -> String {
    crate::services::slug::slugify(cohort.title, "cohort")
}

/// Which of `cohorts` the seeder made, with their ids, in `cohorts` order: a
/// cohort carrying the fixture's whole identity — `fixture_slug`, title,
/// pathway and dates.
///
/// Not the title alone: titles are not unique, and an admin's own
/// "OS - Cohort 1" (`os-cohort-1-2`, its own dates) must get neither the test
/// login nor seeded history. Nothing an admin can change on a cohort (only
/// `published`) moves a fixture out of this match.
async fn fixture_cohorts<'a>(
    tx: &mut sqlx::PgTransaction<'_>,
    cohorts: &[&'a SeedCohort],
) -> Result<Vec<(Uuid, &'a SeedCohort)>, sqlx::Error> {
    let slugs: Vec<String> = cohorts.iter().map(|cohort| fixture_slug(cohort)).collect();
    let titles: Vec<&str> = cohorts.iter().map(|cohort| cohort.title).collect();
    let pathways: Vec<&str> = cohorts.iter().map(|cohort| cohort.pathway_slug).collect();
    let starts: Vec<&str> = cohorts.iter().map(|cohort| cohort.start).collect();
    let ends: Vec<&str> = cohorts.iter().map(|cohort| cohort.end).collect();
    let rows = sqlx::query!(
        r#"SELECT c.id, f.ord AS "ord!"
             FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[])
                  WITH ORDINALITY AS f(slug, title, pathway, start_date, end_date, ord)
             JOIN cohorts c
               ON c.slug = f.slug AND c.title = f.title AND c.pathway_slug = f.pathway
              AND c.start_date = f.start_date::date AND c.end_date = f.end_date::date
         ORDER BY f.ord"#,
        &slugs,
        &titles as &[&str],
        &pathways as &[&str],
        &starts as &[&str],
        &ends as &[&str],
    )
    .fetch_all(&mut **tx)
    .await?;
    Ok(rows
        .into_iter()
        .map(|row| (row.id, cohorts[(row.ord - 1) as usize]))
        .collect())
}

/* -------------------------------------------------------------------------- *
 * Groups
 * -------------------------------------------------------------------------- */

/// The eleven homegroups the fixture drew, and three for "OS - Cohort 1" so
/// Schedule Live Session can build breakouts on them — every cohort has some
/// now; the per-tab empty state is an admin-made cohort's.
///
/// Only MB's and OS's have members, because only they have learners:
/// `SEED_LEARNERS.homegroup` and `SEED_OS_LEARNERS.homegroup` say who is in
/// which. The others are real, empty groups.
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
    SeedGroup {
        cohort_title: "OS - Cohort 1",
        name: "Homegroup A",
        capacity: 5,
        discord: Some("os-cohort1-a"),
        scheduled: false,
    },
    SeedGroup {
        cohort_title: "OS - Cohort 1",
        name: "Homegroup B",
        capacity: 5,
        discord: Some("os-cohort1-b"),
        scheduled: false,
    },
    SeedGroup {
        cohort_title: "OS - Cohort 1",
        name: "Homegroup C",
        capacity: 5,
        discord: Some("os-cohort1-c"),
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
/// The slug `seed_groups` gives a fixture homegroup.
fn group_slug(cohort_title: &str, name: &str) -> String {
    crate::services::slug::slugify(&format!("{cohort_title} {name}"), "group")
}

async fn seed_groups(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    use crate::services::slug::slugify;

    let slugs: Vec<String> = SEED_GROUPS
        .iter()
        .map(|group| group_slug(group.cohort_title, group.name))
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

        // Both rosters: the UPDATE keeps each to its own cohort.
        let emails: Vec<&str> = all_seed_learners()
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

/* -------------------------------------------------------------------------- *
 * Assignments & submissions
 * -------------------------------------------------------------------------- */

const RUBRIC_WRITTEN: &[&str] = &[
    "Conceptual accuracy",
    "Depth of reasoning",
    "Clarity of writing",
    "Use of sources",
];
const RUBRIC_CODE: &[&str] = &["Correctness", "Code quality", "Documentation", "Testing"];
const RUBRIC_PLAN: &[&str] = &[
    "Clear goals",
    "Realistic schedule",
    "Coverage of the week's reading",
    "Plan for getting help",
];

struct SeedAssignment {
    /// The week's 1-based ordinal in the Mastering Bitcoin curriculum.
    week: usize,
    title: &'static str,
    prompt: &'static str,
    kind: &'static str,
    due_offset_days: i16,
    max_attempts: i16,
    criteria: &'static [&'static str],
}

/// The six assignments the Submission Queue comp lists, titles and types as
/// drawn. Weekly Gameplan allows one attempt, so "Request resubmission" has a
/// case where it is closed.
const SEED_ASSIGNMENTS: &[SeedAssignment] = &[
    SeedAssignment {
        week: 1,
        title: "Weekly Gameplan",
        prompt: "Share a link to your plan for the week: what you will read, which exercises \
                 you will attempt and when, and how you will get help when you are stuck.",
        kind: "link",
        due_offset_days: 7,
        max_attempts: 1,
        criteria: RUBRIC_PLAN,
    },
    SeedAssignment {
        week: 2,
        title: "Socratic Q — Merkle Trees",
        prompt: "Explain how a merkle tree lets a node prove that a transaction is in a block \
                 without sending the whole block. What does the proof contain, and how does \
                 its size grow with the number of transactions?",
        kind: "written",
        due_offset_days: 14,
        max_attempts: 2,
        criteria: RUBRIC_WRITTEN,
    },
    SeedAssignment {
        week: 2,
        title: "Exercise 1 — RPC Basics",
        prompt: "Against a regtest node, write a script that uses bitcoin-cli to create a \
                 wallet, mine 101 blocks and send a transaction to a new address. Push it to \
                 a GitHub repository with a README explaining each RPC call.",
        kind: "github",
        due_offset_days: 14,
        max_attempts: 2,
        criteria: RUBRIC_CODE,
    },
    SeedAssignment {
        week: 2,
        title: "Proof of Work Write-up",
        prompt: "Describe how proof of work secures the chain: what miners are searching for, \
                 how the difficulty target is adjusted, and why rewriting history gets more \
                 expensive with every block.",
        kind: "written",
        due_offset_days: 14,
        max_attempts: 2,
        criteria: RUBRIC_WRITTEN,
    },
    SeedAssignment {
        week: 3,
        title: "Socratic Q — Block Structure",
        prompt: "Explain how a block header commits to the transactions it contains. Describe \
                 the role of the merkle root, why the header is only 80 bytes, and what an SPV \
                 client can verify with headers alone.",
        kind: "written",
        due_offset_days: 21,
        max_attempts: 2,
        criteria: RUBRIC_WRITTEN,
    },
    SeedAssignment {
        week: 3,
        title: "Exercise 2 — Wallet Descriptors",
        prompt: "Derive the first five receiving addresses of a wpkh descriptor from a given \
                 xpub, in the language of your choice, and check them against bitcoin-cli \
                 deriveaddresses. Include tests.",
        kind: "github",
        due_offset_days: 21,
        max_attempts: 2,
        criteria: RUBRIC_CODE,
    },
];

const REVIEWER_JOSH: &str = "joshjoshua@example.com";
const REVIEWER_MATHEW: &str = "mathewanders@example.com";

struct SeedSubmission {
    email: &'static str,
    /// A `SEED_ASSIGNMENTS` title.
    assignment: &'static str,
    attempt: i16,
    status: &'static str,
    /// Hours before the assignment's window closes — `SUBMISSION_WINDOW_DAYS`
    /// after its due date in the learner's cohort — that the work came in.
    hours_before_close: i32,
    /// Hours from submission to review; `None` exactly when pending
    /// (`submissions_reviewed_at_valid`).
    reviewed_after_hours: Option<i32>,
    /// A faculty account of "MB - Cohort 1"; empty when pending.
    reviewer: &'static str,
    /// In rubric order; every criterion when `reviewed`.
    scores: &'static [i16],
    body: &'static str,
    links: &'static [(&'static str, &'static str)],
    /// The reviewer's thread message, written at the review instant — what
    /// Return Feedback writes. Required for `resubmit`.
    feedback: &'static str,
    /// (hours before the window closes, body), signed by the learner.
    learner_messages: &'static [(i32, &'static str)],
}

/// How long after an assignment's due date its seeded work keeps arriving:
/// late work and second attempts land in this week.
const SUBMISSION_WINDOW_DAYS: i32 = 7;

/// MB Cohort 1's submissions: eight pending, nine reviewed, three returned for
/// resubmission and two locked. Of the three returned, one is answered by a
/// pending second attempt, one by a second attempt that was then locked, and
/// one still awaits the learner.
///
/// Dated by the cohort's own schedule, like the rest of the seed: each
/// submission lands in the fortnight around its assignment's due date, so the
/// work sits inside the cohort's run. For a cohort that has ended, the
/// "this week" and turnaround tiles are honestly empty and the pending items
/// show their real age.
const SEED_SUBMISSIONS: &[SeedSubmission] = &[
    // ---- pending ----
    SeedSubmission {
        email: "gloria@example.com",
        assignment: "Socratic Q — Block Structure",
        attempt: 1,
        status: "pending",
        hours_before_close: 6,
        reviewed_after_hours: None,
        reviewer: "",
        scores: &[],
        body: "A block header is 80 bytes: version (4), the previous block's hash (32), the \
               merkle root (32), a timestamp (4), the difficulty target in nBits (4) and the \
               nonce (4). It commits to the transactions through the merkle root: the txids \
               are hashed in pairs up a tree, so changing any transaction changes the root, \
               which changes the header's hash and invalidates its proof of work.\n\n\
               The header stays at 80 bytes because it carries one 32-byte commitment however \
               many transactions the block holds. That is what makes SPV possible: a light \
               client downloads only the headers, checks that each links to the one before \
               and meets its target, and then checks a transaction against a merkle branch \
               of about log2(n) hashes.\n\n\
               What an SPV client cannot check is that the transactions are valid — only that \
               one was included in a block the most-work chain builds on.",
        links: &[],
        feedback: "",
        learner_messages: &[(
            5,
            "I wasn't sure whether to cover the witness commitment in the coinbase. Should \
             that be part of this answer?",
        )],
    },
    SeedSubmission {
        email: "yusufabubakar@example.com",
        assignment: "Exercise 2 — Wallet Descriptors",
        attempt: 1,
        status: "pending",
        hours_before_close: 20,
        reviewed_after_hours: None,
        reviewer: "",
        scores: &[],
        body: "Written in Rust with the bitcoin and miniscript crates. The binary parses the \
               descriptor, derives /0/0 to /0/4 and compares them with the output of \
               bitcoin-cli deriveaddresses. Tests cover the checksum and a wrong-network xpub.",
        links: &[(
            "GitHub repository",
            "https://github.com/abubakaryusuf/descriptor-derive",
        )],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "amaranwosu@example.com",
        assignment: "Socratic Q — Block Structure",
        attempt: 1,
        status: "pending",
        hours_before_close: 30,
        reviewed_after_hours: None,
        reviewer: "",
        scores: &[],
        body: "The header commits to the block's transactions through the merkle root, a \
               single hash built by pairing and hashing txids until one remains. Because the \
               header holds that root rather than the transactions, it is a fixed 80 bytes, \
               and a client with only headers can still check the chain of work and, given a \
               merkle path, that a transaction was included.",
        links: &[],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "diallof@example.com",
        assignment: "Socratic Q — Merkle Trees",
        attempt: 2,
        status: "pending",
        hours_before_close: 40,
        reviewed_after_hours: None,
        reviewer: "",
        scores: &[],
        body: "Take a block of eight transactions. To prove that tx3 is included, a node sends \
               tx3's txid plus three hashes: tx4's txid, the hash of (tx1, tx2), and the hash \
               of the right half (tx5..tx8). The verifier hashes upward — (tx3, tx4), then \
               with (tx1, tx2), then with the right half — and compares the result with the \
               merkle root in the header it already trusts.\n\n\
               The proof is one hash per level of the tree, so it grows with log2(n): three \
               hashes for 8 transactions, about twelve for 4,000.",
        links: &[],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "thabomolefe@example.com",
        assignment: "Proof of Work Write-up",
        attempt: 1,
        status: "pending",
        hours_before_close: 52,
        reviewed_after_hours: None,
        reviewer: "",
        scores: &[],
        body: "Miners vary the nonce (and the coinbase's extra nonce) looking for a header \
               whose double-SHA256 is below the target. Every 2016 blocks the target is \
               adjusted so that blocks keep arriving about every ten minutes. To rewrite a \
               block an attacker must redo its work and the work of every block after it, \
               while the honest chain keeps growing.",
        links: &[],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "ngozieze@example.com",
        assignment: "Exercise 1 — RPC Basics",
        attempt: 1,
        status: "pending",
        hours_before_close: 75,
        reviewed_after_hours: None,
        reviewer: "",
        scores: &[],
        body: "A bash script that starts bitcoind in regtest, creates a wallet, mines 101 \
               blocks to make the first coinbase spendable and sends 1 BTC to a fresh address. \
               The README walks through each call and what it returns.",
        links: &[(
            "GitHub repository",
            "https://github.com/ngozieze/regtest-rpc",
        )],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "hawasesay@example.com",
        assignment: "Socratic Q — Merkle Trees",
        attempt: 1,
        status: "pending",
        hours_before_close: 110,
        reviewed_after_hours: None,
        reviewer: "",
        scores: &[],
        body: "A merkle tree hashes transactions in pairs until one root is left, and the root \
               goes in the block header. To prove a transaction is in the block you send the \
               sibling hashes along its path to the root, so the proof grows logarithmically \
               with the number of transactions.",
        links: &[],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "leratodlamini@example.com",
        assignment: "Weekly Gameplan",
        attempt: 1,
        status: "pending",
        hours_before_close: 160,
        reviewed_after_hours: None,
        reviewer: "",
        scores: &[],
        body: "My plan for week one is in the doc below.",
        links: &[(
            "Gameplan",
            "https://docs.example.com/lerato/week-1-gameplan",
        )],
        feedback: "",
        learner_messages: &[],
    },
    // ---- returned for resubmission ----
    SeedSubmission {
        email: "diallof@example.com",
        assignment: "Socratic Q — Merkle Trees",
        attempt: 1,
        status: "resubmit",
        hours_before_close: 210,
        reviewed_after_hours: Some(30),
        reviewer: REVIEWER_JOSH,
        scores: &[3, 2, 3, 2],
        body: "Transactions are hashed together into a merkle root, which goes in the block \
               header. This means a node can prove a transaction is in the block.",
        links: &[],
        feedback: "A good start on the hashing, but the question is what the proof contains. \
                   Walk through a proof for one transaction in a block of eight, and say how \
                   many hashes it needs as the block grows.",
        learner_messages: &[(
            44,
            "Thanks, that makes sense. I've rewritten it around a worked example and \
             resubmitted.",
        )],
    },
    SeedSubmission {
        email: "eliahkiprop@example.com",
        assignment: "Exercise 1 — RPC Basics",
        attempt: 1,
        status: "resubmit",
        hours_before_close: 90,
        reviewed_after_hours: Some(60),
        reviewer: REVIEWER_MATHEW,
        scores: &[],
        body: "Script attached. It creates the wallet and mines the blocks.",
        links: &[(
            "GitHub repository",
            "https://github.com/eliahkiprop/rpc-basics",
        )],
        feedback: "The script stops after mining: the send step is missing, and the README \
                   doesn't explain why 101 blocks are needed. Push the rest and resubmit.",
        learner_messages: &[],
    },
    // ---- locked ----
    SeedSubmission {
        email: "zeealao@example.com",
        assignment: "Proof of Work Write-up",
        attempt: 1,
        status: "resubmit",
        hours_before_close: 300,
        reviewed_after_hours: Some(24),
        reviewer: REVIEWER_MATHEW,
        scores: &[2, 2, 3, 1],
        body: "Proof of work means miners do work to make blocks.",
        links: &[],
        feedback: "This needs much more: explain what miners are actually searching for and \
                   how the difficulty adjusts. Mastering Bitcoin chapter 10 covers both.",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "zeealao@example.com",
        assignment: "Proof of Work Write-up",
        attempt: 2,
        status: "locked",
        hours_before_close: 150,
        reviewed_after_hours: Some(20),
        reviewer: REVIEWER_MATHEW,
        scores: &[2, 2, 3, 2],
        body: "Miners search for a hash. The difficulty changes so that blocks come every ten \
               minutes. Changing old blocks is hard because of the work.",
        links: &[],
        feedback: "Still no explanation of the target or the 2016-block adjustment. I've \
                   locked this one; let's go through it together in office hours.",
        learner_messages: &[(128, "Okay. I'll book a slot this week.")],
    },
    SeedSubmission {
        email: "chineduokafor@example.com",
        assignment: "Weekly Gameplan",
        attempt: 1,
        status: "locked",
        hours_before_close: 320,
        reviewed_after_hours: Some(48),
        reviewer: REVIEWER_JOSH,
        scores: &[],
        body: "",
        links: &[("Gameplan", "https://docs.example.com/chinedu/gameplan")],
        feedback: "",
        learner_messages: &[],
    },
    // ---- reviewed ----
    SeedSubmission {
        email: "gloria@example.com",
        assignment: "Weekly Gameplan",
        attempt: 1,
        status: "reviewed",
        hours_before_close: 330,
        reviewed_after_hours: Some(10),
        reviewer: REVIEWER_JOSH,
        scores: &[4, 4, 5, 4],
        body: "Reading chapters 1–3 Monday to Wednesday, the exercises on Thursday, office \
               hours on Friday.",
        links: &[(
            "Gameplan",
            "https://docs.example.com/gloria/week-1-gameplan",
        )],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "gloria@example.com",
        assignment: "Socratic Q — Merkle Trees",
        attempt: 1,
        status: "reviewed",
        hours_before_close: 250,
        reviewed_after_hours: Some(20),
        reviewer: REVIEWER_JOSH,
        scores: &[5, 4, 4, 3],
        body: "A merkle proof is the list of sibling hashes from a transaction up to the root: \
               one per level, so log2(n) of them. The verifier recomputes the root and \
               compares it with the header's.",
        links: &[],
        feedback: "Clear and correct. Next time, cite where you checked the numbers — the \
                   chapter or BIP — so a reader can follow up.",
        learner_messages: &[(225, "Thank you! Will do.")],
    },
    SeedSubmission {
        email: "gloria@example.com",
        assignment: "Proof of Work Write-up",
        attempt: 1,
        status: "reviewed",
        hours_before_close: 120,
        reviewed_after_hours: Some(18),
        reviewer: REVIEWER_MATHEW,
        scores: &[4, 5, 4, 4],
        body: "Miners grind nonces looking for a header hash below the target; every 2016 \
               blocks the target is rescaled by how long those blocks took. Rewriting a block \
               means redoing its work and all the work stacked on top of it.",
        links: &[],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "gloria@example.com",
        assignment: "Exercise 1 — RPC Basics",
        attempt: 1,
        status: "reviewed",
        hours_before_close: 100,
        reviewed_after_hours: Some(26),
        reviewer: REVIEWER_MATHEW,
        scores: &[5, 5, 4, 4],
        body: "A Python script driving bitcoin-cli, with a README per step.",
        links: &[(
            "GitHub repository",
            "https://github.com/gloriayusuf/rpc-basics",
        )],
        feedback: "Very clean. The README is a model for the cohort.",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "appiahkofy@example.com",
        assignment: "Socratic Q — Merkle Trees",
        attempt: 1,
        status: "reviewed",
        hours_before_close: 140,
        reviewed_after_hours: Some(12),
        reviewer: REVIEWER_JOSH,
        scores: &[5, 5, 5, 4],
        body: "The proof is the authentication path: the sibling at each level from the leaf \
               to the root. For n transactions that is ceil(log2 n) hashes, so a block of \
               4,000 transactions needs twelve.",
        links: &[],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "amaranwosu@example.com",
        assignment: "Proof of Work Write-up",
        attempt: 1,
        status: "reviewed",
        hours_before_close: 96,
        reviewed_after_hours: Some(40),
        reviewer: REVIEWER_MATHEW,
        scores: &[4, 3, 4, 3],
        body: "Miners look for a block hash below a target set by the network. The target \
               adjusts every two weeks, and the longest chain is the one with most work.",
        links: &[],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "ibrahimtraore@example.com",
        assignment: "Socratic Q — Block Structure",
        attempt: 1,
        status: "reviewed",
        hours_before_close: 60,
        reviewed_after_hours: Some(22),
        reviewer: REVIEWER_JOSH,
        scores: &[5, 4, 5, 5],
        body: "The six header fields, why the merkle root is the only commitment the header \
               needs, and a worked SPV check against a real block from mainnet.",
        links: &[],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "aishabello@example.com",
        assignment: "Exercise 2 — Wallet Descriptors",
        attempt: 1,
        status: "reviewed",
        hours_before_close: 48,
        reviewed_after_hours: Some(30),
        reviewer: REVIEWER_MATHEW,
        scores: &[4, 4, 3, 4],
        body: "TypeScript with bitcoinjs-lib; tests compare against deriveaddresses output \
               captured from regtest.",
        links: &[(
            "GitHub repository",
            "https://github.com/aishabello/descriptor-addresses",
        )],
        feedback: "",
        learner_messages: &[],
    },
    SeedSubmission {
        email: "miriamhaile@example.com",
        assignment: "Weekly Gameplan",
        attempt: 1,
        status: "reviewed",
        hours_before_close: 280,
        reviewed_after_hours: Some(6),
        reviewer: REVIEWER_JOSH,
        scores: &[3, 4, 3, 3],
        body: "",
        links: &[("Gameplan", "https://docs.example.com/miriam/week-1")],
        feedback: "",
        learner_messages: &[],
    },
];

/// Mastering Bitcoin's assignments with their rubrics, and the submissions of
/// "MB - Cohort 1" with their reviews, scores, links and threads.
///
/// All-or-nothing, like `seed_curriculum`: nothing here has a natural key, so
/// one existence check — any assignment at all — and never a second pass over
/// work an admin or a reviewer has since touched. An assignment whose week, or
/// a submission whose learner, is missing is skipped.
async fn seed_submissions(tx: &mut sqlx::PgTransaction<'_>) -> Result<(), sqlx::Error> {
    let seeded = sqlx::query_scalar!(r#"SELECT EXISTS (SELECT 1 FROM assignments) AS "seeded!""#)
        .fetch_one(&mut **tx)
        .await?;
    if seeded {
        return Ok(());
    }

    let weeks = sqlx::query_scalar!(
        r#"SELECT id AS "id!" FROM pathway_week_numbers WHERE pathway_slug = $1 ORDER BY number"#,
        SEED_CURRICULUM_SLUG,
    )
    .fetch_all(&mut **tx)
    .await?;

    // title -> (assignment id, criterion ids in rubric order)
    let mut assignments: HashMap<&str, (Uuid, Vec<Uuid>)> = HashMap::new();
    for assignment in SEED_ASSIGNMENTS {
        let Some(&week_id) = weeks.get(assignment.week - 1) else {
            continue;
        };
        let id = sqlx::query_scalar!(
            "INSERT INTO assignments (week_id, title, prompt, submission_type,
                                      due_offset_days, max_attempts)
                  VALUES ($1, $2, $3, $4, $5, $6)
               RETURNING id",
            week_id,
            assignment.title,
            assignment.prompt,
            assignment.kind,
            assignment.due_offset_days,
            assignment.max_attempts,
        )
        .fetch_one(&mut **tx)
        .await?;
        let mut criteria = sqlx::query!(
            r#"INSERT INTO assignment_criteria (assignment_id, position, label)
                    SELECT $1, (t.ord - 1)::int, t.label
                      FROM unnest($2::text[]) WITH ORDINALITY AS t(label, ord)
                 RETURNING id, position"#,
            id,
            assignment.criteria as &[&str],
        )
        .fetch_all(&mut **tx)
        .await?;
        criteria.sort_by_key(|criterion| criterion.position);
        assignments.insert(
            assignment.title,
            (id, criteria.into_iter().map(|c| c.id).collect()),
        );
    }

    let emails: Vec<&str> = SEED_SUBMISSIONS
        .iter()
        .flat_map(|s| [s.email, s.reviewer])
        .collect();
    let people = sqlx::query!(
        r#"SELECT u.email, u.id AS user_id, e.id AS "enrolment_id?"
             FROM users u
             LEFT JOIN enrolments e
               ON e.user_id = u.id AND e.pathway_slug = $2 AND e.cohort_id IS NOT NULL
            WHERE u.email = ANY($1)"#,
        &emails as &[&str],
        SEED_CURRICULUM_SLUG,
    )
    .fetch_all(&mut **tx)
    .await?;
    let users: HashMap<String, Uuid> = people
        .iter()
        .map(|p| (p.email.clone(), p.user_id))
        .collect();
    let enrolments: HashMap<String, Uuid> = people
        .into_iter()
        .filter_map(|p| Some((p.email, p.enrolment_id?)))
        .collect();

    let mut created = 0usize;
    for seed in SEED_SUBMISSIONS {
        let (Some((assignment_id, criteria)), Some(&enrolment_id), Some(&learner_id)) = (
            assignments.get(seed.assignment),
            enrolments.get(seed.email),
            users.get(seed.email),
        ) else {
            continue;
        };
        let reviewer = users.get(seed.reviewer).copied();

        let id = sqlx::query_scalar!(
            // The window closes `SUBMISSION_WINDOW_DAYS` after the due date
            // (cohort start + `due_offset_days`, midnight UTC), capped at
            // NOW() so a cohort still under way gets no work from the future —
            // a future `submitted_at` would fail
            // `submissions_reviewed_after_submitted` on the first review. Every
            // timestamp of a submission sits before its anchor, so the cap
            // keeps them all in the past and in order. No row — an
            // enrolment outside any cohort — skips the seed rather than failing
            // the transaction. `make_interval` is STRICT: a NULL $8 (pending)
            // gives a NULL `reviewed_at`, as `submissions_reviewed_at_valid`
            // requires.
            r#"WITH window_close AS (
                   SELECT LEAST((c.start_date + a.due_offset_days + $9::int)::timestamp
                                    AT TIME ZONE 'UTC', NOW()) AS at
                     FROM enrolments e
                     JOIN cohorts c ON c.id = e.cohort_id
                     JOIN assignments a ON a.id = $1
                    WHERE e.id = $2)
               INSERT INTO submissions (assignment_id, enrolment_id, attempt, body, status,
                                        submitted_at, reviewed_by, reviewed_at)
                    SELECT $1, $2, $3, $4, $5,
                           at - make_interval(hours => $6),
                           $7,
                           at - make_interval(hours => $6) + make_interval(hours => $8::int)
                      FROM window_close
                 RETURNING id"#,
            assignment_id,
            enrolment_id,
            seed.attempt,
            seed.body,
            seed.status,
            seed.hours_before_close,
            reviewer,
            seed.reviewed_after_hours,
            SUBMISSION_WINDOW_DAYS,
        )
        .fetch_optional(&mut **tx)
        .await?;
        let Some(id) = id else {
            continue;
        };

        let criterion_ids: Vec<Uuid> = criteria.iter().take(seed.scores.len()).copied().collect();
        sqlx::query!(
            "INSERT INTO submission_scores (submission_id, criterion_id, score)
                  SELECT $1, criterion_id, score
                    FROM unnest($2::uuid[], $3::int2[]) AS t(criterion_id, score)",
            id,
            &criterion_ids,
            seed.scores,
        )
        .execute(&mut **tx)
        .await?;

        let (labels, urls): (Vec<&str>, Vec<&str>) = seed.links.iter().copied().unzip();
        sqlx::query!(
            "INSERT INTO submission_links (submission_id, position, label, url)
                  SELECT $1, (t.ord - 1)::int, t.label, t.url
                    FROM unnest($2::text[], $3::text[]) WITH ORDINALITY AS t(label, url, ord)",
            id,
            &labels as &[&str],
            &urls as &[&str],
        )
        .execute(&mut **tx)
        .await?;

        if !seed.feedback.is_empty() {
            sqlx::query!(
                "INSERT INTO submission_messages (submission_id, author_id, author_role, body,
                                                  created_at)
                      SELECT id, $2, $3, $4, reviewed_at FROM submissions WHERE id = $1",
                id,
                reviewer,
                AUTHOR_FACULTY,
                seed.feedback,
            )
            .execute(&mut **tx)
            .await?;
        }
        for (hours_before_close, body) in seed.learner_messages {
            // Placed against the submission, which carries the window close.
            sqlx::query!(
                "INSERT INTO submission_messages (submission_id, author_id, author_role, body,
                                                  created_at)
                      SELECT id, $2, $3, $4,
                             submitted_at + make_interval(hours => $6::int - $5::int)
                        FROM submissions WHERE id = $1",
                id,
                learner_id,
                AUTHOR_LEARNER,
                body,
                hours_before_close,
                seed.hours_before_close,
            )
            .execute(&mut **tx)
            .await?;
        }
        created += 1;
    }

    tracing::info!(
        assignments = assignments.len(),
        submissions = created,
        "Seeded assignments and submissions"
    );
    Ok(())
}

/// One topic per week; "Week 4 Live Session - Script & Transactions" is the
/// row Figma draws. A cohort longer than this wraps round.
const LIVE_SESSION_TOPICS: [&str; 14] = [
    "Bitcoin Fundamentals",
    "Keys & Addresses",
    "Wallets",
    "Script & Transactions",
    "The Network",
    "The Blockchain",
    "Mining & Consensus",
    "Segregated Witness",
    "Taproot",
    "Lightning Basics",
    "Privacy",
    "Bitcoin Core RPC",
    "Testing & Review",
    "Demo Day Prep",
];

/// Every session runs Tuesday 17:00–18:30, as Figma's rows do.
const LIVE_SESSION_STARTS_AT: &str = "17:00:00";
const LIVE_SESSION_ENDS_AT: &str = "18:30:00";

const LIVE_SESSION_DESCRIPTION: &str = "This week's live session: a walkthrough of the topic, \
     an exercise in breakout groups, and open Q&A.";

/// (item, minutes) — 90 minutes, as Figma's agenda totals.
const LIVE_SESSION_AGENDA: [(&str, i16); 4] = [
    ("Welcome and recap of last week", 10),
    ("Topic walkthrough", 40),
    ("Breakout group exercise", 30),
    ("Q&A and next steps", 10),
];

/// Figma's two checklists, item for item.
const LIVE_SESSION_BEFORE: [&str; 4] = [
    "Publish this week's materials",
    "Confirm guest lecturer",
    "Post agenda to Discord",
    "Assign breakout facilitators",
];
const CHECKLIST_UPLOAD_RECORDING: &str = "Upload recording";
const LIVE_SESSION_AFTER: [&str; 4] = [
    CHECKLIST_UPLOAD_RECORDING,
    "Post summary to Discord",
    "Open exercise submissions",
    "Log attendance",
];

/// (title, url) — links only.
const LIVE_SESSION_RESOURCES: [(&str, &str); 2] = [
    (
        "Mastering Bitcoin, 3rd edition",
        "https://github.com/bitcoinbook/bitcoinbook",
    ),
    (
        "Bitcoin Core RPC reference",
        "https://developer.bitcoin.org/reference/rpc/",
    ),
];

/// A cohort's recordings are published up to this week: MB's last two are
/// uploaded but not yet published.
const RECORDINGS_PUBLISHED_TO_WEEK: i32 = 12;

/// Every seeded cohort's live sessions: one a week, on Tuesdays from the
/// cohort's first one to its end, each with Figma's agenda, checklists and two
/// resource links. Dated by the cohort, never by `NOW()`, so whether a session
/// is upcoming is decided at read time.
///
/// A cohort with learners (MB and OS) also gets its history —
/// `seed_session_history`. Decided by the data, not by a cohort's name. That
/// history is of the sessions ended by the time of seeding: the ones that end
/// later are left for faculty to record and mark, as real ones would be.
///
/// `placed` is a cohort whose learners arrived after its sessions were made
/// (`seed_os_enrolments`): it gets its history then, on the warm path.
async fn seed_live_sessions(
    tx: &mut sqlx::PgTransaction<'_>,
    placed: Option<(Uuid, &SeedCohort)>,
) -> Result<(), sqlx::Error> {
    let seeded = sqlx::query_scalar!(r#"SELECT EXISTS (SELECT 1 FROM live_sessions) AS "seeded!""#)
        .fetch_one(&mut **tx)
        .await?;
    if seeded {
        if let Some((id, cohort)) = placed {
            seed_session_history(tx, id, &cohort.faculty_emails()).await?;
        }
        return Ok(());
    }

    let mut with_learners: Vec<(Uuid, &SeedCohort)> = Vec::new();
    // The seeder's own cohorts only — never an admin's that shares a title.
    let all: Vec<&SeedCohort> = SEED_COHORTS.iter().collect();
    for (id, cohort) in fixture_cohorts(tx, &all).await? {
        let has_learners = sqlx::query_scalar!(
            r#"SELECT EXISTS (SELECT 1 FROM enrolments WHERE cohort_id = $1) AS "exists!""#,
            id,
        )
        .fetch_one(&mut **tx)
        .await?;
        if has_learners {
            with_learners.push((id, cohort));
        }
        let topics = LIVE_SESSION_TOPICS.as_slice();
        // Week `w`'s session is `w - 1` weeks after the first Tuesday on or
        // after the start (ISODOW: Monday 1, Tuesday 2).
        sqlx::query!(
            r#"INSERT INTO live_sessions (cohort_id, title, held_on, starts_at, ends_at,
                                          timezone, location, capacity, description,
                                          created_by)
               SELECT c.id,
                      'Week ' || w || ' Live Session - '
                          || ($2::text[])[(w - 1) % cardinality($2::text[]) + 1],
                      d.first + (w - 1) * 7, $3::time, $4::time, $5,
                      'https://meet.google.com/' || substr(h.hash, 1, 3) || '-'
                          || substr(h.hash, 4, 4) || '-' || substr(h.hash, 8, 3),
                      c.capacity, $6, (SELECT id FROM users WHERE email = $7)
                 FROM cohorts c
                CROSS JOIN LATERAL (
                      SELECT c.start_date + (9 - EXTRACT(ISODOW FROM c.start_date)::int) % 7
                          AS first) d
                CROSS JOIN LATERAL generate_series(1, (c.end_date - d.first) / 7 + 1) AS w
                CROSS JOIN LATERAL (SELECT md5(c.slug || ':' || w) AS hash) h
                WHERE c.id = $1"#,
            id,
            topics as &[&str],
            LIVE_SESSION_STARTS_AT as &str,
            LIVE_SESSION_ENDS_AT as &str,
            SESSION_TIMEZONE,
            LIVE_SESSION_DESCRIPTION,
            cohort.faculty.first().map(|(email, _)| *email),
        )
        .execute(&mut **tx)
        .await?;
    }

    // What every session carries. The table was empty above, so "every row"
    // is exactly the rows just made.
    let (agenda, minutes): (Vec<&str>, Vec<i16>) = LIVE_SESSION_AGENDA.iter().copied().unzip();
    sqlx::query!(
        "INSERT INTO live_session_agenda_items (session_id, position, title, minutes)
              SELECT s.id, (a.ord - 1)::int, a.title, a.minutes
                FROM live_sessions s
               CROSS JOIN unnest($1::text[], $2::int2[]) WITH ORDINALITY AS a(title, minutes, ord)",
        &agenda as &[&str],
        &minutes,
    )
    .execute(&mut **tx)
    .await?;
    sqlx::query!(
        "INSERT INTO live_session_checklist_items (session_id, phase, position, label)
              SELECT s.id, p.phase, (i.ord - 1)::int, i.label
                FROM live_sessions s
               CROSS JOIN (VALUES ($1, $2::text[]), ($3, $4::text[])) AS p(phase, labels)
               CROSS JOIN LATERAL unnest(p.labels) WITH ORDINALITY AS i(label, ord)",
        PHASE_BEFORE,
        LIVE_SESSION_BEFORE.as_slice() as &[&str],
        PHASE_AFTER,
        LIVE_SESSION_AFTER.as_slice() as &[&str],
    )
    .execute(&mut **tx)
    .await?;
    let (titles, urls): (Vec<&str>, Vec<&str>) = LIVE_SESSION_RESOURCES.iter().copied().unzip();
    sqlx::query!(
        "INSERT INTO live_session_resources (session_id, position, title, url)
              SELECT s.id, (r.ord - 1)::int, r.title, r.url
                FROM live_sessions s
               CROSS JOIN unnest($1::text[], $2::text[]) WITH ORDINALITY AS r(title, url, ord)",
        &titles as &[&str],
        &urls as &[&str],
    )
    .execute(&mut **tx)
    .await?;

    for (id, cohort) in &with_learners {
        seed_session_history(tx, *id, &cohort.faculty_emails()).await?;
    }
    tracing::info!(with_history = with_learners.len(), "Seeded live sessions");
    Ok(())
}

/// What a cohort with learners would have from the sessions it has held: a
/// recording of every ended session, a register for every ended session but
/// its last (so the write has a real target), RSVPs, breakouts on its
/// homegroups, and its checklists ticked where the work was done. Seeded
/// sessions only (no `submission_key`): one scheduled in the wizard keeps what
/// it was given. Absences are drawn from a hash of the learner's email and
/// the week — deterministic, and rising gently from about 5% to 29% over the
/// term. `facilitators` are the cohort's faculty emails, in seed order.
///
/// Safe to run again: it fills in only what is missing and leaves what is
/// there — a recording, a tick, a session's breakouts, a mark or an RSVP;
/// members are refilled into the breakouts that are there. It runs again
/// when an admin has removed OS's whole roster and the next boot re-enrols it,
/// while the breakouts, which hang off the sessions, are still there.
async fn seed_session_history(
    tx: &mut sqlx::PgTransaction<'_>,
    cohort: Uuid,
    facilitators: &[&str],
) -> Result<(), sqlx::Error> {
    // Recorded once it has ended and published up to
    // `RECORDINGS_PUBLISHED_TO_WEEK`. Keyed by md5(slug:week), the hash
    // `seed_live_sessions` cuts the Meet link from — keep the two alike.
    sqlx::query!(
        "UPDATE live_sessions s
            SET recording_url = 'https://drive.google.com/file/d/'
                                || md5(c.slug || ':' || t.week) || '/view',
                recording_published = t.week <= $3
           FROM live_session_times t, cohorts c
          WHERE t.id = s.id AND c.id = s.cohort_id
            AND s.cohort_id = $1 AND s.submission_key IS NULL AND t.status = $2
            AND s.recording_url IS NULL",
        cohort,
        STATUS_ENDED,
        RECORDINGS_PUBLISHED_TO_WEEK,
    )
    .execute(&mut **tx)
    .await?;

    // One breakout per homegroup, the first two facilitated by the cohort's
    // first two faculty — for a session that has none yet. A session's
    // breakouts are kept as they are: positions come from the homegroups as
    // they stand now, and one an admin has added since would shift the rest.
    sqlx::query!(
        "INSERT INTO live_session_breakouts (session_id, position, name, cohort_group_id,
                                             facilitator_id)
              SELECT s.id, g.pos - 1, g.name, g.id,
                     CASE g.pos WHEN 1 THEN (SELECT id FROM users WHERE email = $2)
                                WHEN 2 THEN (SELECT id FROM users WHERE email = $3) END
                FROM live_sessions s
                JOIN (SELECT id, name, cohort_id,
                             row_number() OVER (ORDER BY name, id)::int AS pos
                        FROM cohort_groups WHERE cohort_id = $1) g
                  ON g.cohort_id = s.cohort_id
               WHERE s.submission_key IS NULL
                 AND NOT EXISTS (SELECT 1 FROM live_session_breakouts x
                                  WHERE x.session_id = s.id)",
        cohort,
        facilitators.first().copied(),
        facilitators.get(1).copied(),
    )
    .execute(&mut **tx)
    .await?;
    // Their members: each homegroup's, as the wizard would have dealt them.
    sqlx::query!(
        "INSERT INTO live_session_breakout_members (breakout_id, enrolment_id)
              SELECT b.id, e.id
                FROM live_session_breakouts b
                JOIN live_sessions s ON s.id = b.session_id
                JOIN enrolments e ON e.group_id = b.cohort_group_id AND e.cohort_id = s.cohort_id
               WHERE s.cohort_id = $1 AND s.submission_key IS NULL
         ON CONFLICT DO NOTHING",
        cohort,
    )
    .execute(&mut **tx)
    .await?;

    // The register (every ended week but the last) and the RSVPs (every week), from
    // one roll per learner and week so the two agree: an absent learner had
    // declined or said maybe. Marked by the session's creator half an hour
    // after it ended, capped at now so no mark is dated in the future.
    sqlx::query!(
        r#"WITH roll AS (
               SELECT s.id AS session_id, e.id AS enrolment_id, t.week, s.created_by,
                      t.start_instant, t.end_instant,
                      ('x' || substr(md5(u.email || ':' || t.week), 1, 7))::bit(28)::int % 100
                          AS roll,
                      t.status = $2 AS ended,
                      max(t.week) FILTER (WHERE t.status = $2) OVER () AS last_week
                 FROM live_sessions s
                 JOIN live_session_times t ON t.id = s.id
                 JOIN enrolments e ON e.cohort_id = s.cohort_id
                 JOIN users u ON u.id = e.user_id
                WHERE s.cohort_id = $1 AND s.submission_key IS NULL),
           marked AS (
               INSERT INTO live_session_attendance (session_id, enrolment_id, status,
                                                    marked_by, marked_at)
               SELECT session_id, enrolment_id,
                      CASE WHEN roll < 3 + 2 * week THEN 'absent' ELSE 'present' END,
                      created_by, LEAST(end_instant + INTERVAL '30 minutes', NOW())
                 FROM roll
                WHERE ended AND week < last_week
               ON CONFLICT DO NOTHING
               RETURNING 1)
           INSERT INTO live_session_rsvps (session_id, enrolment_id, response, responded_at)
           SELECT session_id, enrolment_id,
                  CASE WHEN roll < 3 + 2 * week
                       THEN CASE WHEN roll % 2 = 0 THEN 'declined' ELSE 'maybe' END
                       WHEN roll % 10 = 0 THEN 'maybe'
                       ELSE 'attending' END,
                  LEAST(start_instant - INTERVAL '2 days', NOW())
             FROM roll
           ON CONFLICT DO NOTHING"#,
        cohort,
        STATUS_ENDED,
    )
    .execute(&mut **tx)
    .await?;

    // Ticked where the work was done: the preparation before every session
    // that has begun; after it, the recording upload where there is one and
    // the rest once the register was taken.
    sqlx::query!(
        "UPDATE live_session_checklist_items i
            SET done_at = LEAST(CASE WHEN i.phase = $2
                                     THEN t.start_instant - INTERVAL '1 day'
                                     ELSE t.end_instant + INTERVAL '2 hours' END,
                                NOW()),
                done_by = s.created_by
           FROM live_sessions s
           JOIN live_session_times t ON t.id = s.id
          WHERE i.session_id = s.id AND s.cohort_id = $1 AND s.submission_key IS NULL
            AND i.done_at IS NULL AND t.start_instant <= NOW()
            AND (i.phase = $2
                 OR (i.label = $3 AND s.recording_url IS NOT NULL)
                 OR (i.label <> $3
                     AND EXISTS (SELECT 1 FROM live_session_attendance a
                                  WHERE a.session_id = s.id)))",
        cohort,
        PHASE_BEFORE,
        CHECKLIST_UPLOAD_RECORDING,
    )
    .execute(&mut **tx)
    .await?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::live_session::CHECKLIST_PHASES;
    use crate::models::submission::{
        FEEDBACK_MAX_LENGTH, MAX_CRITERION_SCORE, SUBMISSION_STATUSES, SUBMISSION_TYPES,
    };

    /// Every CHECK the live session rows meet, and the Figma row the topics
    /// must still produce.
    #[test]
    fn seed_live_sessions_satisfy_the_schema() {
        let total: i16 = LIVE_SESSION_AGENDA.iter().map(|(_, minutes)| minutes).sum();
        assert_eq!(total, 90);
        for (title, minutes) in LIVE_SESSION_AGENDA {
            assert!(!title.is_empty() && title.chars().count() <= 120, "{title}");
            assert!((1..=480).contains(&minutes), "{title}");
        }
        for label in LIVE_SESSION_BEFORE.iter().chain(&LIVE_SESSION_AFTER) {
            assert!(!label.is_empty() && label.chars().count() <= 120, "{label}");
        }
        assert!(LIVE_SESSION_AFTER.contains(&CHECKLIST_UPLOAD_RECORDING));
        assert!(
            CHECKLIST_PHASES.contains(&PHASE_BEFORE) && CHECKLIST_PHASES.contains(&PHASE_AFTER)
        );
        for (title, url) in LIVE_SESSION_RESOURCES {
            assert!(!title.is_empty() && title.chars().count() <= 120, "{title}");
            assert!(url.starts_with("https://"), "{url}");
        }
        assert_eq!(LIVE_SESSION_TOPICS[3], "Script & Transactions");
        for topic in LIVE_SESSION_TOPICS {
            let title = format!("Week 99 Live Session - {topic}");
            assert!(title.chars().count() <= 160, "{title}");
        }
        // HH:MM:SS compares as text.
        assert!(LIVE_SESSION_STARTS_AT < LIVE_SESSION_ENDS_AT);
        assert!(LIVE_SESSION_DESCRIPTION.chars().count() <= 2000);
        for cohort in SEED_COHORTS {
            assert!((1..=500).contains(&cohort.capacity), "{}", cohort.title);
        }
        for title in TEST_FACULTY_COHORTS {
            assert!(SEED_COHORTS.iter().any(|c| c.title == *title), "{title}");
        }
        // `fixture_cohorts` tells the fixtures apart by slug.
        let slugs: std::collections::HashSet<String> =
            SEED_COHORTS.iter().map(fixture_slug).collect();
        assert_eq!(slugs.len(), SEED_COHORTS.len());
    }

    /// Both rosters: one account each, statuses the table accepts, and every
    /// OS learner's homegroup one the cohort has.
    #[test]
    fn seed_learners_are_consistent() {
        use crate::models::enrolment::LEARNER_STATUSES;
        let all: Vec<&SeedLearner> = all_seed_learners().collect();
        let emails: std::collections::HashSet<&str> = all.iter().map(|l| l.email).collect();
        assert_eq!(emails.len(), all.len(), "an email is used twice");
        let handles: std::collections::HashSet<&str> =
            all.iter().map(|l| l.github_handle).collect();
        assert_eq!(handles.len(), all.len(), "a GitHub handle is used twice");
        for learner in &all {
            assert!(
                LEARNER_STATUSES.contains(&learner.status),
                "{}",
                learner.email
            );
            assert!((0..=100).contains(&learner.progress), "{}", learner.email);
            assert!(learner.email.ends_with("@example.com"), "{}", learner.email);
        }
        let os = SEED_COHORTS
            .iter()
            .find(|c| c.pathway_slug == OS_PATHWAY_SLUG)
            .expect("an OS cohort");
        for learner in SEED_OS_LEARNERS {
            // `completed_at` would be required (`enrolments_completed_at_valid`).
            assert_ne!(learner.status, "completed", "{}", learner.email);
            assert!(
                SEED_GROUPS
                    .iter()
                    .any(|g| g.cohort_title == os.title && g.name == learner.homegroup),
                "{}",
                learner.email
            );
        }
    }

    fn assignment(title: &str) -> &'static SeedAssignment {
        SEED_ASSIGNMENTS
            .iter()
            .find(|a| a.title == title)
            .unwrap_or_else(|| panic!("no seed assignment {title:?}"))
    }

    #[test]
    fn seed_assignments_satisfy_the_schema() {
        for a in SEED_ASSIGNMENTS {
            assert!(SUBMISSION_TYPES.contains(&a.kind), "{}", a.title);
            assert!(
                a.max_attempts >= 1 && (1..=5).contains(&a.week),
                "{}",
                a.title
            );
            assert_eq!(a.criteria.len(), 4, "{}", a.title);
        }
    }

    /// Every CHECK on `submissions`, `submission_scores` and
    /// `submission_messages`, and the story the rows tell: a second attempt
    /// follows a returned first one, and every message falls inside the window.
    #[test]
    fn seed_submissions_are_consistent() {
        for s in SEED_SUBMISSIONS {
            let a = assignment(s.assignment);
            let at = format!("{} / {} #{}", s.email, s.assignment, s.attempt);
            assert!(SUBMISSION_STATUSES.contains(&s.status), "{at}");
            assert!((1..=a.max_attempts).contains(&s.attempt), "{at}");
            assert!((1..=14 * 24).contains(&s.hours_before_close), "{at}");

            let pending = s.status == "pending";
            assert_eq!(pending, s.reviewed_after_hours.is_none(), "{at}");
            assert_eq!(pending, s.reviewer.is_empty(), "{at}");
            if let Some(after) = s.reviewed_after_hours {
                // Reviewed after it came in, and before the window closes.
                assert!(after >= 0 && after < s.hours_before_close, "{at}");
            }
            assert!(s.scores.len() <= a.criteria.len(), "{at}");
            assert!(
                s.scores
                    .iter()
                    .all(|x| (1..=MAX_CRITERION_SCORE).contains(x)),
                "{at}"
            );
            if s.status == "reviewed" {
                assert_eq!(s.scores.len(), a.criteria.len(), "{at}");
            }
            if pending {
                assert!(s.scores.is_empty() && s.feedback.is_empty(), "{at}");
            }
            if s.status == "resubmit" {
                assert!(!s.feedback.is_empty(), "{at}");
                assert!(s.attempt < a.max_attempts, "{at}");
            }
            assert!(s.feedback.chars().count() <= FEEDBACK_MAX_LENGTH, "{at}");
            for (before_close, body) in s.learner_messages {
                assert!(
                    *before_close > 0 && *before_close < s.hours_before_close,
                    "{at}"
                );
                assert!(!body.is_empty() && body.chars().count() <= FEEDBACK_MAX_LENGTH);
            }
            if a.kind == "github" {
                assert!(
                    s.links
                        .iter()
                        .any(|(_, url)| url.starts_with("https://github.com/")),
                    "{at}"
                );
            }

            if s.attempt > 1 {
                let previous = SEED_SUBMISSIONS
                    .iter()
                    .find(|p| {
                        p.email == s.email
                            && p.assignment == s.assignment
                            && p.attempt == s.attempt - 1
                    })
                    .unwrap_or_else(|| panic!("{at}: no previous attempt"));
                assert_eq!(previous.status, "resubmit", "{at}");
                let returned_before_close =
                    previous.hours_before_close - previous.reviewed_after_hours.unwrap_or(0);
                assert!(returned_before_close > s.hours_before_close, "{at}");
            }
            let twins = SEED_SUBMISSIONS
                .iter()
                .filter(|o| {
                    o.email == s.email && o.assignment == s.assignment && o.attempt == s.attempt
                })
                .count();
            assert_eq!(twins, 1, "{at}: submissions_attempt_unique");
        }
    }
}
