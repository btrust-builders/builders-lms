use axum::{
    extract::{Query, State},
    http::StatusCode,
    Json,
};
use serde::Deserialize;
use validator::ValidateEmail;

use crate::handlers::auth::issue_reset_code;
use crate::handlers::curriculum::db_err;
use crate::handlers::pagination::page_window;
use crate::middleware::auth::AdminUser;
use crate::models::user::{
    DirectorySummaryResponse, DirectoryUserResponse, InviteUsersRequest, InviteUsersResponse,
    UserDirectoryResponse, INVITE_MESSAGE_MAX_LENGTH, MAX_INVITES, ROLE_STUDENT, USERS_PAGE_SIZE,
    USER_ROLES,
};
use crate::services::email::send_invite_email;
use crate::AppState;

/// How long an invite's activation code lives. A reset code gets 30 minutes
/// because the person asked for it a moment ago; an invite arrives unasked,
/// from a colleague, and may sit in an inbox over a weekend.
const INVITE_TTL_DAYS: i64 = 7;

/// `?page=&q=&role=`, all optional.
#[derive(Debug, Deserialize)]
pub struct DirectoryQuery {
    #[serde(default)]
    pub page: Option<i64>,
    #[serde(default)]
    pub q: Option<String>,
    #[serde(default)]
    pub role: Option<String>,
}

/// `q` as an ILIKE pattern that matches what was typed, literally.
///
/// `%`, `_` and `\` are LIKE metacharacters; unescaped, a search for "50%"
/// would match everything containing "50", and a lone "_" would match every
/// row. Backslash is Postgres' default LIKE escape, so it needs no ESCAPE
/// clause. Blank is `None` — no filter, not "match the empty string".
fn search_pattern(q: Option<&str>) -> Option<String> {
    let q = q?.trim();
    if q.is_empty() {
        return None;
    }
    let escaped = q
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_");
    Some(format!("%{escaped}%"))
}

