use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use axum::{extract::State, http::StatusCode, Json};
use rand::Rng;
use validator::ValidateEmail;

use crate::handlers::curriculum::internal;
use crate::middleware::auth::{create_token, AuthUser};
use crate::models::pathway::ENGAGEMENT_MODES;
use crate::models::user::{
    AuthResponse, ForgotPasswordRequest, LoginRequest, MessageResponse, ResetPasswordRequest,
    SignupRequest, User, UserResponse, VerifyResetCodeRequest, ROLE_STUDENT,
};
use crate::services::email::{send_password_reset_email, send_welcome_email};
use crate::AppState;

/// Mirrors the column widths in the schema. The DB owns these invariants; the
/// constants exist only so an over-long value returns a 400 here rather than
/// surfacing as a 500 from Postgres error 22001.
const PROFILE_FIELD_MAX_LENGTH: usize = 128;
const NAME_MAX_LENGTH: usize = 255;

const PASSWORD_MIN_LENGTH: usize = 5;
const PASSWORD_MAX_LENGTH: usize = 50;

fn build_auth_response(user: User, state: &AppState) -> Result<Json<AuthResponse>, StatusCode> {
    let token = create_token(
        &user.id,
        &user.roles,
        &state.encoding_key,
        state.config.jwt_expiry,
    )
    .map_err(internal("sign jwt"))?;
    Ok(Json(AuthResponse {
        token,
        user: user.into(),
    }))
}

/// Normalise one optional profile field: trim it, treat an empty string as
/// absent so the column holds NULL rather than "", and reject anything past the
/// column width. The wizard sends "" for the two optional handles.
fn profile_field(value: Option<String>) -> Result<Option<String>, StatusCode> {
    let value = value
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty());
    match &value {
        Some(v) if v.len() > PROFILE_FIELD_MAX_LENGTH => Err(StatusCode::BAD_REQUEST),
        _ => Ok(value),
    }
}

pub async fn signup(
    State(state): State<AppState>,
    Json(req): Json<SignupRequest>,
) -> Result<Json<AuthResponse>, StatusCode> {
    let email = req.email.trim().to_lowercase();
    let name = req.name.trim().to_string();

    // Named per field rather than mapped over an array: an array plus a
    // positional destructure would let a reordering silently write one column's
    // value into another, and every field here is the same type.
    let pathway = profile_field(req.pathway)?;
    let engagement_mode = profile_field(req.engagement_mode)?;
    let country = profile_field(req.country)?;
    let timezone = profile_field(req.timezone)?;
    let github_handle = profile_field(req.github_handle)?;
    let discord_handle = profile_field(req.discord_handle)?;

    if name.is_empty()
        || name.len() > NAME_MAX_LENGTH
        || email.is_empty()
        || !email.validate_email()
        || !(PASSWORD_MIN_LENGTH..=PASSWORD_MAX_LENGTH).contains(&req.password.len())
        || engagement_mode
            .as_deref()
            .is_some_and(|m| !ENGAGEMENT_MODES.contains(&m))
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    let password_hash = argon2_hash(req.password).await?;

    let default_roles = vec![ROLE_STUDENT.to_string()];
    let user = sqlx::query_as!(
        User,
        r#"INSERT INTO users (
               email, name, password_hash, roles,
               pathway, engagement_mode, country, timezone,
               github_handle, discord_handle
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING id, email, name, password_hash, roles, created_at, updated_at"#,
        &email,
        &name,
        &password_hash,
        &default_roles as &[String],
        pathway.as_deref(),
        engagement_mode.as_deref(),
        country.as_deref(),
        timezone.as_deref(),
        github_handle.as_deref(),
        discord_handle.as_deref()
    )
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        if let sqlx::Error::Database(db_err) = &e {
            if db_err.code().as_deref() == Some("23505") {
                tracing::warn!(email = %email, "signup rejected: email already exists");
                return StatusCode::CONFLICT;
            }
        }
        internal("insert user")(e)
    })?;

    tracing::info!(user_id = %user.id, email = %email, "user signed up");

    let state_clone = state.clone();
    let email_clone = email.clone();
    let name_clone = name.clone();
    tokio::spawn(async move {
        if let Err(e) = send_welcome_email(&state_clone, &email_clone, &name_clone).await {
            tracing::error!(error = %e, email = %email_clone, "failed to send welcome email");
        }
    });

    build_auth_response(user, &state)
}

