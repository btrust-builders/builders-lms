use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use serde::Deserialize;

use crate::handlers::curriculum::{db_err, fk_or_db_err};
use crate::middleware::auth::AdminUser;
use crate::models::overview::{
    CreateExternalLinkRequest, ExternalLinkResponse, FacultyResponse, GroupResponse,
    OverviewResponse, SessionResponse, EXTERNAL_LINK_KINDS,
};
use crate::models::pathway::ENGAGEMENT_MODES;
use crate::AppState;

/// `?mode=`. Optional on the read, where an absent or unoffered mode falls back
/// to the pathway's first; required on the write, where guessing would put a
/// link on a tab the admin was not looking at.
#[derive(Debug, Deserialize)]
pub struct OverviewQuery {
    #[serde(default)]
    pub mode: Option<String>,
}

impl OverviewQuery {
    /// The mode, if it is one of the vocabulary's. `None` for absent; a 400 for
    /// a value that is not a mode at all — that is a caller bug, not a choice.
    pub(crate) fn mode(&self) -> Result<Option<&str>, StatusCode> {
        match self.mode.as_deref() {
            None => Ok(None),
            Some(mode) if ENGAGEMENT_MODES.contains(&mode) => Ok(Some(mode)),
            Some(_) => Err(StatusCode::BAD_REQUEST),
        }
    }
}

/// The whole Overview tab, for one pathway in one mode.
///
/// Five queries issued one after another rather than one join: they return
/// five unrelated shapes, and `query_as!` cannot nest. They are not
/// concurrent, because a single pooled connection is the point — five
/// `tokio::spawn`s would take five connections out of a pool sized for the
/// whole process to save a few milliseconds on one tab.
///
/// `objectives` and `eligibility` come off the `pathways` row, which is also
/// the existence check — a missing row is the 404 and nothing else runs — and
/// carries `modes`, so the mode is resolved HERE against what the pathway
/// offers. The page used to guess, fetch, and re-fetch when it guessed wrong.
pub async fn get_overview(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Query(query): Query<OverviewQuery>,
) -> Result<Json<OverviewResponse>, StatusCode> {
    let mut overview = pathway_overview(&state, &slug, query.mode()?).await?;
    overview.groups = breakout_groups(&state, &slug, &overview.mode).await?;
    overview.faculty = assigned_faculty(&state, &slug, &overview.mode).await?;
    Ok(Json(overview))
}