/// The admin user directory: one page, filtered, plus the stat cards.
///
/// Paged like `list_learners`, through the shared `page_window`. Newest first,
/// so a fresh invite lands at the top.
///
/// The page is chosen FIRST and joined second: the inner query sorts, filters
/// and limits `users`, and only those ten rows get the `LEFT JOIN LATERAL`
/// over enrolments. Joined first, the planner ran the lateral for every
/// matching user and threw all but ten away (measured: 34 lateral loops for a
/// 10-row page). The lateral is a single pass — the latest pathway is the
/// first element of an ordered `array_agg`, not a second correlated lookup.
pub async fn list_users(
    State(state): State<AppState>,
    _admin: AdminUser,
    Query(query): Query<DirectoryQuery>,
) -> Result<Json<UserDirectoryResponse>, StatusCode> {
    let role = match query.role.as_deref().map(str::trim) {
        None | Some("") => None,
        Some(role) if USER_ROLES.contains(&role) => Some(role.to_string()),
        Some(_) => return Err(StatusCode::BAD_REQUEST),
    };
    let pattern = search_pattern(query.q.as_deref());

    // The count and the summary are independent, so they run together. The
    // page has to wait for the count — the clamp needs the total before it
    // can choose an OFFSET — which is also why `count(*) OVER ()` on the page
    // query cannot replace this one.
    let count = sqlx::query_scalar!(
        r#"SELECT count(*) AS "count!"
             FROM users u
            WHERE ($1::text IS NULL OR u.name ILIKE $1 OR u.email ILIKE $1)
              AND ($2::text IS NULL OR $2 = ANY(u.roles))"#,
        pattern.as_deref(),
        role.as_deref(),
    )
    .fetch_one(&state.db);

    // Unfiltered on purpose: the cards describe the academy, not the search.
    // One scan per table, with FILTERs, rather than a subselect per card.
    let summary = sqlx::query_as!(
        DirectorySummaryResponse,
        r#"SELECT s.learners AS "learners!", s.activated_learners AS "activated_learners!",
                  e.pathways AS "pathways!", e.self_paced_enrolments AS "self_paced_enrolments!",
                  f.assigned_faculty AS "assigned_faculty!"
             FROM (SELECT count(*) FILTER (WHERE $1 = ANY(roles))::int AS learners,
                          count(*) FILTER (WHERE $1 = ANY(roles)
                                             AND password_hash IS NOT NULL)::int
                              AS activated_learners
                     FROM users) s,
                  (SELECT count(DISTINCT pathway_slug)::int AS pathways,
                          count(*) FILTER (WHERE mode = 'self-paced')::int
                              AS self_paced_enrolments
                     FROM enrolments) e,
                  (SELECT count(DISTINCT user_id)::int AS assigned_faculty
                     FROM pathway_faculty) f"#,
        ROLE_STUDENT,
    )
    .fetch_one(&state.db);

    let (total, summary) = tokio::try_join!(count, summary).map_err(db_err)?;
    let (page, total_pages) = page_window(total, query.page, USERS_PAGE_SIZE);

    // `status` precedence lives in this CASE and nowhere else: at risk beats
    // inactive beats active. At risk wins because it is the flag the red pill
    // exists for; an unactivated account can still hold an at-risk enrolment,
    // and hiding that behind "Inactive" would hide the one thing to act on.
    let users = sqlx::query_as!(
        DirectoryUserResponse,
        r#"SELECT u.id, u.email, u.name, u.roles, u.country,
                  CASE
                      WHEN coalesce(e.at_risk, FALSE) THEN 'at-risk'
                      WHEN u.has_no_password THEN 'inactive'
                      ELSE 'active'
                  END AS "status!",
                  e.titles[1] AS pathway_title,
                  coalesce(e.enrolment_count, 0)::int AS "enrolment_count!",
                  coalesce(e.modes, '{}') AS "modes!"
             FROM (SELECT id, email, name, roles, country, created_at,
                          password_hash IS NULL AS has_no_password
                     FROM users
                    WHERE ($1::text IS NULL OR name ILIKE $1 OR email ILIKE $1)
                      AND ($2::text IS NULL OR $2 = ANY(roles))
                 ORDER BY created_at DESC, id
                    LIMIT $3 OFFSET $4) u
             LEFT JOIN LATERAL (
                 SELECT count(*) AS enrolment_count,
                        array_agg(DISTINCT en.mode::text) AS modes,
                        bool_or(en.status = 'at-risk') AS at_risk,
                        array_agg(p.title ORDER BY en.enrolled_on DESC, en.id) AS titles
                   FROM enrolments en
                   JOIN pathways p ON p.slug = en.pathway_slug
                  WHERE en.user_id = u.id
             ) e ON TRUE
         ORDER BY u.created_at DESC, u.id"#,
        pattern.as_deref(),
        role.as_deref(),
        USERS_PAGE_SIZE,
        (page - 1) * USERS_PAGE_SIZE,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    Ok(Json(UserDirectoryResponse {
        users,
        total: total as i32,
        page: page as i32,
        total_pages: total_pages as i32,
        summary,
    }))
}

/// Invite people by email.
///
/// Each new address becomes a passwordless user holding `role`, and gets an
/// activation email. There is no invite table: an invite IS a reset code with
/// a longer TTL, landing on `/set-password`, which signs the invitee in once
/// they choose a password — the flow that page was already built for.
///
/// An address that already has an account is SKIPPED, not re-invited, and
/// reported back as such. Re-issuing would overwrite a reset code its owner
/// might be halfway through using, and promote or demote them silently.
///
/// Emails go out from `tokio::spawn`, as `forgot_password`'s do, so a slow
/// Mailgun never holds the admin's request.
pub async fn invite_users(
    State(state): State<AppState>,
    _admin: AdminUser,
    Json(req): Json<InviteUsersRequest>,
) -> Result<Json<InviteUsersResponse>, StatusCode> {
    // Normalised the way every auth entry point normalises, then de-duplicated
    // so "a@x.io, A@x.io" is one invite, not a conflict with itself.
    let mut emails: Vec<String> = req
        .emails
        .iter()
        .map(|e| e.trim().to_lowercase())
        .filter(|e| !e.is_empty())
        .collect();
    emails.sort();
    emails.dedup();

    let message = req
        .message
        .as_deref()
        .map(str::trim)
        .filter(|m| !m.is_empty());

    if emails.is_empty()
        || emails.len() > MAX_INVITES
        || emails.iter().any(|e| !e.validate_email())
        || !USER_ROLES.contains(&req.role.as_str())
        || message.is_some_and(|m| m.chars().count() > INVITE_MESSAGE_MAX_LENGTH)
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    let roles = vec![req.role.clone()];

    // `users.name` is NOT NULL and the dialog collects no name, so the
    // address's local part stands in until the invitee changes it.
    let invited = sqlx::query_scalar!(
        r#"INSERT INTO users (email, name, roles)
                SELECT email, split_part(email, '@', 1), $2
                  FROM unnest($1::text[]) AS i(email)
           ON CONFLICT (email) DO NOTHING
             RETURNING email"#,
        &emails,
        &roles as &[String],
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    // At most `MAX_INVITES` each side, so a linear `contains` is the clear
    // version, not a slow one.
    let skipped: Vec<String> = emails
        .iter()
        .filter(|e| !invited.contains(e))
        .cloned()
        .collect();

    let ttl = chrono::Duration::days(INVITE_TTL_DAYS);
    for email in &invited {
        // An account without a code can still activate through Forgot
        // Password, so a failure here is logged and the rest go out.
        let code = match issue_reset_code(&state.db, email, ttl).await {
            Ok(Some(code)) => code,
            Ok(None) | Err(_) => {
                tracing::error!(email = %email, "invite: could not issue an activation code");
                continue;
            }
        };

        let state = state.clone();
        let email = email.clone();
        let message = message.map(str::to_string);
        tokio::spawn(async move {
            if let Err(e) =
                send_invite_email(&state, &email, &code, INVITE_TTL_DAYS, message.as_deref()).await
            {
                tracing::error!(error = %e, email = %email, "failed to send invite email");
            }
        });
    }

    tracing::info!(
        invited = invited.len(),
        skipped = skipped.len(),
        role = %req.role,
        "users invited"
    );
    Ok(Json(InviteUsersResponse { invited, skipped }))
}
