use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

pub const ROLE_STUDENT: &str = "student";
pub const ROLE_INSTRUCTOR: &str = "instructor";
pub const ROLE_ADMIN: &str = "admin";

#[derive(Debug, Clone, FromRow)]
/// NOTE on `pathway` / `engagement_mode`, which the curriculum migration's
/// `COMMENT ON COLUMN` marks superseded by `enrolments`.
///
/// That comment says "no new writer should use it". There is an EXISTING
/// writer: `handlers::auth::signup` writes both on every self-signup and
/// creates no enrolment, so a real signup picks a pathway and a mode and then
/// appears on no roster and in no learner count. The divergence starts at the
/// first production signup and widens from there.
///
/// The fix is not the backfill — it is making signup write an enrolment, so
/// the backfill becomes a one-time cleanup rather than a moving target. See
/// tasks/todo.md.
pub struct User {
    pub id: Uuid,
    pub email: String,
    pub name: String,
    pub password_hash: Option<String>,
    pub roles: Vec<String>,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
pub struct UserResponse {
    pub id: Uuid,
    pub email: String,
    pub name: String,
    pub roles: Vec<String>,
}

impl From<User> for UserResponse {
    fn from(user: User) -> Self {
        Self {
            id: user.id,
            email: user.email,
            name: user.name,
            roles: user.roles,
        }
    }
}

/// Signup payload.
///
/// `Option` + `#[serde(default)]` on the profile fields so a caller that omits
/// them still succeeds: without both, Axum's `Json` extractor rejects a payload
/// missing a key with a 422 *before* the handler runs, bypassing the 400 this
/// module returns for bad input.
///
/// `rename_all` puts camelCase on the wire so the generated TypeScript matches
/// TS conventions and callers need no hand-mapping. ts-rs is built with
/// `serde-compat`, so the bindings follow this attribute automatically.
///
/// The profile fields carry raw machine values, not display labels: ISO 3166-1
/// alpha-2 for `country`, an IANA zone for `timezone`, slugs for `pathway` and
/// `engagement_mode`.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SignupRequest {
    pub name: String,
    pub email: String,
    pub password: String,
    #[serde(default)]
    pub pathway: Option<String>,
    #[serde(default)]
    pub engagement_mode: Option<String>,
    #[serde(default)]
    pub country: Option<String>,
    #[serde(default)]
    pub timezone: Option<String>,
    #[serde(default)]
    pub github_handle: Option<String>,
    #[serde(default)]
    pub discord_handle: Option<String>,
}

#[derive(Debug, Deserialize, ts_rs::TS)]
#[ts(export)]
pub struct LoginRequest {
    pub email: String,
    pub password: String,
}

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
pub struct AuthResponse {
    pub token: String,
    pub user: UserResponse,
}

#[derive(Debug, Deserialize, ts_rs::TS)]
#[ts(export)]
pub struct ForgotPasswordRequest {
    pub email: String,
}

#[derive(Debug, Deserialize, ts_rs::TS)]
#[ts(export)]
pub struct VerifyResetCodeRequest {
    pub email: String,
    pub code: String,
}

#[derive(Debug, Deserialize, ts_rs::TS)]
#[ts(export)]
pub struct ResetPasswordRequest {
    pub email: String,
    pub code: String,
    pub password: String,
}

#[derive(Debug, Serialize, ts_rs::TS)]
#[ts(export)]
pub struct MessageResponse {
    pub message: String,
}
