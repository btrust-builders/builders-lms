use axum::{extract::State, http::StatusCode, Json};

use crate::handlers::curriculum::db_err;
use crate::middleware::auth::AdminUser;
use crate::models::dashboard::{DashboardResponse, PathwayLearnersResponse, NEW_LEARNER_DAYS};
use crate::models::enrolment::DROPOUT_RISK_STATUSES;
use crate::AppState;

/// The admin dashboard. Two independent reads, run concurrently: one
/// aggregate row, and the per-pathway counts.
///
/// The definitions are the pathway detail's (`get_pathway`): dropout risk is
/// `DROPOUT_RISK_STATUSES`, the median is `percentile_cont` over completion
/// durations, "this quarter" is `date_trunc('quarter', NOW())` — so the same
/// words mean the same thing on both screens.
pub async fn dashboard(
    State(state): State<AppState>,
    _admin: AdminUser,
) -> Result<Json<DashboardResponse>, StatusCode> {
    let (totals, distribution) = tokio::try_join!(
        sqlx::query!(
            r#"SELECT count(DISTINCT user_id) AS "total_learners!",
                      (SELECT count(*) FROM (SELECT user_id FROM enrolments
                                              GROUP BY user_id
                                             HAVING min(enrolled_on)
                                                    >= NOW() - make_interval(days => $1)) n)
                          AS "new_learners!",
                      count(*) AS "total_enrolments!",
                      count(*) FILTER (WHERE status = 'completed') AS "completed!",
                      count(*) FILTER (WHERE status = ANY($2)) AS "dropout_risk!",
                      round(percentile_cont(0.5) WITHIN GROUP (
                          ORDER BY EXTRACT(EPOCH FROM (completed_at - enrolled_on))
                      ) FILTER (WHERE completed_at IS NOT NULL) / 86400)::int
                          AS median_completion_days,
                      count(*) FILTER (
                          WHERE completed_at >= date_trunc('quarter', NOW())
                      ) AS "graduated!",
                      (SELECT count(*) FROM pathways
                        WHERE created_at >= date_trunc('year', NOW())) AS "pathways_this_year!"
                 FROM enrolments"#,
            NEW_LEARNER_DAYS,
            &DROPOUT_RISK_STATUSES as &[&str],
        )
        .fetch_one(&state.db),
        sqlx::query_as!(
            PathwayLearnersResponse,
            r#"SELECT p.slug, p.title, count(*)::int AS "learners!"
                 FROM enrolments e
                 JOIN pathways p ON p.slug = e.pathway_slug
             GROUP BY p.slug, p.title
             ORDER BY count(*) DESC, p.title, p.slug"#,
        )
        .fetch_all(&state.db),
    )
    .map_err(db_err)?;

    Ok(Json(DashboardResponse {
        total_learners: totals.total_learners as i32,
        new_learners: totals.new_learners as i32,
        total_enrolments: totals.total_enrolments as i32,
        completed_enrolments: totals.completed as i32,
        dropout_risk: totals.dropout_risk as i32,
        median_completion_days: totals.median_completion_days,
        graduated_this_quarter: totals.graduated as i32,
        pathways_created_this_year: totals.pathways_this_year as i32,
        pathway_distribution: distribution,
    }))
}
