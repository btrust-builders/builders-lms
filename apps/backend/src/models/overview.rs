use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// The external-link kinds, each with the title a freshly added link gets.
///
/// One table for both questions — "is this a kind?" and "what is it called?" —
/// so a kind cannot exist without a title. Two lists (an array to validate and
/// a `match` with a `_` fallback to title) let a new kind silently become
/// "External link". Mirrors `pathway_external_links_kind_valid`; the copy
/// exists so a bad kind is a 400 here rather than a 23514 surfaced as a 500.
pub const EXTERNAL_LINK_KINDS: [(&str, &str); 3] = [
    ("discord", "Discord channel"),
    ("video-call", "Video Call Session"),
    ("other", "External link"),
];

/// `createPathwaySchema` bounds, the same contract as `PROFILE_FIELD_MAX_LENGTH`.
pub const OBJECTIVE_MAX_LENGTH: usize = 200;
pub const MAX_OBJECTIVES: usize = 20;

/// One row of the External Links card.
///
/// No `actionLabel`. "Open channel" / "Join call" / "Open link" is a pure
/// function of `kind`, and the frontend renders it in `lib/pathway-display.ts`
/// beside every other display string. Sending it would be a second source for
/// one fact, and the one the client could not correct.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ExternalLinkResponse {
    pub id: Uuid,
    pub kind: String,
    pub title: String,
    pub handle: String,
    pub url: Option<String>,
}

/// One row of the Live Sessions card, or of the Pacing guide — the same rows,
/// rendered two ways. `publishBy` picks which: `date` fills `startsOn` and the
/// times, `days` fills `daysAfterStart`.
///
/// The sentence each card prints is composed at read time, like a week's
/// timing line. Only the zone's LABEL travels: the IANA id stays in the column
/// for when a scheduler needs the instant, and no screen renders it.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SessionResponse {
    pub id: Uuid,
    pub title: String,
    pub publish_by: String,
    pub starts_on: Option<chrono::NaiveDate>,
    pub starts_at: Option<chrono::NaiveTime>,
    pub ends_at: Option<chrono::NaiveTime>,
    pub timezone_label: String,
    pub days_after_start: Option<i32>,
}

/// One row of the Breakout Groups card.
///
/// `learners` is COUNTED from `enrolments.homegroup`, not stored: the group
/// knows its name and its slot, the enrolments know who is in it, and a count
/// column would be a third answer able to disagree with both.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct GroupResponse {
    pub id: Uuid,
    pub name: String,
    pub learners: i32,
    pub meets_on: Option<chrono::NaiveDate>,
    pub starts_at: Option<chrono::NaiveTime>,
    pub ends_at: Option<chrono::NaiveTime>,
    pub timezone_label: String,
}

/// One row of the Faculty Contact Card.
///
/// The person comes from `users`; `role`, `status` and `addedOn` come from the
/// assignment. `handle` is derived from the name in SQL rather than stored,
/// matching the frontend's `handleOf` — there is no handle column on `users`
/// and inventing one for a card would be the wrong place to start.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct FacultyResponse {
    pub id: Uuid,
    pub name: String,
    pub handle: String,
    pub role: String,
    pub status: String,
    pub added_on: chrono::NaiveDate,
}

/// The whole Overview tab, for one pathway in one mode.
///
/// One payload rather than seven endpoints: the tab renders all of it at once,
/// and the page already fetches per tab. Seven round trips for one screen is
/// the wrong shape even when each is fast.
///
/// Mirrors `PathwayOverview` in `apps/frontend/lib/types/pathways.ts` key for
/// key, so the tab components do not move. `objectives` and `eligibility` come
/// off the `pathways` row; the rest are their own tables.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct OverviewResponse {
    /// The mode these rows are for, which is the requested one if the pathway
    /// offers it and its first mode otherwise. Echoed so the page never has
    /// to guess and re-fetch.
    pub mode: String,
    pub objectives: Vec<String>,
    pub eligibility: Vec<String>,
    pub external_links: Vec<ExternalLinkResponse>,
    pub sessions: Vec<SessionResponse>,
    pub groups: Vec<GroupResponse>,
    pub faculty: Vec<FacultyResponse>,
}

/// What the External Links "Add" menu sends.
///
/// Kind only. The menu offers three kinds and no fields — the title and the
/// button caption follow from the kind, and the handle starts as the "Not set"
/// sentinel the design draws. When an edit dialog exists it will send the rest.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CreateExternalLinkRequest {
    pub kind: String,
}