pub async fn login(
    State(state): State<AppState>,
    Json(req): Json<LoginRequest>,
) -> Result<Json<AuthResponse>, StatusCode> {
    let email = req.email.trim().to_lowercase();
    let password = req.password;

    if password.len() > PASSWORD_MAX_LENGTH {
        return Err(StatusCode::UNAUTHORIZED);
    }

    let Some(user) = sqlx::query_as!(
        User,
        "SELECT id, email, name, password_hash, roles, created_at, updated_at FROM users WHERE email = $1",
        &email
    )
    .fetch_optional(&state.db)
    .await
    .map_err(internal("look up user for login"))?
    else {
        tracing::warn!(email = %email, "login failed: invalid credentials");
        return Err(StatusCode::UNAUTHORIZED);
    };

    // The row has no password. `password_hash` stays nullable because a row can
    // legitimately have none — a seeded fixture, or a hash cleared by hand.
    // There is nothing for this branch to do but refuse: `forgot_password`
    // below resolves by email alone with no password precondition, so such an
    // account recovers itself through the reset flow.
    //
    // Deliberately the same 401 and the same generic message as a wrong
    // password. A distinct response here would confirm the address is
    // registered, and the login screen already renders a "Forgot Password?"
    // link beside the error, so the way out is on screen either way.
    let Some(stored_hash) = user.password_hash.clone() else {
        tracing::warn!(email = %email, "login failed: no password set; recover via reset");
        return Err(StatusCode::UNAUTHORIZED);
    };

    if !argon2_verify(stored_hash, password).await? {
        tracing::warn!(email = %email, "login failed: invalid credentials");
        return Err(StatusCode::UNAUTHORIZED);
    }

    tracing::info!(user_id = %user.id, email = %email, "user logged in");
    build_auth_response(user, &state)
}

pub async fn me(
    State(state): State<AppState>,
    auth: AuthUser,
) -> Result<Json<UserResponse>, StatusCode> {
    let user = sqlx::query_as!(
        UserResponse,
        "SELECT id, email, name, roles FROM users WHERE id = $1",
        auth.id
    )
    .fetch_optional(&state.db)
    .await
    .map_err(internal("load current user"))?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(user))
}

pub async fn logout() -> StatusCode {
    StatusCode::OK
}

const RESET_CODE_TTL_MINUTES: i64 = 30;
const RESET_CODE_MAX_ATTEMPTS: i32 = 5;

/// Mint a 6-digit code for `email`, store its hash and expiry, and return the
/// raw code — or `None` if no such user exists. Shared with
/// `handlers::users::invite_users` (an invite is a reset code with a longer
/// TTL), so the hashing, the attempts reset and the column set cannot drift.
///
/// The hash always runs, even for an unknown email — the timing guard
/// `forgot_password` relies on.
pub(crate) async fn issue_reset_code(
    db: &sqlx::PgPool,
    email: &str,
    ttl: chrono::Duration,
) -> Result<Option<String>, StatusCode> {
    let raw_code = generate_reset_code();
    let code_hash = argon2_hash(raw_code.clone()).await?;
    let expires_at = chrono::Utc::now() + ttl;

    let user_id = sqlx::query_scalar!(
        "UPDATE users
            SET password_reset_token_hash = $1,
                password_reset_expires_at = $2,
                password_reset_attempts = 0,
                updated_at = NOW()
          WHERE email = $3
        RETURNING id",
        &code_hash,
        expires_at,
        email,
    )
    .fetch_optional(db)
    .await
    .map_err(internal("store reset code"))?;

    Ok(user_id.map(|_| raw_code))
}

fn generate_reset_code() -> String {
    format!("{:06}", rand::rng().random_range(0..1_000_000u32))
}

fn is_valid_code_format(code: &str) -> bool {
    code.len() == 6 && code.chars().all(|c| c.is_ascii_digit())
}

/// `pub(crate)` for `crate::seed`, which needs the same hash the login path
/// will verify against — one function is what guarantees the `Argon2::default()`
/// parameters cannot drift between the two.
///
/// The `StatusCode` error type is an HTTP artefact that reads oddly from
/// startup code, and it costs the seeder a cause to log. The right shape is a
/// `services::password` module beside `services::email` holding this and
/// `argon2_verify` with an honest error, with the handlers mapping to
/// `StatusCode` at the boundary. Separate change.
pub(crate) async fn argon2_hash(secret: String) -> Result<String, StatusCode> {
    tokio::task::spawn_blocking(move || {
        let salt = SaltString::generate(&mut OsRng);
        Argon2::default()
            .hash_password(secret.as_bytes(), &salt)
            .map(|h| h.to_string())
    })
    .await
    .map_err(internal("join argon2 hash task"))?
    .map_err(internal("argon2 hash"))
}

async fn argon2_verify(hash: String, secret: String) -> Result<bool, StatusCode> {
    // The error is mapped after `.await`, not inside the closure: a blocking
    // thread has no request span, so a log line from in there would lose the
    // request_id that ties it to the 500.
    tokio::task::spawn_blocking(move || {
        PasswordHash::new(&hash).map(|parsed| {
            Argon2::default()
                .verify_password(secret.as_bytes(), &parsed)
                .is_ok()
        })
    })
    .await
    .map_err(internal("join argon2 verify task"))?
    .map_err(internal("parse stored argon2 hash"))
}

