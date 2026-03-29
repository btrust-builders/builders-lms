use argon2::{
    password_hash::{rand_core::OsRng, PasswordHash, PasswordHasher, PasswordVerifier, SaltString},
    Argon2,
};
use axum::{extract::State, http::StatusCode, Json};
use validator::ValidateEmail;

use crate::middleware::auth::{create_token, AuthUser};
use crate::models::user::{AuthResponse, LoginRequest, Role, SignupRequest, User, UserResponse};
use crate::AppState;

const PASSWORD_MIN_LENGTH: usize = 5;
const PASSWORD_MAX_LENGTH: usize = 50;

fn build_auth_response(user: User, state: &AppState) -> Result<Json<AuthResponse>, StatusCode> {
    let token = create_token(
        &user.id,
        &user.role.to_string(),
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

    let user = sqlx::query_as!(
        User,
        r#"INSERT INTO users (email, name, password_hash, role)
           VALUES ($1, $2, $3, $4)
           RETURNING id, email, name, password_hash, role as "role: Role", created_at, updated_at"#,
        &email,
        &name,
        &password_hash,
        Role::Student as Role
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
        r#"SELECT id, email, name, password_hash, role as "role: Role", created_at, updated_at
           FROM users WHERE email = $1"#,
        &email
    )
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    else {
        tracing::warn!(email = %email, "login failed: invalid credentials");
        return Err(StatusCode::UNAUTHORIZED);
    };

    let stored_hash = user.password_hash.clone();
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
        r#"SELECT id, email, name, role as "role: Role" FROM users WHERE id = $1"#,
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
