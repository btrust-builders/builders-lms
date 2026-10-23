use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// Mirrors `notices_kind_valid` and `NOTICE_TYPES` in `admin-options.ts`.
pub const NOTICE_KINDS: [&str; 3] = ["Announcement", "Deadline", "Resources"];

/// Mirror the column widths and `postNoticeSchema`.
pub const NOTICE_TITLE_MAX_LENGTH: usize = 120;
pub const NOTICE_BODY_MAX_LENGTH: usize = 2000;

/// How many notices the cards list. Both scroll, and "View all" — the way to
/// the rest — is drawn disabled. The fixture capped itself at the same 20.
pub const LATEST_NOTICES: i64 = 20;

/// The sidebar badge's window: notices posted in the last week. There is no
/// read/unread state to count by, and a count of every notice ever posted
/// only grows.
pub const RECENT_NOTICE_DAYS: i32 = 7;

#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct NoticeResponse {
    pub id: Uuid,
    pub kind: String,
    pub title: String,
    pub body: String,
    pub audience: Vec<String>,
    pub created_at: DateTime<Utc>,
    /// Who posted it; empty when the account has since been deleted
    /// (`author_id` is `ON DELETE SET NULL`).
    pub author: String,
}

/// The newest notices, plus the badge's and the faculty tiles' figures —
/// counted over the whole table, not over the rows returned.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct NoticeListResponse {
    pub notices: Vec<NoticeResponse>,
    /// Every notice ever posted.
    pub total: i32,
    /// Notices posted in the last `RECENT_NOTICE_DAYS` days.
    pub recent: i32,
    /// `Deadline` notices posted in the same window.
    pub deadlines: i32,
}

/// What Post Notice sends.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CreateNoticeRequest {
    pub kind: String,
    pub title: String,
    pub body: String,
    pub audience: Vec<String>,
}
