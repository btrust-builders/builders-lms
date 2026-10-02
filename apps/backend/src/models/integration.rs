use chrono::{DateTime, Utc};
use serde::Serialize;
use uuid::Uuid;

/// How many events a card lists — what it draws. Older ones stay in the
/// table.
pub const INTEGRATION_ACTIVITY: i64 = 3;

/// Mirrors `integration_events_action_valid`.
pub const ACTION_CONNECTED: &str = "connected";
pub const ACTION_DISCONNECTED: &str = "disconnected";

/// Something that happened to an integration. `actor` is the admin's name,
/// or empty when that account is gone.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct IntegrationEventResponse {
    pub id: Uuid,
    pub action: String,
    pub actor: String,
    pub created_at: DateTime<Utc>,
}

/// One provider's state. The name, logo and description are the frontend's
/// catalogue, keyed by `provider`; this carries only what the database knows.
///
/// No "connected by / at": a connected card always lists its connect event
/// first in `activity` (written in the same transaction), so those fields
/// would only say it twice. The connection row still records both.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct IntegrationResponse {
    pub provider: String,
    pub connected: bool,
    /// Newest first, at most `INTEGRATION_ACTIVITY`.
    pub activity: Vec<IntegrationEventResponse>,
}
