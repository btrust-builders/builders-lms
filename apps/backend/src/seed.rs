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
//! Accounts only. The schema has one table, `users`; every cohort, pathway,
//! group, notice and event on the admin screens lives in
//! the frontend's own process memory (`apps/frontend/lib/mock/*`) and has no
//! table behind it. Seeding an account is the one thing those fixtures cannot
//! fake.
//!
//! ## The guards, and why each is load-bearing
//!
//! 1. `AppEnv::is_seedable()` is an allow-list, because an unrecognised
//!    `APP_ENV` falls back to `Local` and a deny-list would then seed a
//!    misconfigured production box.
//! 2. `SEED_PASSWORD` unset means skip. This is the guard that actually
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

/// Insert any missing test users. Never fails the caller.
pub async fn run(pool: &PgPool, cfg: &Config) {
    if !cfg.app_env.is_seedable() {
        return;
    }

    let Some(password) = cfg.seed_password.as_deref() else {
        tracing::info!(
            env = %cfg.app_env,
            "SEED_PASSWORD is not set, so no test users were seeded"
        );
        return;
    };

    if let Err(err) = seed(pool, password).await {
        // Deliberately not fatal — see guard 4.
        tracing::error!(error = %err, "Seeding test users failed; continuing without them");
    }
}

async fn seed(pool: &PgPool, password: &str) -> Result<(), sqlx::Error> {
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

    let emails: Vec<&str> = SEED_USERS.iter().map(|u| u.email).collect();
    let existing: Vec<String> = sqlx::query_scalar!(
        "SELECT email FROM users WHERE email = ANY($1)",
        &emails as &[&str]
    )
    .fetch_all(&mut *tx)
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
        .fetch_optional(&mut *tx)
        .await?;

        if inserted.is_some() {
            created.push(user.email);
        }
    }

    tx.commit().await?;

    if !created.is_empty() {
        tracing::info!(
            users = %created.join(", "),
            "Seeded test users; they share the SEED_PASSWORD value"
        );
    }

    Ok(())
}