pub async fn forgot_password(
    State(state): State<AppState>,
    Json(req): Json<ForgotPasswordRequest>,
) -> Result<Json<MessageResponse>, StatusCode> {
    let email = req.email.trim().to_lowercase();

    let success = Json(MessageResponse {
        message: "If that email is registered, a reset code has been sent.".to_string(),
    });

    if email.is_empty() || !email.validate_email() {
        return Ok(success);
    }

    // `issue_reset_code` always hashes, so the response time doesn't leak
    // whether the email exists.
    let issued = issue_reset_code(
        &state.db,
        &email,
        chrono::Duration::minutes(RESET_CODE_TTL_MINUTES),
    )
    .await?;

    let Some(raw_code) = issued else {
        tracing::info!(email = %email, "forgot_password: email not found");
        return Ok(success);
    };

    tracing::info!(email = %email, "password reset code issued");
    let state_clone = state.clone();
    let email_clone = email.clone();
    tokio::spawn(async move {
        if let Err(e) = send_password_reset_email(&state_clone, &email_clone, &raw_code).await {
            tracing::error!(error = %e, email = %email_clone, "failed to send password reset email");
        }
    });

    Ok(success)
}

pub async fn verify_reset_code(
    State(state): State<AppState>,
    Json(req): Json<VerifyResetCodeRequest>,
) -> Result<Json<MessageResponse>, StatusCode> {
    let email = req.email.trim().to_lowercase();
    let code = req.code.trim().to_string();

    if !is_valid_code_format(&code) || email.is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }

    let (_user_id, _) = check_reset_code(&state, &email, &code).await?;

    Ok(Json(MessageResponse {
        message: "Code verified.".to_string(),
    }))
}

pub async fn reset_password(
    State(state): State<AppState>,
    Json(req): Json<ResetPasswordRequest>,
) -> Result<Json<AuthResponse>, StatusCode> {
    let email = req.email.trim().to_lowercase();
    let code = req.code.trim().to_string();

    if !is_valid_code_format(&code)
        || email.is_empty()
        || req.password.len() < PASSWORD_MIN_LENGTH
        || req.password.len() > PASSWORD_MAX_LENGTH
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    let (user_id, code_hash) = check_reset_code(&state, &email, &code).await?;
    let password_hash = argon2_hash(req.password).await?;

    // Re-check the hash in the WHERE so a concurrent reset can't double-spend the code.
    let user = sqlx::query_as!(
        User,
        "UPDATE users
            SET password_hash = $1,
                password_reset_token_hash = NULL,
                password_reset_expires_at = NULL,
                password_reset_attempts = 0,
                updated_at = NOW()
          WHERE id = $2 AND password_reset_token_hash = $3
        RETURNING id, email, name, password_hash, roles, created_at, updated_at",
        &password_hash,
        user_id,
        &code_hash
    )
    .fetch_optional(&state.db)
    .await
    .map_err(internal("set new password"))?;

    let Some(user) = user else {
        tracing::warn!("reset_password: code consumed by concurrent request");
        return Err(StatusCode::BAD_REQUEST);
    };

    tracing::info!(user_id = %user_id, "password reset successful");
    build_auth_response(user, &state)
}

/// Validates the code for `email`: row lookup, attempt cap, expiry, argon2 verify.
/// Returns (user_id, stored_hash) on success. Increments the attempt counter on a
/// wrong-but-well-formed code. Returns 400 for every failure mode so callers can't
/// distinguish "unknown email" from "wrong code" from "expired".
async fn check_reset_code(
    state: &AppState,
    email: &str,
    code: &str,
) -> Result<(uuid::Uuid, String), StatusCode> {
    let row = sqlx::query!(
        "SELECT id, password_reset_token_hash, password_reset_expires_at, password_reset_attempts
           FROM users WHERE email = $1",
        email
    )
    .fetch_optional(&state.db)
    .await
    .map_err(internal("look up reset code"))?;

    let Some(row) = row else {
        return Err(StatusCode::BAD_REQUEST);
    };

    let (Some(hash), Some(expires_at)) =
        (row.password_reset_token_hash, row.password_reset_expires_at)
    else {
        return Err(StatusCode::BAD_REQUEST);
    };

    if row.password_reset_attempts >= RESET_CODE_MAX_ATTEMPTS {
        tracing::warn!(user_id = %row.id, "reset code: attempt cap reached");
        return Err(StatusCode::BAD_REQUEST);
    }

    if expires_at <= chrono::Utc::now() {
        return Err(StatusCode::BAD_REQUEST);
    }

    let ok = argon2_verify(hash.clone(), code.to_string()).await?;
    if !ok {
        sqlx::query!(
            "UPDATE users SET password_reset_attempts = password_reset_attempts + 1 WHERE id = $1",
            row.id
        )
        .execute(&state.db)
        .await
        .map_err(internal("count reset code attempt"))?;
        tracing::warn!(user_id = %row.id, "reset code: wrong code");
        return Err(StatusCode::BAD_REQUEST);
    }

    Ok((row.id, hash))
}
