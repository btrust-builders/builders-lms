//! A cohort's live sessions and their register, as the faculty Live Sessions
//! section reads and writes them.
//!
//! A session travels as its wall-clock date and times plus its IANA zone —
//! what the page prints ("Tue • 17:00-18:30 GMT") — and as the instant
//! `startsAt` the `live_session_times` view derives from them, which drives
//! "Starts in 2 days" and Start Session.

use chrono::{DateTime, NaiveDate, NaiveTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::models::enrolment::{percent, ProfileCohortResponse};
use crate::models::group::CohortGroupResponse;

/// Mirrors `live_session_attendance_status_valid`.
pub const ATTENDANCE_STATUSES: [&str; 2] = ["present", "absent"];
pub const ATTENDANCE_PRESENT: &str = "present";

/// Mirrors `live_session_checklist_items_phase_valid`.
pub const CHECKLIST_PHASES: [&str; 2] = ["before", "after"];
pub const PHASE_BEFORE: &str = "before";
pub const PHASE_AFTER: &str = "after";

/// `live_session_times.status` before the start. Attendance cannot be marked
/// on such a session.
pub const STATUS_UPCOMING: &str = "upcoming";
/// `live_session_times.status` after the end.
pub const STATUS_ENDED: &str = "ended";

/// Rows per page of Past Sessions.
pub const PAST_SESSIONS_PAGE_SIZE: i64 = 10;

/// How many upcoming sessions the overview carries.
pub const UPCOMING_LIMIT: i64 = 5;

/// The most marks one request may carry — a cohort's capacity ceiling.
pub const MAX_MARKS: usize = 500;

/// One session as every list shows it.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LiveSessionRow {
    pub id: Uuid,
    pub title: String,
    pub cohort: ProfileCohortResponse,
    /// The wall-clock date and times, in `timezone`.
    pub date: NaiveDate,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    /// IANA id; the page derives the short label ("GMT") from it.
    pub timezone: String,
    pub starts_at: DateTime<Utc>,
    /// When it ends — where a page open through the session turns to "ended".
    pub ends_at: DateTime<Utc>,
    /// `upcoming`, `live` or `ended`, against now.
    pub status: String,
    /// "Location or call link"; linked only when it is http(s).
    pub location: String,
    /// The cohort's learners — the session's audience.
    pub expected: i32,
}

/// A recording link and whether learners can see it.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct RecordingResponse {
    pub url: String,
    pub published: bool,
}

/// One row of Past Sessions.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PastSessionRow {
    pub session: LiveSessionRow,
    /// Learners marked present; `None` until the register has any mark.
    pub present: Option<i32>,
    pub recording: Option<RecordingResponse>,
}

/// A page of Past Sessions, newest first — `page` is the clamped page
/// (`page_window`).
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LiveSessionPageResponse {
    pub rows: Vec<PastSessionRow>,
    pub total: i32,
    pub total_pages: i32,
    pub page: i32,
}

/// One bar of Attendance by Week.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AttendanceWeekResponse {
    pub week: i32,
    /// `None` ("–") while none of the week's sessions has a mark.
    pub percent: Option<i32>,
}

/// The most recent session with a register — the cohort's Attendance tile
/// ("78%, Week 3 live session").
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LatestAttendanceResponse {
    /// 1-based week of the cohort.
    pub week: i32,
    pub percent: i32,
}

/// A cohort's Attendance tile: `latest` is `None` before any register.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CohortAttendanceResponse {
    pub latest: Option<LatestAttendanceResponse>,
}

/// One checklist item. Each list holds one phase, so the phase is not sent.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ChecklistItemResponse {
    pub label: String,
    pub done_at: Option<DateTime<Utc>>,
}

/// The next `UPCOMING_LIMIT` sessions not yet ended, soonest first (a session
/// under way leads), and how many there are in all — the index's Upcoming
/// Sessions and a cohort's Scheduled Sessions tab.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct UpcomingSessionsResponse {
    pub sessions: Vec<LiveSessionRow>,
    pub total: i32,
}

/// The Live Sessions index's figures, over all the caller's cohorts.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LiveSessionsOverviewResponse {
    pub upcoming: UpcomingSessionsResponse,
    /// The cohort the chart and the breakout card describe: the only one,
    /// else the one with the latest register, else the one with the latest
    /// session. `None` with no sessions in scope.
    pub chart_cohort: Option<ProfileCohortResponse>,
    /// `chart_cohort`'s weeks that have begun, in order.
    pub weeks: Vec<AttendanceWeekResponse>,
    /// `chart_cohort`'s homegroups — the index's Breakout Groups.
    pub groups: Vec<CohortGroupResponse>,
    /// "Before the next session": the next upcoming session's `before` items.
    pub next_checklist: Vec<ChecklistItemResponse>,
}

#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AgendaItemResponse {
    pub title: String,
    pub minutes: i16,
}

#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SessionResourceResponse {
    pub title: String,
    pub url: String,
}

/// One breakout group. Built on a homegroup, its members are the homegroup's.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct BreakoutResponse {
    pub id: Uuid,
    pub name: String,
    /// The homegroup's slug, for its page; `None` for a group of its own.
    pub group_slug: Option<String>,
    /// `None` is "+ Assign facilitator".
    pub facilitator: Option<String>,
    /// Members' names, alphabetical.
    pub members: Vec<String>,
}

/// One learner on the register.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AttendanceRowResponse {
    pub enrolment_id: Uuid,
    pub name: String,
    pub group_name: Option<String>,
    /// `attending`, `maybe` or `declined`; `None` with no answer.
    pub rsvp: Option<String>,
    /// This session's mark; `None` until marked.
    pub status: Option<String>,
    /// "Sessions attended": present marks over the cohort's sessions with a
    /// register, up to and including this one.
    pub attended: i32,
    pub logged: i32,
}

