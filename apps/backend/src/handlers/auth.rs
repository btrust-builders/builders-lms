use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use axum::{extract::State, http::StatusCode, Json};
use rand::RngCore;
use sha2::{Digest, Sha256};
use validator::ValidateEmail;

use crate::middleware::auth::{create_token, AuthUser};
use crate::models::user::{
    AuthResponse, ForgotPasswordRequest, LoginRequest, MessageResponse, ResetPasswordRequest,
    SignupRequest, User, UserResponse, ROLE_STUDENT,
};
use crate::services::email::{send_password_reset_email, send_welcome_email};
use crate::AppState;

const PASSWORD_MIN_LENGTH: usize = 5;
const PASSWORD_MAX_LENGTH: usize = 50;

fn build_auth_response(user: User, state: &AppState) -> Result<Json<AuthResponse>, StatusCode> {
    let token = create_token(
        &user.id,
        &user.roles,
        &state.encoding_key,
        state.config.jwt_expiry,
    )
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
    Ok(Json(AuthResponse {
        token,
        user: user.into(),
    }))
}

pub async fn signup(
    State(state): State<AppState>,
    Json(req): Json<SignupRequest>,
) -> Result<Json<AuthResponse>, StatusCode> {
    let email = req.email.trim().to_lowercase();
    let name = req.name.trim().to_string();

    if name.is_empty()
        || email.is_empty()
        || !email.validate_email()
        || req.password.len() < PASSWORD_MIN_LENGTH
        || req.password.len() > PASSWORD_MAX_LENGTH
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    let password = req.password;
    let password_hash = tokio::task::spawn_blocking(move || {
        let salt = SaltString::generate(&mut OsRng);
        Argon2::default()
            .hash_password(password.as_bytes(), &salt)
            .map(|h| h.to_string())
    })
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let default_roles = vec![ROLE_STUDENT.to_string()];
    let user = sqlx::query_as!(
        User,
        r#"INSERT INTO users (email, name, password_hash, roles)
           VALUES ($1, $2, $3, $4)
           RETURNING id, email, name, password_hash, roles, created_at, updated_at"#,
        &email,
        &name,
        &password_hash,
        &default_roles as &[String]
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
        StatusCode::INTERNAL_SERVER_ERROR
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
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    else {
        tracing::warn!(email = %email, "login failed: invalid credentials");
        return Err(StatusCode::UNAUTHORIZED);
    };

    let Some(stored_hash) = user.password_hash.clone() else {
        tracing::warn!(email = %email, "login failed: OAuth-only account");
        return Err(StatusCode::UNAUTHORIZED);
    };

    let verify_result = tokio::task::spawn_blocking(move || {
        let parsed_hash =
            PasswordHash::new(&stored_hash).map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;
        Argon2::default()
            .verify_password(password.as_bytes(), &parsed_hash)
            .map_err(|_| StatusCode::UNAUTHORIZED)
    })
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if let Err(status) = verify_result {
        match status {
            StatusCode::UNAUTHORIZED => {
                tracing::warn!(email = %email, "login failed: invalid credentials");
            }
            StatusCode::INTERNAL_SERVER_ERROR => {
                tracing::error!(
                    email = %email,
                    "login failed: internal error during password verification"
                );
            }
            _ => {
                tracing::error!(
                    email = %email,
                    status = %status,
                    "login failed: unexpected error during password verification"
                );
            }
        }
        return Err(status);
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
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(user))
}

pub async fn logout() -> StatusCode {
    StatusCode::OK
}

pub async fn forgot_password(
    State(state): State<AppState>,
    Json(req): Json<ForgotPasswordRequest>,
) -> Result<Json<MessageResponse>, StatusCode> {
    let email = req.email.trim().to_lowercase();

    let success = Json(MessageResponse {
        message: "If that email is registered, a reset link has been sent.".to_string(),
    });

    if email.is_empty() || !email.validate_email() {
        return Ok(success);
    }

    let Some(user_id) = sqlx::query_scalar!("SELECT id FROM users WHERE email = $1", &email)
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    else {
        tracing::info!(email = %email, "forgot_password: email not found");
        return Ok(success);
    };

    let mut token_bytes = [0u8; 32];
    rand::rng().fill_bytes(&mut token_bytes);
    let raw_token = hex::encode(token_bytes);
    let token_hash = hex::encode(Sha256::digest(raw_token.as_bytes()));
    let expires_at = chrono::Utc::now() + chrono::Duration::hours(1);

    sqlx::query!(
        "UPDATE users SET password_reset_token_hash = $1, password_reset_expires_at = $2, updated_at = NOW() WHERE id = $3",
        &token_hash,
        expires_at,
        user_id
    )
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    tracing::info!(user_id = %user_id, "password reset requested");
    let state_clone = state.clone();
    let email_clone = email.clone();
    tokio::spawn(async move {
        if let Err(e) = send_password_reset_email(&state_clone, &email_clone, &raw_token).await {
            tracing::error!(error = %e, email = %email_clone, "failed to send password reset email");
        }
    });

    Ok(success)
}

pub async fn reset_password(
    State(state): State<AppState>,
    Json(req): Json<ResetPasswordRequest>,
) -> Result<Json<MessageResponse>, StatusCode> {
    if req.token.is_empty()
        || req.password.len() < PASSWORD_MIN_LENGTH
        || req.password.len() > PASSWORD_MAX_LENGTH
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    let token_hash = hex::encode(Sha256::digest(req.token.as_bytes()));

    // Validate token exists and is not expired before expensive hashing
    let Some(user_id) = sqlx::query_scalar!(
        "SELECT id FROM users WHERE password_reset_token_hash = $1 AND password_reset_expires_at > NOW()",
        &token_hash
    )
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    else {
        tracing::warn!("reset_password: invalid or expired token");
        return Err(StatusCode::BAD_REQUEST);
    };

    let password = req.password;
    let password_hash = tokio::task::spawn_blocking(move || {
        let salt = SaltString::generate(&mut OsRng);
        Argon2::default()
            .hash_password(password.as_bytes(), &salt)
            .map(|h| h.to_string())
    })
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    // Atomic update — re-check token to prevent race condition
    let result = sqlx::query!(
        "UPDATE users SET password_hash = $1, password_reset_token_hash = NULL, password_reset_expires_at = NULL, updated_at = NOW() WHERE id = $2 AND password_reset_token_hash = $3 RETURNING id",
        &password_hash,
        user_id,
        &token_hash
    )
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    let Some(_) = result else {
        tracing::warn!("reset_password: token consumed by concurrent request");
        return Err(StatusCode::BAD_REQUEST);
    };

    tracing::info!(user_id = %user_id, "password reset successful");
    Ok(Json(MessageResponse {
        message: "Password has been reset successfully.".to_string(),
    }))
}
