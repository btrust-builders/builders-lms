use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use serde::Deserialize;
use uuid::Uuid;

use crate::handlers::curriculum::db_err;
use crate::handlers::pagination::page_window;
use crate::middleware::auth::AdminUser;
use crate::models::enrolment::{
    DeleteEnrolmentsRequest, LearnerPageResponse, LearnerResponse, UpdateEnrolmentRequest,
    LEARNERS_PAGE_SIZE, LEARNER_STATUSES,
};
use crate::AppState;

/// `?page=`, optional — on every paged roster route.
///
/// `deny_unknown_fields` so a misrouted call fails loudly. The CSV export once
/// sent `?ids=` here instead of to `/learners/export`; this route ignored the
/// field and answered with page 1, so "export these 3" downloaded the first 10
/// with a 200. A 400 would have caught it the first time it ran.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct LearnerQuery {
    #[serde(default)]
    pub page: Option<i64>,
}

/// `?ids=` — a comma-separated selection, for the CSV export.
#[derive(Debug, Deserialize)]
pub struct ExportQuery {
    #[serde(default)]
    pub ids: Option<String>,
}

/// Which enrolments a roster lists.
///
/// Every roster — the pathway's, a cohort's, a group's, one engagement mode's
/// across every pathway — is the same columns over a different filter, so they
/// share the queries below rather than each carrying a copy of the SELECT. Six
/// copies had already drifted apart (an INNER JOIN in one, a correlated
/// subquery in another).
#[derive(Clone, Copy)]
pub(crate) enum Roster<'a> {
    Pathway(&'a str),
    Group(Uuid),
    /// Every enrolment in one mode, on any pathway — the Analytics tabs.
    Mode(&'a str),
    /// Every enrolment in any of these cohorts — one cohort's roster, or a
    /// faculty member's My Students across the cohorts they teach.
    Cohorts(&'a [Uuid]),
    /// The enrolments in these cohorts that are in no homegroup — the faculty
    /// Homegroups page's Unassigned learners.
    Ungrouped(&'a [Uuid]),
}

/// A roster as the queries' optional filters: each variant sets the ones it
/// needs, and an unset filter matches everything.
#[derive(Default)]
struct RosterFilters<'a> {
    pathway: Option<&'a str>,
    group: Option<Uuid>,
    mode: Option<&'a str>,
    cohorts: Option<&'a [Uuid]>,
    ungrouped: bool,
}

impl<'a> Roster<'a> {
    fn filters(self) -> RosterFilters<'a> {
        match self {
            Roster::Pathway(slug) => RosterFilters {
                pathway: Some(slug),
                ..Default::default()
            },
            Roster::Group(id) => RosterFilters {
                group: Some(id),
                ..Default::default()
            },
            Roster::Mode(mode) => RosterFilters {
                mode: Some(mode),
                ..Default::default()
            },
            Roster::Cohorts(ids) => RosterFilters {
                cohorts: Some(ids),
                ..Default::default()
            },
            Roster::Ungrouped(ids) => RosterFilters {
                cohorts: Some(ids),
                ungrouped: true,
                ..Default::default()
            },
        }
    }
}

/// One page of a roster.
///
/// The server clamps `page` and echoes the effective value, because the
/// frontend cannot: clamping needs the total and the total needs the fetch.
/// `?page=999` renders page 1 rather than an empty table.
pub(crate) async fn roster_page(
    state: &AppState,
    roster: Roster<'_>,
    page: Option<i64>,
) -> Result<LearnerPageResponse, StatusCode> {
    let f = roster.filters();
    let total = sqlx::query_scalar!(
        r#"SELECT count(*) AS "count!"
             FROM enrolments
            WHERE ($1::text IS NULL OR pathway_slug = $1)
              AND ($2::uuid[] IS NULL OR cohort_id = ANY($2))
              AND ($3::uuid IS NULL OR group_id = $3)
              AND ($4::text IS NULL OR mode = $4)
              AND (NOT $5 OR group_id IS NULL)"#,
        f.pathway,
        f.cohorts,
        f.group,
        f.mode,
        f.ungrouped,
    )
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;

    let (page, total_pages) = page_window(total, page, LEARNERS_PAGE_SIZE);
    let rows = roster_rows(
        state,
        roster,
        None,
        Some(LEARNERS_PAGE_SIZE),
        (page - 1) * LEARNERS_PAGE_SIZE,
    )
    .await?;

    Ok(LearnerPageResponse {
        rows,
        total: total as i32,
        total_pages: total_pages as i32,
        page: page as i32,
    })
}

/// The selected rows of a roster — unpaged, on purpose — for a CSV export.
///
/// Its own route rather than an `?ids=` mode on the paged one. Folding it in
/// meant the export still carried `LIMIT 10`, so selecting fifteen learners
/// and exporting produced a ten-row file with nothing to say it had been
/// truncated. An id outside the roster is silently not returned.
pub(crate) async fn roster_export(
    state: &AppState,
    roster: Roster<'_>,
    ids: &[Uuid],
) -> Result<Vec<LearnerResponse>, StatusCode> {
    if ids.is_empty() {
        return Ok(Vec::new());
    }
    roster_rows(state, roster, Some(ids), None, 0).await
}

/// The one roster SELECT. `LIMIT NULL` is no limit, which is what the export
/// passes. Shared with the faculty Student profile, whose learner row and
/// homegroup table are roster rows too.
pub(crate) async fn roster_rows(
    state: &AppState,
    roster: Roster<'_>,
    ids: Option<&[Uuid]>,
    limit: Option<i64>,
    offset: i64,
) -> Result<Vec<LearnerResponse>, StatusCode> {
    let f = roster.filters();
    sqlx::query_as!(
        LearnerResponse,
        r#"SELECT e.id, e.user_id, u.name, u.email,
                  COALESCE(u.country, '')        AS "country_code!",
                  COALESCE(u.github_handle, '')  AS "github_handle!",
                  COALESCE(u.discord_handle, '') AS "discord_handle!",
                  e.enrolled_on, e.progress,
                  COALESCE(g.name, '') AS "homegroup!", e.status, e.mode
             FROM enrolments e
             JOIN users u ON u.id = e.user_id
             LEFT JOIN cohort_groups g ON g.id = e.group_id
            WHERE ($1::text IS NULL OR e.pathway_slug = $1)
              AND ($2::uuid[] IS NULL OR e.cohort_id = ANY($2))
              AND ($3::uuid IS NULL OR e.group_id = $3)
              AND ($4::text IS NULL OR e.mode = $4)
              AND ($5::uuid[] IS NULL OR e.id = ANY($5))
              AND (NOT $8 OR e.group_id IS NULL)
         ORDER BY e.enrolled_on DESC, e.id
            LIMIT $6 OFFSET $7"#,
        f.pathway,
        f.cohorts,
        f.group,
        f.mode,
        ids,
        limit,
        offset,
        f.ungrouped,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// A page of a pathway's roster.
pub async fn list_learners(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Query(query): Query<LearnerQuery>,
) -> Result<Json<LearnerPageResponse>, StatusCode> {
    roster_page(&state, Roster::Pathway(&slug), query.page)
        .await
        .map(Json)
}

/// The selected rows of a pathway's roster, for the CSV export.
pub async fn export_learners(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Query(query): Query<ExportQuery>,
) -> Result<Json<Vec<LearnerResponse>>, StatusCode> {
    let ids = parse_id_list(query.ids.as_deref())?;
    roster_export(&state, Roster::Pathway(&slug), &ids)
        .await
        .map(Json)
}

/// `?ids=a,b,c` to UUIDs: empty for absent or blank, 400 for any malformed
/// one. Shared by every CSV export route, so a stray space or a bad id is
/// treated the same on all of them.
pub(crate) fn parse_id_list(raw: Option<&str>) -> Result<Vec<Uuid>, StatusCode> {
    match raw.map(str::trim) {
        None | Some("") => Ok(Vec::new()),
        Some(raw) => raw
            .split(',')
            .map(|id| Uuid::parse_str(id.trim()))
            .collect::<Result<_, _>>()
            .map_err(|_| StatusCode::BAD_REQUEST),
    }
}

/// An optional query filter over a closed vocabulary: absent or blank is no
/// filter, a member is that member, anything else a 400 — so a typo is
/// refused rather than read as "match nothing".
pub(crate) fn optional_vocab(
    raw: Option<&str>,
    allowed: &[&'static str],
) -> Result<Option<&'static str>, StatusCode> {
    match raw.map(str::trim) {
        None | Some("") => Ok(None),
        Some(raw) => allowed
            .iter()
            .find(|&&value| value == raw)
            .copied()
            .map(Some)
            .ok_or(StatusCode::BAD_REQUEST),
    }
}

pub async fn update_enrolment(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, enrolment_id)): Path<(String, Uuid)>,
    Json(req): Json<UpdateEnrolmentRequest>,
) -> Result<Json<LearnerResponse>, StatusCode> {
    if !LEARNER_STATUSES.contains(&req.status.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }

    let row = sqlx::query!(
        // `completed_at` moves WITH `status`, in one statement, because
        // `enrolments_completed_at_valid` makes the half-state illegal — and
        // because that is the whole reason the column exists rather than
        // deriving the figure from `updated_at`.
        //
        // Re-completing keeps the ORIGINAL instant via COALESCE: setting a
        // completed learner to completed again is a no-op, not a new
        // graduation, and overwriting would quietly move them into this
        // quarter's count.
        r#"UPDATE enrolments e
              SET status = $3,
                  completed_at = CASE
                      WHEN $3 = 'completed' THEN COALESCE(e.completed_at, NOW())
                      ELSE NULL
                  END,
                  updated_at = NOW()
             FROM users u
            WHERE e.id = $2 AND e.pathway_slug = $1 AND u.id = e.user_id
        RETURNING e.id, e.user_id, e.progress,
                  COALESCE((SELECT name FROM cohort_groups WHERE id = e.group_id), '')
                      AS "homegroup!",
                  e.status, e.mode,
                  e.enrolled_on, u.name, u.email,
                  COALESCE(u.country, '')        AS "country_code!",
                  COALESCE(u.github_handle, '')  AS "github_handle!",
                  COALESCE(u.discord_handle, '') AS "discord_handle!""#,
        &slug,
        enrolment_id,
        &req.status
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(LearnerResponse {
        id: row.id,
        user_id: row.user_id,
        name: row.name,
        email: row.email,
        country_code: row.country_code,
        github_handle: row.github_handle,
        discord_handle: row.discord_handle,
        enrolled_on: row.enrolled_on,
        progress: row.progress,
        homegroup: row.homegroup,
        status: row.status,
        mode: row.mode,
    }))
}

/// Remove a learner FROM THIS PATHWAY.
///
/// Deletes the enrolment, never the account — the `users` row survives, along
/// with every other pathway that person is on. The menu item said "Delete
/// user", which against a real table would have meant something very
/// different; it now reads "Remove from pathway".
pub async fn delete_enrolment(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, enrolment_id)): Path<(String, Uuid)>,
) -> Result<StatusCode, StatusCode> {
    let deleted = sqlx::query!(
        "DELETE FROM enrolments WHERE id = $1 AND pathway_slug = $2",
        enrolment_id,
        &slug
    )
    .execute(&state.db)
    .await
    .map_err(db_err)?;

    if deleted.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// Bulk remove. The slug is in the WHERE, so an id belonging to another
/// pathway is a no-op rather than a cross-pathway delete.
pub async fn delete_enrolments(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Json(req): Json<DeleteEnrolmentsRequest>,
) -> Result<StatusCode, StatusCode> {
    if req.ids.is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }

    sqlx::query!(
        "DELETE FROM enrolments WHERE pathway_slug = $1 AND id = ANY($2)",
        &slug,
        &req.ids as &[Uuid]
    )
    .execute(&state.db)
    .await
    .map_err(db_err)?;

    Ok(StatusCode::NO_CONTENT)
}
