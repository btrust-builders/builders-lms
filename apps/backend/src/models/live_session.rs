//! A cohort's live sessions and their register, as the faculty Live Sessions
//! section reads and writes them.
//!
//! A session travels as its wall-clock date and times plus its IANA zone —
//! what the page prints ("Tue • 17:00-18:30 GMT") — and as the instant
//! `startsAt` the `live_session_times` view derives from them, which drives
//! "Starts in 2 days" and Start Session.

use std::collections::HashSet;

use chrono::{DateTime, NaiveDate, NaiveTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::models::curriculum::TIMEZONE_MAX_LENGTH;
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
    /// The session's audience: its cohort's learners, all or the ones chosen.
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
    /// register that were for this learner, up to and including this one —
    /// `attended` of `logged`.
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
    /// The session's audience (all of its cohort, or the learners chosen for
    /// it), alphabetical.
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

/// Mirrors `live_sessions.title`'s VARCHAR(160).
pub const SESSION_TITLE_MAX_LENGTH: usize = 160;
/// Mirrors `live_sessions.location`'s VARCHAR(200).
pub const SESSION_LOCATION_MAX_LENGTH: usize = 200;
/// Mirrors `live_sessions.description`'s VARCHAR(2000).
pub const SESSION_DESCRIPTION_MAX_LENGTH: usize = 2000;
/// Mirrors the VARCHAR(120) of an agenda item's title, a checklist item's
/// label and a resource's title.
pub const SESSION_ITEM_MAX_LENGTH: usize = 120;
/// Mirrors `live_session_breakouts.name`'s VARCHAR(80).
pub const BREAKOUT_NAME_MAX_LENGTH: usize = 80;
/// A resource link's longest URL.
pub const RESOURCE_URL_MAX_LENGTH: usize = 2048;
/// The most agenda items, checklist items, resources or breakouts a session
/// is scheduled with — each.
pub const MAX_SESSION_ITEMS: usize = 20;
/// Mirrors `live_session_agenda_items_minutes_valid`.
pub const AGENDA_MINUTES: std::ops::RangeInclusive<i16> = 1..=480;
/// Mirrors `live_sessions_capacity_valid`.
pub const SESSION_CAPACITY: std::ops::RangeInclusive<i32> = 1..=500;

/// One agenda item, as the wizard sends it.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ScheduleAgendaItem {
    pub title: String,
    pub minutes: i16,
}

/// One resource link, as the wizard sends it.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ScheduleResource {
    pub title: String,
    pub url: String,
}

/// One breakout group, as the wizard dealt it: its members (enrolment ids),
/// its facilitator, and the homegroup it was built on, if any.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ScheduleBreakout {
    pub name: String,
    #[serde(default)]
    pub homegroup_id: Option<Uuid>,
    #[serde(default)]
    pub facilitator_id: Option<Uuid>,
    #[serde(default)]
    pub members: Vec<Uuid>,
}

/// What Schedule Live Session publishes — the wizard's five steps at once.
///
/// The session is for one of the caller's cohorts (`cohort`, its slug): all of
/// it (`open_to_all`), or the learners in `participants` (enrolment ids). The
/// date and times are wall-clock, in `timezone` (IANA).
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ScheduleSessionRequest {
    /// Minted by the browser per wizard run; a publish retried with it
    /// returns the session it made rather than making another.
    pub submission_key: Uuid,
    pub cohort: String,
    pub title: String,
    pub date: NaiveDate,
    pub start_time: NaiveTime,
    pub end_time: NaiveTime,
    pub timezone: String,
    #[serde(default)]
    pub location: String,
    #[serde(default)]
    pub capacity: Option<i32>,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub agenda: Vec<ScheduleAgendaItem>,
    /// "After Session Checklist" labels, in order.
    #[serde(default)]
    pub checklist: Vec<String>,
    pub open_to_all: bool,
    #[serde(default)]
    pub participants: Vec<Uuid>,
    #[serde(default)]
    pub breakouts: Vec<ScheduleBreakout>,
    #[serde(default)]
    pub resources: Vec<ScheduleResource>,
}

