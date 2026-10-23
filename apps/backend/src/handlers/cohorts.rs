use std::collections::HashMap;

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use uuid::Uuid;

use crate::handlers::curriculum::{db_err, fk_or_db_err};
use crate::handlers::learners::{
    parse_id_list, roster_export, roster_page, ExportQuery, LearnerQuery, Roster,
};
use crate::middleware::auth::AdminUser;
use crate::models::cohort::{
    CohortDetailResponse, CohortFacultyResponse, CohortListResponse, CohortResponse,
    CreateCohortRequest, UpdateCohortRequest, COHORT_TITLE_MAX_LENGTH, MAX_COHORT_CAPACITY,
    MAX_FACULTY_PER_COHORT, MIN_COHORT_CAPACITY, RESERVED_COHORT_SLUGS,
};
use crate::models::enrolment::{
    percent, DeleteEnrolmentsRequest, LearnerPageResponse, LearnerResponse, DROPOUT_RISK_STATUSES,
};
use crate::models::user::{PersonOptionResponse, ROLE_FACULTY};
use crate::services::slug::{candidates, slugify};
use crate::AppState;

/// A cohort row before its faculty are attached — `query_as!` cannot nest,
/// so the grid is two queries (cohorts, then their faculty by `= ANY`)
/// grouped here, the curriculum tree's pattern.
struct CohortRow {
    id: Uuid,
    slug: String,
    title: String,
    pathway_slug: String,
    pathway_title: String,
    start_date: chrono::NaiveDate,
    end_date: chrono::NaiveDate,
    status: String,
    capacity: i32,
    enrolled: i32,
    published: bool,
    created_at: chrono::DateTime<chrono::Utc>,
}

