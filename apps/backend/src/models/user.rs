use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;
use uuid::Uuid;

pub const ROLE_STUDENT: &str = "student";
pub const ROLE_INSTRUCTOR: &str = "instructor";
pub const ROLE_ADMIN: &str = "admin";
/// Storable since `20261001143428_add_mentor_moderator_roles`, and granting
/// nothing yet: no gate or screen checks either. The Invite dialog offered
/// them long before the CHECK would take them.
pub const ROLE_MENTOR: &str = "mentor";
pub const ROLE_MODERATOR: &str = "moderator";

/// The whole role vocabulary, built FROM the constants rather than restated
/// (lesson 56), so the invite validator and `users_roles_valid` cannot
/// disagree about a spelling.
pub const USER_ROLES: [&str; 5] = [
    ROLE_STUDENT,
    ROLE_INSTRUCTOR,
    ROLE_ADMIN,
    ROLE_MENTOR,
    ROLE_MODERATOR,
];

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

/* ------------------------------------------------------------------------- *
 * The admin user directory — `GET /users`, `POST /users/invites`.
 *
 * Named `Directory…`, never `AdminUser…`: that is the extractor in
 * `middleware::auth`, and two different things called AdminUser in one crate
 * is a grep that lies.
 * ------------------------------------------------------------------------- */

/// Rows per directory page. Matches `LEARNERS_PAGE_SIZE`; the table is the same
/// height.
pub const USERS_PAGE_SIZE: i64 = 10;

/// Recipients per invite. Each one costs an Argon2 hash, so this bounds the
/// request's wall time as much as its size.
pub const MAX_INVITES: usize = 50;

/// The admin's note in the invite email. Plain text, escaped on the way out.
pub const INVITE_MESSAGE_MAX_LENGTH: usize = 1000;

/// One row of the directory.
///
/// Three of the table's columns are not stored anywhere:
///
/// - `status` is derived in SQL — see the CASE in `handlers::users::list_users`,
///   which is the one place its precedence is written down.
/// - The role pill ("Learner - Self-paced") is a role plus an enrolment mode,
///   so `roles` and the distinct enrolment `modes` travel and the frontend
///   composes the label.
/// - The pathway cell shows the most recent enrolment's title plus a count, so
///   a person on two pathways is not shown as being on one.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct DirectoryUserResponse {
    pub id: Uuid,
    pub email: String,
    pub name: String,
    pub roles: Vec<String>,
    /// ISO 3166-1 alpha-2, or null for someone who never filled it in.
    pub country: Option<String>,
    pub status: String,
    pub pathway_title: Option<String>,
    pub enrolment_count: i32,
    pub modes: Vec<String>,
}

/// The four stat cards over the directory. Computed over EVERY user, not the
/// filtered page — a search for "gloria" does not make the academy smaller.
///
/// Live Cohorts is absent on purpose: it is a cohort figure, and the page
/// reads it from `GET /cohorts` with the rest of the cohort counts.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct DirectorySummaryResponse {
    /// Everyone holding the student role.
    pub learners: i32,
    /// Students who have ACTIVATED their account — set a password. Named
    /// apart from the row's `active` status on purpose: an activated learner
    /// holding an at-risk enrolment shows "At risk" in the table and still
    /// counts here. The card's label is the design's "Active Learners".
    pub activated_learners: i32,
    /// Distinct pathways with at least one enrolment.
    pub pathways: i32,
    /// Self-paced enrolments: the learners on the open-enrolment track.
    pub self_paced_enrolments: i32,
    /// Distinct people assigned as faculty to any pathway.
    pub assigned_faculty: i32,
}

/// A page of the directory. `page` is the server's clamped value, echoed, for
/// the same reason `LearnerPageResponse` does it.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct UserDirectoryResponse {
    pub users: Vec<DirectoryUserResponse>,
    pub total: i32,
    pub page: i32,
    pub total_pages: i32,
    pub summary: DirectorySummaryResponse,
}

/// What the Invite Users dialog sends. `role` is a stored role value
/// (`student`, `mentor`, …), not the dialog's display label.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InviteUsersRequest {
    pub emails: Vec<String>,
    pub role: String,
    #[serde(default)]
    pub message: Option<String>,
}

/// Which addresses got a new account and an email, and which already had an
/// account and were left alone. An existing user is never re-invited: that
/// would overwrite a reset code they may be in the middle of using.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct InviteUsersResponse {
    pub invited: Vec<String>,
    pub skipped: Vec<String>,
}

/// A person a picker can offer: the Create Cohort faculty picker and the
/// Create Group learner picker. `id` is whatever the picker submits — a
/// `users` id for faculty, an ENROLMENT id for learners (a group's membership
/// points at the enrolment, not the account).
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PersonOptionResponse {
    pub id: Uuid,
    pub name: String,
    pub email: String,
}