/// The Overview's pathway-level part — objectives, eligibility, the mode's
/// links and sessions — for the admin route above and the faculty one.
/// `groups` and `faculty` are left empty: only the admin Overview draws them
/// (the faculty page's teaching team is the caller's cohorts', from its detail
/// response), so the admin route adds them and the faculty one skips both reads.
pub(crate) async fn pathway_overview(
    state: &AppState,
    slug: &str,
    requested: Option<&str>,
) -> Result<OverviewResponse, StatusCode> {
    let lists = sqlx::query!(
        "SELECT objectives, eligibility, modes FROM pathways WHERE slug = $1",
        slug
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // `pathways_modes_valid` forbids an empty array, so `first()` is total in
    // practice; the 500 is for a row that somehow escaped its CHECK.
    let mode = match requested {
        Some(mode) if lists.modes.iter().any(|m| m == mode) => mode.to_string(),
        _ => lists.modes.first().cloned().ok_or_else(|| {
            tracing::error!(slug = %slug, "pathway has no modes");
            StatusCode::INTERNAL_SERVER_ERROR
        })?,
    };

    let external_links = sqlx::query_as!(
        ExternalLinkResponse,
        r#"SELECT id, kind, title, handle, url
             FROM pathway_external_links
            WHERE pathway_slug = $1 AND mode = $2
         ORDER BY position, created_at, id"#,
        slug,
        &mode
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    let sessions = sqlx::query_as!(
        SessionResponse,
        r#"SELECT id, title, publish_by, starts_on, starts_at, ends_at,
                  timezone_label, days_after_start
             FROM pathway_sessions
            WHERE pathway_slug = $1 AND mode = $2
         ORDER BY position, created_at, id"#,
        slug,
        &mode
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    Ok(OverviewResponse {
        mode,
        objectives: lists.objectives,
        eligibility: lists.eligibility,
        external_links,
        sessions,
        groups: Vec::new(),
        faculty: Vec::new(),
    })
}

/// Breakout groups are the homegroups of this pathway's cohorts — groups
/// belong to a cohort, cohorts are live-cohort intakes, so the self-paced
/// tab has none. The member count is a LEFT JOIN on `enrolments.group_id`,
/// left so a group nobody has joined still renders with 0.
async fn breakout_groups(
    state: &AppState,
    slug: &str,
    mode: &str,
) -> Result<Vec<GroupResponse>, StatusCode> {
    sqlx::query_as!(
        GroupResponse,
        r#"SELECT g.id, g.name, g.meets_on, g.starts_at, g.ends_at,
                  g.timezone_label,
                  count(e.id)::int AS "learners!"
             FROM cohort_groups g
             JOIN cohorts c ON c.id = g.cohort_id
             LEFT JOIN enrolments e ON e.group_id = g.id
            WHERE c.pathway_slug = $1 AND $2 = 'live-cohort'
         GROUP BY g.id, g.name, g.meets_on, g.starts_at, g.ends_at,
                  g.timezone_label, g.created_at, c.start_date
         ORDER BY c.start_date, g.name, g.id"#,
        slug,
        mode
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// The pathway's assigned faculty in one mode (`pathway_faculty`).
///
/// `handle` is derived here rather than stored: there is no handle column
/// on `users`. Matches the frontend's `handleOf` — lowercase, ALL
/// whitespace removed (`\s`, not just ' ', or a tab or NBSP survives).
async fn assigned_faculty(
    state: &AppState,
    slug: &str,
    mode: &str,
) -> Result<Vec<FacultyResponse>, StatusCode> {
    sqlx::query_as!(
        FacultyResponse,
        r#"SELECT f.id,
                  u.name AS "name!",
                  lower(regexp_replace(u.name, '\s', '', 'g')) AS "handle!",
                  f.role, f.status, f.added_on
             FROM pathway_faculty f
             JOIN users u ON u.id = f.user_id
            WHERE f.pathway_slug = $1 AND f.mode = $2
         ORDER BY f.added_on DESC, f.created_at, f.id"#,
        slug,
        mode
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// Add an external link from the card's "Add" menu.
///
/// The title follows from the kind, as the frontend's `EXTERNAL_LINK_KINDS`
/// did; the handle starts as the "Not set" sentinel the design draws and the
/// url starts NULL, which is what keeps the action button honestly disabled.
///
/// `position` is read from the table rather than sent, for the reason
/// `duplicate_week` does the same: a client-sent ordinal is a lost update when
/// two admins add a link at once.
///
/// No existence pre-check: the foreign key already refuses a missing pathway,
/// so its violation (23503) is mapped to the 404 instead of asking first.
pub async fn create_external_link(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Query(query): Query<OverviewQuery>,
    Json(req): Json<CreateExternalLinkRequest>,
) -> Result<Json<ExternalLinkResponse>, StatusCode> {
    let mode = query.mode()?.ok_or(StatusCode::BAD_REQUEST)?;
    let (_, title) = EXTERNAL_LINK_KINDS
        .iter()
        .find(|(kind, _)| *kind == req.kind)
        .ok_or(StatusCode::BAD_REQUEST)?;

    let link = sqlx::query_as!(
        ExternalLinkResponse,
        // Every placeholder is cast: $1 and $2 appear both as inserted
        // values and in the WHERE, and Postgres cannot deduce one type for
        // two uses ("inconsistent types deduced for parameter $1").
        r#"INSERT INTO pathway_external_links
                       (pathway_slug, mode, position, kind, title, handle)
                SELECT $1::varchar, $2::varchar,
                       coalesce(max(position) + 1, 0),
                       $3::varchar, $4::varchar, 'Not set'
                  FROM pathway_external_links
                 WHERE pathway_slug = $1::varchar AND mode = $2::varchar
             RETURNING id, kind, title, handle, url"#,
        &slug,
        mode,
        &req.kind,
        title
    )
    .fetch_one(&state.db)
    .await
    .map_err(fk_or_db_err)?;

    tracing::info!(slug = %slug, mode = %mode, kind = %link.kind, "external link added");
    Ok(Json(link))
}