/// Every cohort, or the one with `slug`, newest first, with faculty attached.
/// `within` narrows to those ids — the faculty routes pass the caller's
/// cohorts, so the access rule stays in one query (`faculty::my_cohort_ids`).
///
/// `status` is written down HERE and nowhere else: upcoming before the start
/// date, completed after the end date, live in between — both ends inclusive.
/// `current_date` is the database's, so every reader agrees on what "today"
/// is.
pub(crate) async fn cohort_rows(
    state: &AppState,
    slug: Option<&str>,
    within: Option<&[Uuid]>,
) -> Result<Vec<CohortResponse>, StatusCode> {
    let rows = sqlx::query_as!(
        CohortRow,
        r#"SELECT c.id, c.slug, c.title, c.pathway_slug, p.title AS pathway_title,
                  c.start_date, c.end_date,
                  CASE
                      WHEN current_date < c.start_date THEN 'upcoming'
                      WHEN current_date > c.end_date THEN 'completed'
                      ELSE 'live'
                  END AS "status!",
                  c.capacity,
                  (SELECT count(*) FROM enrolments e WHERE e.cohort_id = c.id)::int
                      AS "enrolled!",
                  c.published, c.created_at
             FROM cohorts c
             JOIN pathways p ON p.slug = c.pathway_slug
            WHERE ($1::text IS NULL OR c.slug = $1)
              AND ($2::uuid[] IS NULL OR c.id = ANY($2))
         ORDER BY c.created_at DESC, c.id"#,
        slug,
        within,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    let ids: Vec<Uuid> = rows.iter().map(|row| row.id).collect();
    let mut by_cohort = cohort_faculty_by_cohort(state, &ids).await?;

    Ok(rows
        .into_iter()
        .map(|row| CohortResponse {
            faculty: by_cohort.remove(&row.id).unwrap_or_default(),
            id: row.id,
            slug: row.slug,
            title: row.title,
            pathway_slug: row.pathway_slug,
            pathway_title: row.pathway_title,
            start_date: row.start_date,
            end_date: row.end_date,
            status: row.status,
            capacity: row.capacity,
            enrolled: row.enrolled,
            published: row.published,
            created_at: row.created_at,
        })
        .collect())
}

/// The faculty assigned to each of these cohorts, in the order the cards list
/// them — the cohort cards' and the faculty Student profile's one query.
pub(crate) async fn cohort_faculty_by_cohort(
    state: &AppState,
    ids: &[Uuid],
) -> Result<HashMap<Uuid, Vec<CohortFacultyResponse>>, StatusCode> {
    let faculty = sqlx::query!(
        r#"SELECT f.id, f.cohort_id, f.user_id, u.name,
                  lower(regexp_replace(u.name, '\s', '', 'g')) AS "handle!",
                  f.role, f.status, f.added_on
             FROM cohort_faculty f
             JOIN users u ON u.id = f.user_id
            WHERE f.cohort_id = ANY($1)
         ORDER BY f.added_on, u.name, f.id"#,
        ids,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    let mut by_cohort: HashMap<Uuid, Vec<CohortFacultyResponse>> = HashMap::new();
    for f in faculty {
        by_cohort
            .entry(f.cohort_id)
            .or_default()
            .push(CohortFacultyResponse {
                id: f.id,
                user_id: f.user_id,
                name: f.name,
                handle: f.handle,
                role: f.role,
                status: f.status,
                added_on: f.added_on,
            });
    }
    Ok(by_cohort)
}

/// The cohorts grid, plus the counts every cohort-count reader shows.
pub async fn list_cohorts(
    State(state): State<AppState>,
    _admin: AdminUser,
) -> Result<Json<CohortListResponse>, StatusCode> {
    let cohorts = cohort_rows(&state, None, None).await?;
    Ok(Json(cohort_list(cohorts)))
}

/// The grid's counts, derived from whichever cohorts the caller may see.
pub(crate) fn cohort_list(cohorts: Vec<CohortResponse>) -> CohortListResponse {
    let mut pathways: Vec<&str> = cohorts.iter().map(|c| c.pathway_slug.as_str()).collect();
    pathways.sort_unstable();
    pathways.dedup();
    let live = cohorts.iter().filter(|c| c.status == "live").count();

    CohortListResponse {
        pathways: pathways.len() as i32,
        live: live as i32,
        cohorts,
    }
}

/// One cohort, with the detail page's stat tiles — each counted from its
/// enrolments, with the pathway figures' definitions (`percent`,
/// `DROPOUT_RISK_STATUSES`).
pub async fn get_cohort(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
) -> Result<Json<CohortDetailResponse>, StatusCode> {
    cohort_detail(&state, &slug, None).await.map(Json)
}

/// One cohort and its tiles, 404 when it is missing or outside `within`.
pub(crate) async fn cohort_detail(
    state: &AppState,
    slug: &str,
    within: Option<&[Uuid]>,
) -> Result<CohortDetailResponse, StatusCode> {
    let cohort = cohort_rows(state, Some(slug), within)
        .await?
        .into_iter()
        .next()
        .ok_or(StatusCode::NOT_FOUND)?;

    let stats = sqlx::query!(
        r#"SELECT count(*) AS "total!",
                  count(*) FILTER (WHERE status = 'completed') AS "completed!",
                  count(*) FILTER (WHERE status = ANY($2)) AS "dropout_risk!",
                  count(*) FILTER (WHERE status = 'suspended') AS "suspended!",
                  COALESCE(round(avg(progress)), 0)::int AS "average_progress!"
             FROM enrolments WHERE cohort_id = $1"#,
        cohort.id,
        &DROPOUT_RISK_STATUSES as &[&str],
    )
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;

    Ok(CohortDetailResponse {
        completion_rate: percent(stats.completed, stats.total),
        dropout_risk: stats.dropout_risk as i32,
        suspended: stats.suspended as i32,
        average_progress: stats.average_progress,
        cohort,
    })
}

/// Create a cohort from the dialog.
///
/// The slug is minted from the title (`history` reserved), `published` starts
/// false, and every picked id must hold the `faculty` role — validated against
/// `users` here, where the fixture validated against a hardcoded list of five.
/// Cohort and faculty go in one transaction: a cohort without the faculty the
/// admin picked would be a half-created thing the dialog reported as done.
pub async fn create_cohort(
    State(state): State<AppState>,
    _admin: AdminUser,
    Json(req): Json<CreateCohortRequest>,
) -> Result<Json<CohortResponse>, StatusCode> {
    let title = req.title.trim().to_string();
    let mut faculty_ids = req.faculty_ids.clone();
    faculty_ids.sort_unstable();
    faculty_ids.dedup();

    if title.is_empty()
        || title.chars().count() > COHORT_TITLE_MAX_LENGTH
        || !(MIN_COHORT_CAPACITY..=MAX_COHORT_CAPACITY).contains(&req.capacity)
        || req.end_date < req.start_date
        || faculty_ids.len() > MAX_FACULTY_PER_COHORT
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    let faculty_count = sqlx::query_scalar!(
        r#"SELECT count(*) AS "count!" FROM users WHERE id = ANY($1) AND $2 = ANY(roles)"#,
        &faculty_ids as &[Uuid],
        ROLE_FACULTY,
    )
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;
    if faculty_count as usize != faculty_ids.len() {
        return Err(StatusCode::BAD_REQUEST);
    }

    let mut tx = state.db.begin().await.map_err(db_err)?;
    let base = slugify(&title, "cohort");

    let mut created = None;
    for slug in candidates(&base, &RESERVED_COHORT_SLUGS) {
        // A collision is the expected path, so `ON CONFLICT DO NOTHING` and a
        // `None` is the retry signal — `create_pathway`'s pattern. A missing
        // pathway is the FK's 23503, answered as 404.
        let id = sqlx::query_scalar!(
            r#"INSERT INTO cohorts (slug, title, pathway_slug, start_date, end_date, capacity)
                    VALUES ($1, $2, $3, $4, $5, $6)
               ON CONFLICT (slug) DO NOTHING
                 RETURNING id"#,
            &slug,
            &title,
            &req.pathway_slug,
            req.start_date,
            req.end_date,
            req.capacity,
        )
        .fetch_optional(&mut *tx)
        .await
        .map_err(fk_or_db_err)?;

        if let Some(id) = id {
            created = Some((id, slug));
            break;
        }
    }
    let Some((cohort_id, slug)) = created else {
        tracing::warn!(base = %base, "create cohort rejected: no free slug");
        return Err(StatusCode::CONFLICT);
    };

    sqlx::query!(
        "INSERT INTO cohort_faculty (cohort_id, user_id)
              SELECT $1, unnest($2::uuid[])",
        cohort_id,
        &faculty_ids as &[Uuid],
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;

    tx.commit().await.map_err(db_err)?;
    tracing::info!(slug = %slug, faculty = faculty_ids.len(), "cohort created");

    cohort_rows(&state, Some(&slug), None)
        .await?
        .into_iter()
        .next()
        .map(Json)
        .ok_or_else(|| {
            tracing::error!(slug = %slug, "created cohort missing on re-read");
            StatusCode::INTERNAL_SERVER_ERROR
        })
}

/// The publish switch.
pub async fn update_cohort(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Json(req): Json<UpdateCohortRequest>,
) -> Result<StatusCode, StatusCode> {
    let published = req.published.ok_or(StatusCode::BAD_REQUEST)?;
    let updated = sqlx::query!(
        "UPDATE cohorts SET published = $2, updated_at = NOW() WHERE slug = $1",
        &slug,
        published,
    )
    .execute(&state.db)
    .await
    .map_err(db_err)?;

    if updated.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }
    Ok(StatusCode::NO_CONTENT)
}

/// A page of the cohort's roster: the enrolments pointing at this cohort.
pub async fn list_cohort_learners(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Query(query): Query<LearnerQuery>,
) -> Result<Json<LearnerPageResponse>, StatusCode> {
    let cohort_id = cohort_id(&state, &slug).await?;
    roster_page(&state, Roster::Cohorts(&[cohort_id]), query.page)
        .await
        .map(Json)
}

/// The selected roster rows, unpaged, for the CSV export.
pub async fn export_cohort_learners(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Query(query): Query<ExportQuery>,
) -> Result<Json<Vec<LearnerResponse>>, StatusCode> {
    let ids = parse_id_list(query.ids.as_deref())?;
    let cohort_id = cohort_id(&state, &slug).await?;
    roster_export(&state, Roster::Cohorts(&[cohort_id]), &ids)
        .await
        .map(Json)
}

/// Take learners OUT OF THE COHORT. Their pathway enrolment survives — this
/// clears `cohort_id`, nothing more — which is why the menu says "Remove from
/// cohort" and not "Delete user". A destructive item that did more than it
/// says would be a one-way door.
pub async fn remove_cohort_learners(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Json(req): Json<DeleteEnrolmentsRequest>,
) -> Result<StatusCode, StatusCode> {
    let cohort_id = cohort_id(&state, &slug).await?;
    sqlx::query!(
        // `group_id` goes with it: a group is only meaningful inside the
        // cohort, and the composite FK cannot clear it on its own.
        "UPDATE enrolments SET cohort_id = NULL, group_id = NULL, updated_at = NOW()
          WHERE cohort_id = $1 AND id = ANY($2)",
        cohort_id,
        &req.ids as &[Uuid],
    )
    .execute(&state.db)
    .await
    .map_err(db_err)?;
    Ok(StatusCode::NO_CONTENT)
}

/// Unassign a faculty member. The person's account is untouched.
pub async fn remove_cohort_faculty(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, assignment_id)): Path<(String, Uuid)>,
) -> Result<StatusCode, StatusCode> {
    let deleted = sqlx::query!(
        "DELETE FROM cohort_faculty
          WHERE id = $2 AND cohort_id = (SELECT id FROM cohorts WHERE slug = $1)",
        &slug,
        assignment_id,
    )
    .execute(&state.db)
    .await
    .map_err(db_err)?;

    if deleted.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }
    Ok(StatusCode::NO_CONTENT)
}

/// Every faculty member, for the Create Cohort faculty picker. Unpaged: it is a
/// picker over the faculty list, not a directory.
pub async fn list_faculty(
    State(state): State<AppState>,
    _admin: AdminUser,
) -> Result<Json<Vec<PersonOptionResponse>>, StatusCode> {
    let faculty = sqlx::query_as!(
        PersonOptionResponse,
        "SELECT id, name, email FROM users WHERE $1 = ANY(roles) ORDER BY name, id",
        ROLE_FACULTY,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(Json(faculty))
}

/// A cohort's id by slug, or 404.
pub(crate) async fn cohort_id(state: &AppState, slug: &str) -> Result<Uuid, StatusCode> {
    sqlx::query_scalar!("SELECT id FROM cohorts WHERE slug = $1", slug)
        .fetch_optional(&state.db)
        .await
        .map_err(db_err)?
        .ok_or(StatusCode::NOT_FOUND)
}