/// The session just scheduled.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ScheduledSessionResponse {
    pub id: Uuid,
}

/// A learner Schedule Live Session can choose, with their homegroup.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SchedulingLearnerResponse {
    pub enrolment_id: Uuid,
    pub name: String,
    pub group_id: Option<Uuid>,
    pub group_name: Option<String>,
}

/// One of the cohort's Active faculty — who can facilitate a breakout.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SchedulingFacultyResponse {
    pub user_id: Uuid,
    pub name: String,
}

/// One of the cohort's homegroups.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SchedulingHomegroupResponse {
    pub id: Uuid,
    pub name: String,
}

/// What Schedule Live Session needs of a cohort, in one read: its learners
/// (all of them — the roster endpoint is paged), Active faculty and homegroups,
/// each alphabetical.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SchedulingOptionsResponse {
    pub learners: Vec<SchedulingLearnerResponse>,
    pub faculty: Vec<SchedulingFacultyResponse>,
    pub homegroups: Vec<SchedulingHomegroupResponse>,
}

/// Why a schedule was refused (a 422), by the part of the wizard it names.
#[derive(Debug, PartialEq, Eq)]
pub enum ScheduleError {
    Title,
    Times,
    Timezone,
    Location,
    Capacity,
    Description,
    Agenda,
    Checklist,
    Resources,
    Breakouts,
    Participants,
    Members,
}

/// An http(s) URL with a host and no whitespace — what a resource link must
/// be to be opened from the page. The scheme is matched case-insensitively,
/// as browsers do; the host is what precedes the first `/`, `?` or `#`, after
/// any `user@` and before any `:port`, and must be a name or address.
fn is_web_url(url: &str) -> bool {
    if url.chars().any(char::is_whitespace) {
        return false;
    }
    let lower = url.to_ascii_lowercase();
    let Some(rest) = ["https://", "http://"]
        .iter()
        .find_map(|scheme| lower.strip_prefix(scheme))
    else {
        return false;
    };
    let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
    let host_port = authority.rsplit('@').next().unwrap_or("");
    let host = if host_port.starts_with('[') {
        // An IPv6 literal: everything up to the closing bracket.
        host_port.split_inclusive(']').next().unwrap_or("")
    } else {
        host_port.split(':').next().unwrap_or("")
    };
    !host.is_empty()
        && host
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '[' | ']' | ':' | '_'))
        && host.chars().any(|c| c.is_ascii_alphanumeric())
}

/// `1..=max` characters once trimmed.
fn fits(text: &str, max: usize) -> bool {
    (1..=max).contains(&text.chars().count())
}

