use axum::{
    extract::{Query, State},
    http::StatusCode,
    Json,
};
use serde::Deserialize;
use uuid::Uuid;

use crate::handlers::curriculum::db_err;
use crate::handlers::learners::{roster_page, Roster};
use crate::middleware::auth::AdminUser;
use crate::models::analytics::{
    AnalyticsOverviewResponse, AtRiskLearnerResponse, EnrolmentMonthResponse,
    ModeAnalyticsResponse, ModeAnalyticsStatsResponse, PathwayProgressResponse,
    ProgressBucketsResponse, AT_RISK_LIST, ENROLMENT_MONTHS, PROGRESS_OUTSTANDING,
    PROGRESS_PASSING,
};
use crate::models::enrolment::DROPOUT_RISK_STATUSES;
use crate::models::pathway::{ENGAGEMENT_MODES, MODE_LIVE_COHORT, MODE_SELF_PACED};
use crate::AppState;

/// `?mode=` (required) and `?page=`. `deny_unknown_fields` so a misrouted
/// call fails loudly — `LearnerQuery`'s reasoning.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ModeAnalyticsQuery {
    pub mode: String,
    #[serde(default)]
    pub page: Option<i64>,
}

/// The Overview tab, every figure counted from `enrolments`.
pub async fn analytics_overview(
    State(state): State<AppState>,
    _admin: AdminUser,
) -> Result<Json<AnalyticsOverviewResponse>, StatusCode> {
    analytics_figures(&state, None, None).await.map(Json)
}

