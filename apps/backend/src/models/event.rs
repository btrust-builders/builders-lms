use chrono::{NaiveDate, NaiveTime};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// Mirrors `events_type_valid` and `EVENT_TYPES` in
/// `apps/frontend/lib/validation/event-options.ts`.
pub const EVENT_TYPES: [&str; 6] = [
    "Guest lecture",
    "Cohort session",
    "Office hours",
    "Demo day",
    "Workshop",
    "Other",
];

/// Mirror the columns, the CHECKs and `event-options.ts`.
pub const EVENT_TITLE_MAX_LENGTH: usize = 120;
pub const EVENT_LOCATION_MAX_LENGTH: usize = 200;
pub const EVENT_DESCRIPTION_MAX_LENGTH: usize = 1000;
pub const MIN_EVENT_CAPACITY: i32 = 1;
pub const MAX_EVENT_CAPACITY: i32 = 10_000;

/// How many rows the Upcoming Events card lists. It scrolls, and its "View
/// all" is drawn disabled.
pub const UPCOMING_EVENTS: i64 = 20;

/// One event, as every surface draws it.
///
/// `date` and the two times are calendar values with no time zone — see the
/// migration. `host` is the hosting user's name, or empty when that account
/// is gone (or, for two seeds, never existed) — the `COALESCE(.., '')` house
/// convention the roster's homegroup and handles follow.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct EventResponse {
    pub id: Uuid,
    pub title: String,
    #[serde(rename = "type")]
    pub event_type: String,
    pub date: NaiveDate,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub location: String,
    pub capacity: Option<i32>,
    pub audience: Vec<String>,
    pub description: String,
    pub host: String,
}

/// Everything the Notices & Events page needs from events, in one response.
///
/// `month` is the month the SERVER settled on: the requested one clamped into
/// range, or today's month when none was asked for. The range runs a month
/// past the data in both directions and always includes today, so the current
/// month is reachable even when empty. `prevMonth` / `nextMonth` are the
/// arrows' targets, `null` at a bound. All three are `"yyyy-mm"`.
///
/// `today` is the database's `current_date` — the same "today" that decided
/// `upcoming` and the default month, so the calendar's today pill cannot
/// disagree with them around midnight.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct EventCalendarResponse {
    pub today: NaiveDate,
    pub month: String,
    pub prev_month: Option<String>,
    pub next_month: Option<String>,
    /// The settled month's events.
    pub events: Vec<EventResponse>,
    /// From today on, whatever the month — the first `UPCOMING_EVENTS`.
    pub upcoming: Vec<EventResponse>,
    /// Every event from today on; `upcoming` stops at its cap, this does not.
    pub upcoming_total: i32,
}

/// What Schedule Event sends. There is no host — the scheduling admin hosts.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CreateEventRequest {
    pub title: String,
    #[serde(rename = "type")]
    pub event_type: String,
    pub date: NaiveDate,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub capacity: Option<i32>,
    pub audience: Vec<String>,
    #[serde(default)]
    pub description: String,
}