/// Trims the request's text in place, then checks its shape: every length and
/// count, the times, the links, and the audience — members distinct across
/// groups and, for a session not open to all, among its participants.
///
/// What needs the database — the caller's cohort, the date within it, a start
/// still to come, the zone, every learner, facilitator and homegroup being the
/// cohort's — is the handler's, under its lock.
pub fn validate_schedule(req: &mut ScheduleSessionRequest) -> Result<(), ScheduleError> {
    req.title = req.title.trim().to_owned();
    req.timezone = req.timezone.trim().to_owned();
    req.location = req.location.trim().to_owned();
    req.description = req.description.trim().to_owned();
    for item in &mut req.agenda {
        item.title = item.title.trim().to_owned();
    }
    for label in &mut req.checklist {
        *label = label.trim().to_owned();
    }
    for resource in &mut req.resources {
        resource.title = resource.title.trim().to_owned();
        resource.url = resource.url.trim().to_owned();
    }
    for breakout in &mut req.breakouts {
        breakout.name = breakout.name.trim().to_owned();
    }

    if !fits(&req.title, SESSION_TITLE_MAX_LENGTH) {
        return Err(ScheduleError::Title);
    }
    if req.end_time <= req.start_time {
        return Err(ScheduleError::Times);
    }
    if !fits(&req.timezone, TIMEZONE_MAX_LENGTH) {
        return Err(ScheduleError::Timezone);
    }
    if req.location.chars().count() > SESSION_LOCATION_MAX_LENGTH {
        return Err(ScheduleError::Location);
    }
    if req.capacity.is_some_and(|c| !SESSION_CAPACITY.contains(&c)) {
        return Err(ScheduleError::Capacity);
    }
    if req.description.chars().count() > SESSION_DESCRIPTION_MAX_LENGTH {
        return Err(ScheduleError::Description);
    }
    if req.agenda.len() > MAX_SESSION_ITEMS
        || req.agenda.iter().any(|item| {
            !fits(&item.title, SESSION_ITEM_MAX_LENGTH) || !AGENDA_MINUTES.contains(&item.minutes)
        })
    {
        return Err(ScheduleError::Agenda);
    }
    if req.checklist.len() > MAX_SESSION_ITEMS
        || req
            .checklist
            .iter()
            .any(|label| !fits(label, SESSION_ITEM_MAX_LENGTH))
    {
        return Err(ScheduleError::Checklist);
    }
    if req.resources.len() > MAX_SESSION_ITEMS
        || req.resources.iter().any(|resource| {
            !fits(&resource.title, SESSION_ITEM_MAX_LENGTH)
                || resource.url.chars().count() > RESOURCE_URL_MAX_LENGTH
                || !is_web_url(&resource.url)
        })
    {
        return Err(ScheduleError::Resources);
    }

    let names: HashSet<String> = req
        .breakouts
        .iter()
        .map(|b| b.name.to_lowercase())
        .collect();
    if req.breakouts.len() > MAX_SESSION_ITEMS
        || req
            .breakouts
            .iter()
            .any(|b| !fits(&b.name, BREAKOUT_NAME_MAX_LENGTH))
        || names.len() != req.breakouts.len()
    {
        return Err(ScheduleError::Breakouts);
    }

    let participants: HashSet<Uuid> = req.participants.iter().copied().collect();
    if req.open_to_all {
        if !req.participants.is_empty() {
            return Err(ScheduleError::Participants);
        }
    } else if req.participants.is_empty()
        || req.participants.len() > MAX_MARKS
        || participants.len() != req.participants.len()
    {
        return Err(ScheduleError::Participants);
    }

    let dealt = req.breakouts.iter().map(|b| b.members.len()).sum::<usize>();
    let members: HashSet<Uuid> = req
        .breakouts
        .iter()
        .flat_map(|b| b.members.iter().copied())
        .collect();
    if dealt > MAX_MARKS
        || members.len() != dealt
        || (!req.open_to_all && !members.is_subset(&participants))
    {
        return Err(ScheduleError::Members);
    }
    Ok(())
}

