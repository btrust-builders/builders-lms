use axum::{extract::State, http::StatusCode, Json};

use crate::handlers::curriculum::db_err;
use crate::middleware::auth::AdminUser;
use crate::models::audience::valid_audience;
use crate::models::notice::{
    CreateNoticeRequest, NoticeListResponse, NoticeResponse, LATEST_NOTICES,
    NOTICE_BODY_MAX_LENGTH, NOTICE_KINDS, NOTICE_TITLE_MAX_LENGTH, RECENT_NOTICE_DAYS,
};
use crate::AppState;

/// The newest notices — the Notices card and the dashboard's Latest Notices
/// both draw this — and the sidebar badge's count of the last week's.
pub async fn list_notices(
    State(state): State<AppState>,
    _admin: AdminUser,
) -> Result<Json<NoticeListResponse>, StatusCode> {
    // Independent, so concurrent.
    let (notices, recent) = tokio::try_join!(
        sqlx::query_as!(
            NoticeResponse,
            "SELECT id, kind, title, body, audience, created_at
               FROM notices
           ORDER BY created_at DESC, id
              LIMIT $1",
            LATEST_NOTICES,
        )
        .fetch_all(&state.db),
        sqlx::query_scalar!(
            r#"SELECT count(*) AS "count!" FROM notices
                WHERE created_at >= NOW() - make_interval(days => $1)"#,
            RECENT_NOTICE_DAYS,
        )
        .fetch_one(&state.db),
    )
    .map_err(db_err)?;

    Ok(Json(NoticeListResponse {
        notices,
        recent: recent as i32,
    }))
}

/// Post a notice. The posting admin is recorded as its author.
pub async fn create_notice(
    State(state): State<AppState>,
    admin: AdminUser,
    Json(req): Json<CreateNoticeRequest>,
) -> Result<Json<NoticeResponse>, StatusCode> {
    let title = req.title.trim();
    let body = req.body.trim();

    if !NOTICE_KINDS.contains(&req.kind.as_str())
        || title.is_empty()
        || title.chars().count() > NOTICE_TITLE_MAX_LENGTH
        || body.is_empty()
        || body.chars().count() > NOTICE_BODY_MAX_LENGTH
        || !valid_audience(&req.audience)
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    let notice = sqlx::query_as!(
        NoticeResponse,
        "INSERT INTO notices (kind, title, body, audience, author_id)
              VALUES ($1, $2, $3, $4, $5)
           RETURNING id, kind, title, body, audience, created_at",
        &req.kind,
        title,
        body,
        &req.audience,
        admin.id,
    )
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;

    tracing::info!(notice = %notice.id, kind = %notice.kind, "notice posted");
    Ok(Json(notice))
}