/// The Live Session Details page.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LiveSessionDetailResponse {
    pub session: LiveSessionRow,
    /// `None` is no limit.
    pub capacity: Option<i32>,
    /// `None` when the account is gone.
    pub created_by: Option<String>,
    pub recording: Option<RecordingResponse>,
    pub agenda: Vec<AgendaItemResponse>,
    /// "After the session", in order.
    pub checklist: Vec<ChecklistItemResponse>,
    pub resources: Vec<SessionResourceResponse>,
    pub breakouts: Vec<BreakoutResponse>,
    /// The cohort's learners, alphabetical.
    pub attendance: Vec<AttendanceRowResponse>,
    /// False before the session starts.
    pub can_mark: bool,
}

/// A mark, as sent.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ts_rs::TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum AttendanceStatus {
    Present,
    Absent,
}

impl AttendanceStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            AttendanceStatus::Present => "present",
            AttendanceStatus::Absent => "absent",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AttendanceMark {
    pub enrolment_id: Uuid,
    pub status: AttendanceStatus,
}

/// What the register sends: one learner's mark, or Mark all present's.
///
/// `unmarked_only` is Mark all present's: it fills in the learners with no
/// mark and leaves every existing mark alone, checked in the upsert itself —
/// the page's list of unmarked learners may be stale by the time it is sent
/// (another faculty member marks someone absent meanwhile). A row's own menu
/// sends `false`: correcting a mark is what it is for.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct MarkAttendanceRequest {
    pub marks: Vec<AttendanceMark>,
    #[serde(default)]
    pub unmarked_only: bool,
}

/// Why marks were refused (a 422).
#[derive(Debug, PartialEq, Eq)]
pub enum MarksError {
    Empty,
    TooMany,
    DuplicateLearner,
}

/// The marks' shape: 1..=`MAX_MARKS`, one per learner. That each learner is in
/// the session's cohort is checked by the handler, under its lock.
pub fn validate_marks(marks: &[AttendanceMark]) -> Result<(), MarksError> {
    if marks.is_empty() {
        return Err(MarksError::Empty);
    }
    if marks.len() > MAX_MARKS {
        return Err(MarksError::TooMany);
    }
    let mut ids: Vec<Uuid> = marks.iter().map(|mark| mark.enrolment_id).collect();
    ids.sort_unstable();
    if ids.windows(2).any(|pair| pair[0] == pair[1]) {
        return Err(MarksError::DuplicateLearner);
    }
    Ok(())
}

/// A week's attendance: present marks over every place in the week's sessions
/// that have a register — `logged` sessions of `roster` learners each. `None`
/// when none has a register, or the roster is empty.
pub fn week_percent(present: i64, logged: i64, roster: i64) -> Option<i32> {
    if logged == 0 || roster == 0 {
        return None;
    }
    Some(percent(present, logged * roster))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mark(enrolment_id: Uuid, status: AttendanceStatus) -> AttendanceMark {
        AttendanceMark {
            enrolment_id,
            status,
        }
    }

    #[test]
    fn marks_need_at_least_one() {
        assert_eq!(validate_marks(&[]), Err(MarksError::Empty));
    }

    #[test]
    fn marks_are_capped() {
        let marks: Vec<_> = (0..=MAX_MARKS)
            .map(|_| mark(Uuid::new_v4(), AttendanceStatus::Present))
            .collect();
        assert_eq!(validate_marks(&marks), Err(MarksError::TooMany));
        assert_eq!(validate_marks(&marks[..MAX_MARKS]), Ok(()));
    }

    #[test]
    fn a_learner_is_marked_once_per_request() {
        let (ada, ben) = (Uuid::new_v4(), Uuid::new_v4());
        let marks = [
            mark(ada, AttendanceStatus::Present),
            mark(ben, AttendanceStatus::Present),
            mark(ada, AttendanceStatus::Absent),
        ];
        assert_eq!(validate_marks(&marks), Err(MarksError::DuplicateLearner));
        assert_eq!(validate_marks(&marks[..2]), Ok(()));
    }

    #[test]
    fn statuses_match_the_check() {
        for status in [AttendanceStatus::Present, AttendanceStatus::Absent] {
            assert!(ATTENDANCE_STATUSES.contains(&status.as_str()));
        }
        assert_eq!(AttendanceStatus::Present.as_str(), ATTENDANCE_PRESENT);
    }

    #[test]
    fn marks_deserialize_from_the_wire() {
        let req: MarkAttendanceRequest = serde_json::from_str(
            r#"{"marks":[{"enrolmentId":"00000000-0000-0000-0000-000000000001","status":"absent"}]}"#,
        )
        .unwrap();
        assert_eq!(req.marks[0].status, AttendanceStatus::Absent);
        assert!(serde_json::from_str::<MarkAttendanceRequest>(
            r#"{"marks":[{"enrolmentId":"00000000-0000-0000-0000-000000000001","status":"late"}]}"#,
        )
        .is_err());
    }

    #[test]
    fn week_percent_is_over_every_logged_place() {
        // Two logged sessions of 20 learners: 34 of 40 places.
        assert_eq!(week_percent(34, 2, 20), Some(85));
        assert_eq!(week_percent(19, 1, 20), Some(95));
        assert_eq!(week_percent(0, 1, 20), Some(0));
    }

    #[test]
    fn week_percent_is_none_without_a_register_or_learners() {
        assert_eq!(week_percent(0, 0, 20), None);
        assert_eq!(week_percent(0, 2, 0), None);
    }
}