/// A week's attendance: present marks over every place in the week's sessions
/// that have a register — each session's `places` being its audience, which
/// may be part of the cohort. `None` when there are no places: no register
/// that week, or registers with nobody to mark.
pub fn week_percent(present: i64, places: i64) -> Option<i32> {
    if places == 0 {
        return None;
    }
    Some(percent(present, places))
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
        assert_eq!(week_percent(34, 40), Some(85));
        // A whole-cohort session (20) and one for 5 of them: 22 of 25.
        assert_eq!(week_percent(22, 25), Some(88));
        assert_eq!(week_percent(0, 20), Some(0));
    }

    #[test]
    fn week_percent_is_none_without_places() {
        assert_eq!(week_percent(0, 0), None);
    }

    fn uuid(n: u128) -> Uuid {
        Uuid::from_u128(n)
    }

    /// What the wizard sends for a full session, as JSON — the wire shape.
    fn schedule() -> ScheduleSessionRequest {
        serde_json::from_str(
            r#"{"submissionKey":"00000000-0000-0000-0000-0000000000aa",
                "cohort":"os-cohort-1","title":"  Week 9 Live Session  ","date":"2026-12-29",
                "startTime":"17:00:00","endTime":"18:30:00","timezone":"Africa/Lagos",
                "location":"https://meet.google.com/abc","capacity":25,"description":"",
                "agenda":[{"title":"Recap","minutes":10}],"checklist":["Upload recording"],
                "openToAll":false,
                "participants":["00000000-0000-0000-0000-000000000001",
                                "00000000-0000-0000-0000-000000000002"],
                "breakouts":[{"name":"Homegroup A","members":["00000000-0000-0000-0000-000000000001"]},
                             {"name":"Homegroup B","homegroupId":null,"facilitatorId":null,
                              "members":["00000000-0000-0000-0000-000000000002"]}],
                "resources":[{"title":"github.com/x","url":"https://github.com/x"}]}"#,
        )
        .unwrap()
    }

    #[test]
    fn a_full_schedule_passes_and_is_trimmed() {
        let mut req = schedule();
        assert_eq!(validate_schedule(&mut req), Ok(()));
        assert_eq!(req.title, "Week 9 Live Session");
    }

    #[test]
    fn hh_mm_times_parse_too() {
        let req: ScheduleSessionRequest = serde_json::from_str(
            r#"{"submissionKey":"00000000-0000-0000-0000-0000000000aa","cohort":"c",
                "title":"t","date":"2026-12-29","startTime":"17:00",
                "endTime":"18:30","timezone":"UTC","openToAll":true}"#,
        )
        .unwrap();
        assert_eq!(req.start_time, NaiveTime::from_hms_opt(17, 0, 0).unwrap());
    }

    #[test]
    fn schedule_refuses_each_bad_part() {
        type Spoil = fn(&mut ScheduleSessionRequest);
        let cases: [(Spoil, ScheduleError); 14] = [
            (|r| r.title = "   ".into(), ScheduleError::Title),
            (|r| r.end_time = r.start_time, ScheduleError::Times),
            (|r| r.timezone = String::new(), ScheduleError::Timezone),
            (|r| r.capacity = Some(0), ScheduleError::Capacity),
            (|r| r.agenda[0].minutes = 0, ScheduleError::Agenda),
            (|r| r.checklist.push(" ".into()), ScheduleError::Checklist),
            (
                |r| r.resources[0].url = "javascript:alert(1)".into(),
                ScheduleError::Resources,
            ),
            (
                |r| r.resources[0].url = "https://".into(),
                ScheduleError::Resources,
            ),
            (
                |r| r.breakouts[1].name = "homegroup a".into(),
                ScheduleError::Breakouts,
            ),
            (|r| r.participants.clear(), ScheduleError::Participants),
            (
                |r| r.participants.push(uuid(1)),
                ScheduleError::Participants,
            ),
            (|r| r.open_to_all = true, ScheduleError::Participants),
            (
                |r| r.breakouts[1].members.push(uuid(1)),
                ScheduleError::Members,
            ),
            (
                |r| r.breakouts[0].members.push(uuid(9)),
                ScheduleError::Members,
            ),
        ];
        for (spoil, error) in cases {
            let mut req = schedule();
            spoil(&mut req);
            assert_eq!(validate_schedule(&mut req), Err(error));
        }
    }

    #[test]
    fn open_to_all_members_need_no_participants() {
        let mut req = schedule();
        req.open_to_all = true;
        req.participants.clear();
        req.breakouts[0].members.push(uuid(9));
        assert_eq!(validate_schedule(&mut req), Ok(()));
    }

    #[test]
    fn web_urls_need_a_host() {
        for ok in [
            "https://github.com/x",
            "http://example.com",
            "HTTPS://GitHub.com/x",
            "https://user@example.com:8080/a?b#c",
            "https://[::1]:3000/",
            "https://192.168.0.1",
        ] {
            assert!(is_web_url(ok), "{ok}");
        }
        for bad in [
            "https:///x",
            "https://?x",
            "https://#x",
            "https://:80/x",
            "https://user@/x",
            "https://...",
            "ftp://example.com",
            "https://exa mple.com",
            "javascript:alert(1)",
        ] {
            assert!(!is_web_url(bad), "{bad}");
        }
    }
}