/// The overview's figures over every enrolment, or — the faculty Analytics
/// scope — those in `within_cohorts`, and in `group` when one is given.
///
/// Four independent reads, run concurrently. What is NOT here is deliberate:
/// nothing records learner activity, scores, attendance or check-ins, so the
/// page says "Not tracked yet" for those rather than this inventing them.
pub(crate) async fn analytics_figures(
    state: &AppState,
    within_cohorts: Option<&[Uuid]>,
    group: Option<Uuid>,
) -> Result<AnalyticsOverviewResponse, StatusCode> {
    let (totals, pathway_progress, months, at_risk) = tokio::try_join!(
        sqlx::query!(
            r#"SELECT count(*) AS "total!",
                      count(*) FILTER (WHERE mode = $1) AS "live!",
                      count(*) FILTER (WHERE mode = $2) AS "self_paced!",
                      count(*) FILTER (WHERE status <> 'suspended') AS "active!",
                      count(*) FILTER (WHERE status = 'completed') AS "completed!",
                      COALESCE(round(avg(progress)), 0)::int AS "average_progress!",
                      count(*) FILTER (WHERE progress >= $3) AS "outstanding!",
                      count(*) FILTER (WHERE progress >= $4 AND progress < $3) AS "passing!",
                      count(*) FILTER (WHERE progress < $4) AS "support!",
                      count(*) FILTER (WHERE status = ANY($5)) AS "at_risk!"
                 FROM enrolments
                WHERE ($6::uuid[] IS NULL OR cohort_id = ANY($6))
                  AND ($7::uuid IS NULL OR group_id = $7)"#,
            MODE_LIVE_COHORT,
            MODE_SELF_PACED,
            PROGRESS_OUTSTANDING,
            PROGRESS_PASSING,
            &DROPOUT_RISK_STATUSES as &[&str],
            within_cohorts,
            group,
        )
        .fetch_one(&state.db),
        sqlx::query_as!(
            PathwayProgressResponse,
            r#"SELECT p.slug, p.title, round(avg(e.progress))::int AS "percent!"
                 FROM enrolments e
                 JOIN pathways p ON p.slug = e.pathway_slug
                WHERE ($1::uuid[] IS NULL OR e.cohort_id = ANY($1))
                  AND ($2::uuid IS NULL OR e.group_id = $2)
             GROUP BY p.slug, p.title
             ORDER BY p.title, p.slug"#,
            within_cohorts,
            group,
        )
        .fetch_all(&state.db),
        // Every month of the window, oldest first, so an empty month is a
        // zero rather than a missing bar — the scope sits in the join for the
        // same reason.
        sqlx::query_as!(
            EnrolmentMonthResponse,
            r#"SELECT to_char(m.month, 'YYYY-MM') AS "month!",
                      count(e.id) FILTER (WHERE e.mode = $2)::int AS "live!",
                      count(e.id) FILTER (WHERE e.mode = $3)::int AS "self_paced!"
                 FROM generate_series(
                          date_trunc('month', current_date) - make_interval(months => $1 - 1),
                          date_trunc('month', current_date),
                          interval '1 month'
                      ) AS m(month)
                 LEFT JOIN enrolments e
                        ON date_trunc('month', e.enrolled_on) = m.month
                       AND ($4::uuid[] IS NULL OR e.cohort_id = ANY($4))
                       AND ($5::uuid IS NULL OR e.group_id = $5)
             GROUP BY m.month
             ORDER BY m.month"#,
            ENROLMENT_MONTHS,
            MODE_LIVE_COHORT,
            MODE_SELF_PACED,
            within_cohorts,
            group,
        )
        .fetch_all(&state.db),
        sqlx::query_as!(
            AtRiskLearnerResponse,
            "SELECT e.id, u.name, p.title AS pathway_title, e.progress
               FROM enrolments e
               JOIN users u ON u.id = e.user_id
               JOIN pathways p ON p.slug = e.pathway_slug
              WHERE e.status = ANY($1)
                AND ($3::uuid[] IS NULL OR e.cohort_id = ANY($3))
                AND ($4::uuid IS NULL OR e.group_id = $4)
           ORDER BY e.progress, e.id
              LIMIT $2",
            &DROPOUT_RISK_STATUSES as &[&str],
            AT_RISK_LIST,
            within_cohorts,
            group,
        )
        .fetch_all(&state.db),
    )
    .map_err(db_err)?;

    Ok(AnalyticsOverviewResponse {
        total_enrolments: totals.total as i32,
        live_learners: totals.live as i32,
        self_paced_learners: totals.self_paced as i32,
        active_learners: totals.active as i32,
        completed_learners: totals.completed as i32,
        average_progress: totals.average_progress,
        progress_buckets: ProgressBucketsResponse {
            outstanding: totals.outstanding as i32,
            passing: totals.passing as i32,
            support: totals.support as i32,
        },
        at_risk_total: totals.at_risk as i32,
        at_risk,
        pathway_progress,
        enrolments_by_month: months,
    })
}

/// One engagement mode's tab: its figures, and a page of its learners from
/// the shared roster — every pathway, newest enrolment first.
pub async fn mode_analytics(
    State(state): State<AppState>,
    _admin: AdminUser,
    Query(query): Query<ModeAnalyticsQuery>,
) -> Result<Json<ModeAnalyticsResponse>, StatusCode> {
    let mode = ENGAGEMENT_MODES
        .into_iter()
        .find(|m| *m == query.mode)
        .ok_or(StatusCode::BAD_REQUEST)?;

    let (stats, learners) = tokio::try_join!(
        async {
            sqlx::query!(
                r#"SELECT count(*) AS "size!",
                          count(*) FILTER (WHERE status <> 'suspended') AS "active!",
                          COALESCE(round(avg(progress)), 0)::int AS "average_progress!",
                          count(*) FILTER (WHERE status = ANY($2)) AS "at_risk!"
                     FROM enrolments
                    WHERE mode = $1"#,
                mode,
                &DROPOUT_RISK_STATUSES as &[&str],
            )
            .fetch_one(&state.db)
            .await
            .map_err(db_err)
        },
        roster_page(&state, Roster::Mode(mode), query.page),
    )?;

    Ok(Json(ModeAnalyticsResponse {
        stats: ModeAnalyticsStatsResponse {
            size: stats.size as i32,
            active: stats.active as i32,
            average_progress: stats.average_progress,
            at_risk: stats.at_risk as i32,
        },
        learners,
    }))
}
