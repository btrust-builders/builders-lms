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

    // Unconditional: a pathway needs no password, and an unseeded `pathways`
    // table draws an empty Academy Pathways grid under a "0 pathways" badge.
    seed_pathways(&mut tx).await?;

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
    let existing: Vec<String> = sqlx::query_scalar!(
        "SELECT email FROM users WHERE email = ANY($1)",
        &emails as &[&str]
    )
    .fetch_all(&mut **tx)
    .await?;

    let missing: Vec<&SeedUser> = SEED_USERS
        .iter()
        .filter(|u| !existing.iter().any(|e| e == u.email))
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
    let existing: Vec<String> = sqlx::query_scalar!(
        "SELECT slug FROM pathways WHERE slug = ANY($1)",
        &slugs as &[&str]
    )
    .fetch_all(&mut **tx)
    .await?;

    let mut created = Vec::new();

    for (index, pathway) in SEED_PATHWAYS.iter().enumerate() {
        if existing.iter().any(|slug| slug == pathway.slug) {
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
