use std::collections::HashMap;

use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};

use crate::handlers::curriculum::{db_err, fk_or_db_err};
use crate::middleware::auth::AdminUser;
use crate::models::integration::{
    IntegrationEventResponse, IntegrationResponse, ACTION_CONNECTED, ACTION_DISCONNECTED,
    INTEGRATION_ACTIVITY,
};
use crate::AppState;

/// Every provider, whether it is connected, and its latest events. Two
/// independent reads, run concurrently, joined here — `query_as!` cannot
/// nest.
pub async fn list_integrations(
    State(state): State<AppState>,
    _admin: AdminUser,
) -> Result<Json<Vec<IntegrationResponse>>, StatusCode> {
    let (providers, events) = tokio::try_join!(
        sqlx::query!(
            r#"SELECT p.slug, c.provider IS NOT NULL AS "connected!"
                 FROM integration_providers p
                 LEFT JOIN integration_connections c ON c.provider = p.slug
             ORDER BY p.slug"#
        )
        .fetch_all(&state.db),
        // The newest few per provider, each a short range scan of
        // `idx_integration_events_provider`, and the name joined onto only
        // the rows kept — the log grows with every import and sync later,
        // and ranking all of it to keep eighteen would grow with it.
        sqlx::query!(
            r#"SELECT p.slug AS "provider!", e.id, e.action,
                      COALESCE(u.name, '') AS "actor!", e.created_at
                 FROM integration_providers p
           CROSS JOIN LATERAL (SELECT id, action, actor_id, created_at
                                 FROM integration_events
                                WHERE provider = p.slug
                             ORDER BY created_at DESC, id
                                LIMIT $1) e
                 LEFT JOIN users u ON u.id = e.actor_id
             ORDER BY p.slug, e.created_at DESC, e.id"#,
            INTEGRATION_ACTIVITY,
        )
        .fetch_all(&state.db),
    )
    .map_err(db_err)?;

    let mut by_provider: HashMap<String, Vec<IntegrationEventResponse>> = HashMap::new();
    for e in events {
        by_provider
            .entry(e.provider)
            .or_default()
            .push(IntegrationEventResponse {
                id: e.id,
                action: e.action,
                actor: e.actor,
                created_at: e.created_at,
            });
    }

    Ok(Json(
        providers
            .into_iter()
            .map(|p| IntegrationResponse {
                activity: by_provider.remove(&p.slug).unwrap_or_default(),
                connected: p.connected,
                provider: p.slug,
            })
            .collect(),
    ))
}

/// Connect a provider: record it, and log who did. Contacts no third party.
///
/// 404 for an unknown provider (the foreign key), 409 when it is already
/// connected (the primary key, via `ON CONFLICT DO NOTHING`).
pub async fn connect_integration(
    State(state): State<AppState>,
    admin: AdminUser,
    Path(provider): Path<String>,
) -> Result<StatusCode, StatusCode> {
    let mut tx = state.db.begin().await.map_err(db_err)?;

    let inserted = sqlx::query_scalar!(
        "INSERT INTO integration_connections (provider, connected_by) VALUES ($1, $2)
         ON CONFLICT (provider) DO NOTHING
         RETURNING provider",
        &provider,
        admin.id,
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(fk_or_db_err)?;
    if inserted.is_none() {
        return Err(StatusCode::CONFLICT);
    }

    log_event(&mut tx, &provider, ACTION_CONNECTED, admin.id).await?;
    tx.commit().await.map_err(db_err)?;
    tracing::info!(provider = %provider, "integration connected");
    Ok(StatusCode::NO_CONTENT)
}

/// Disconnect a provider. 404 for an unknown provider, 409 when it is not
/// connected.
pub async fn disconnect_integration(
    State(state): State<AppState>,
    admin: AdminUser,
    Path(provider): Path<String>,
) -> Result<StatusCode, StatusCode> {
    let mut tx = state.db.begin().await.map_err(db_err)?;

    let deleted = sqlx::query_scalar!(
        "DELETE FROM integration_connections WHERE provider = $1 RETURNING provider",
        &provider,
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(db_err)?;

    if deleted.is_none() {
        let known = sqlx::query_scalar!(
            r#"SELECT EXISTS (SELECT 1 FROM integration_providers WHERE slug = $1) AS "known!""#,
            &provider,
        )
        .fetch_one(&mut *tx)
        .await
        .map_err(db_err)?;
        return Err(if known {
            StatusCode::CONFLICT
        } else {
            StatusCode::NOT_FOUND
        });
    }

    log_event(&mut tx, &provider, ACTION_DISCONNECTED, admin.id).await?;
    tx.commit().await.map_err(db_err)?;
    tracing::info!(provider = %provider, "integration disconnected");
    Ok(StatusCode::NO_CONTENT)
}

async fn log_event(
    tx: &mut sqlx::PgTransaction<'_>,
    provider: &str,
    action: &str,
    actor: uuid::Uuid,
) -> Result<(), StatusCode> {
    sqlx::query!(
        "INSERT INTO integration_events (provider, action, actor_id) VALUES ($1, $2, $3)",
        provider,
        action,
        actor,
    )
    .execute(&mut **tx)
    .await
    .map_err(db_err)?;
    Ok(())
}
