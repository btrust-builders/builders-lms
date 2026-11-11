//! Assignments, learners' submissions and their review, as the faculty
//! Submissions section reads and writes them.
//!
//! Weeks travel as `weekNumber`, the 1-based ordinal of the week in its
//! pathway's curriculum. The label ("W.03") is derived from it by the
//! frontend's `weekLabel`, as on the curriculum pages — never sent.

use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::models::enrolment::{LearnerResponse, ProfileCohortResponse};

/// Mirrors `submissions_status_valid`.
pub const SUBMISSION_STATUSES: [&str; 4] = ["pending", "reviewed", "resubmit", "locked"];
pub const STATUS_PENDING: &str = "pending";

/// Mirrors `assignments_type_valid`.
pub const SUBMISSION_TYPES: [&str; 3] = ["written", "github", "link"];

/// The top of every criterion's 1–5 scale (`submission_scores_score_valid`).
pub const MAX_CRITERION_SCORE: i16 = 5;

/// Rows per page on the Submission Queue.
pub const SUBMISSIONS_PAGE_SIZE: i64 = 10;

/// How many of the oldest pending submissions the overview's queue carries.
pub const OVERVIEW_QUEUE_SIZE: i64 = 5;

/// Mirrors `submission_messages.body`.
pub const FEEDBACK_MAX_LENGTH: usize = 4000;

/// Who wrote a thread message (`submission_messages_role_valid`).
pub const AUTHOR_FACULTY: &str = "faculty";
pub const AUTHOR_LEARNER: &str = "learner";

/// The learner on a queue row.
///
/// No avatar: `users` has no picture, and the table draws initials from
/// `name`, as every roster does.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionLearnerResponse {
    pub name: String,
    pub email: String,
    /// ISO 3166-1 alpha-2, or empty — as `LearnerResponse.countryCode`.
    pub country_code: String,
}

/// One row of the Submission Queue, and of the overview's queue.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionRow {
    pub id: Uuid,
    pub learner: SubmissionLearnerResponse,
    pub assignment_title: String,
    pub week_number: i32,
    pub submission_type: String,
    pub submitted_at: DateTime<Utc>,
    pub status: String,
}

/// The learner `?enrolment=` narrows the queue to — named on the page
/// ("Showing Ada's submissions").
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionPageLearnerResponse {
    pub enrolment_id: Uuid,
    pub name: String,
}

/// A page of the Submission Queue — `page` is the clamped page, as on every
/// paged list (`page_window`).
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionPageResponse {
    pub rows: Vec<SubmissionRow>,
    pub total: i32,
    pub total_pages: i32,
    pub page: i32,
    /// Set when `?enrolment=` names an enrolment in scope; `None` otherwise —
    /// one outside the caller's cohorts simply matches no rows.
    pub learner: Option<SubmissionPageLearnerResponse>,
}

/// One cohort's pending figures — the dashboard's cohort card.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionsCohortPendingResponse {
    pub cohort_slug: String,
    pub pending_count: i32,
    /// `None` with nothing pending.
    pub oldest_pending_at: Option<DateTime<Utc>>,
}

/// The four tiles and the review queue — the list page, the dashboard and the
/// cohort Submissions tab all read this.
///
/// "This week" is the last 7 days, not the calendar week.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionsOverviewResponse {
    pub pending_count: i32,
    /// When the oldest pending submission came in; `None` with nothing
    /// pending. The page renders its age.
    pub oldest_pending_at: Option<DateTime<Utc>>,
    /// Reviews (any decision) made in the last 7 days.
    pub reviewed_this_week: i32,
    /// How many distinct assignments those reviews covered.
    pub reviewed_assignments_this_week: i32,
    /// Submissions returned for resubmission that the learner has not yet
    /// answered with a later attempt — "Awaiting learner".
    pub resubmit_count: i32,
    /// Mean hours from submission to review over reviews in the last 30 days,
    /// to one decimal; `None` when there were none.
    pub average_turnaround_hours: Option<f64>,
    /// The `OVERVIEW_QUEUE_SIZE` oldest pending submissions, oldest first.
    pub queue: Vec<SubmissionRow>,
    /// `pending_count` and `oldest_pending_at` per cohort in scope (every
    /// one, pending or not), oldest cohort first.
    pub by_cohort: Vec<SubmissionsCohortPendingResponse>,
}

/// A homegroup as the review page names and links it.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionGroupResponse {
    pub slug: String,
    pub name: String,
}

/// The assignment a submission answers.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionAssignmentResponse {
    pub id: Uuid,
    pub title: String,
    pub prompt: String,
    pub submission_type: String,
    pub week_number: i32,
    /// The learner's cohort's start date plus the assignment's offset.
    pub due_on: NaiveDate,
    pub max_attempts: i16,
}

/// One rubric criterion with this submission's score, if it has one.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionCriterionResponse {
    pub id: Uuid,
    pub label: String,
    pub score: Option<i16>,
}

#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionLinkResponse {
    pub label: String,
    pub url: String,
}

/// One message in the feedback thread. `authorName` is empty once that
/// account is gone.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionMessageResponse {
    pub id: Uuid,
    pub author_name: String,
    /// `faculty` or `learner`.
    pub author_role: String,
    pub body: String,
    pub created_at: DateTime<Utc>,
}

/// One week of the snapshot's Recent Scores: the mean rubric total of the
/// learner's latest attempt at each scored assignment that week.
#[derive(Debug, PartialEq, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionRecentScoreResponse {
    pub week_number: i32,
    /// Every assignment the learner submitted that week, scored or not.
    pub assignment_titles: Vec<String>,
    /// `None` until one of the week's assignments is fully scored. A mean, so
    /// it can be fractional.
    pub average: Option<f64>,
    /// The largest rubric in the week; each total is scaled to it before
    /// averaging, so rubrics of different sizes still compare.
    pub max: i32,
}

/// One assignment's latest attempt, as `week_scores` folds it.
pub struct AssignmentScore {
    pub week_number: i32,
    pub title: String,
    /// The latest attempt's rubric total, or `None` until every criterion has
    /// a score — a partly scored rubric (a lock with some scores) has no total.
    pub total: Option<i32>,
    /// Criteria × `MAX_CRITERION_SCORE`.
    pub max: i32,
}

/// One submission as the Review Submission page draws it.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct SubmissionDetailResponse {
    pub id: Uuid,
    /// The learner's roster row (the shared roster SELECT), as the Student
    /// profile carries it. `learner.id` is the enrolment id.
    pub learner: LearnerResponse,
    pub cohort: ProfileCohortResponse,
    pub pathway_title: String,
    pub homegroup: Option<SubmissionGroupResponse>,
    pub assignment: SubmissionAssignmentResponse,
    pub attempt: i16,
    pub status: String,
    pub body: String,
    pub submitted_at: DateTime<Utc>,
    pub links: Vec<SubmissionLinkResponse>,
    /// In rubric order.
    pub criteria: Vec<SubmissionCriterionResponse>,
    /// Oldest first.
    pub messages: Vec<SubmissionMessageResponse>,
    /// Empty once the reviewer's account is gone; `None` while pending.
    pub reviewer_name: Option<String>,
    pub reviewed_at: Option<DateTime<Utc>>,
    /// The Learner Snapshot's Recent Scores (its progress is
    /// `learner.progress`): one entry per week the learner submitted in, in
    /// week order.
    pub recent_scores: Vec<SubmissionRecentScoreResponse>,
}

/// The three Return Feedback buttons.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ts_rs::TS)]
#[serde(rename_all = "lowercase")]
#[ts(export)]
pub enum ReviewDecision {
    Complete,
    Resubmit,
    Lock,
}

impl ReviewDecision {
    /// The status the submission moves to.
    pub fn status(self) -> &'static str {
        match self {
            ReviewDecision::Complete => "reviewed",
            ReviewDecision::Resubmit => "resubmit",
            ReviewDecision::Lock => "locked",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReviewScore {
    pub criterion_id: Uuid,
    pub score: i16,
}

/// What Return Feedback sends.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ReviewSubmissionRequest {
    pub decision: ReviewDecision,
    #[serde(default)]
    pub scores: Vec<ReviewScore>,
    #[serde(default)]
    pub feedback: String,
}

/// Why a review was refused (a 422).
#[derive(Debug, PartialEq, Eq)]
pub enum ReviewError {
    /// `complete` without a score for every criterion.
    MissingScore,
    ScoreOutOfRange,
    /// A score for a criterion that is not on this assignment's rubric.
    UnknownCriterion,
    DuplicateCriterion,
    /// `resubmit` without feedback.
    FeedbackRequired,
    FeedbackTooLong,
    /// `resubmit` on the last allowed attempt.
    NoAttemptsLeft,
}

/// The review rules, in one place:
///
/// - every score must be 1–`MAX_CRITERION_SCORE`, for a criterion of this
///   rubric, at most once — whatever the decision, because scores sent with
///   `resubmit` or `lock` are saved too;
/// - feedback is at most `FEEDBACK_MAX_LENGTH` characters;
/// - `complete` needs every criterion scored;
/// - `resubmit` needs feedback and an attempt left (`attempt < max_attempts`);
/// - `lock` needs nothing more.
///
/// Returns the trimmed feedback (empty means no thread message); the scores
/// and the decision are written as sent.
pub fn validate_review<'a>(
    req: &'a ReviewSubmissionRequest,
    criteria: &[Uuid],
    attempt: i16,
    max_attempts: i16,
) -> Result<&'a str, ReviewError> {
    let feedback = req.feedback.trim();
    if feedback.chars().count() > FEEDBACK_MAX_LENGTH {
        return Err(ReviewError::FeedbackTooLong);
    }

    let mut seen: Vec<Uuid> = Vec::with_capacity(req.scores.len());
    for score in &req.scores {
        if !criteria.contains(&score.criterion_id) {
            return Err(ReviewError::UnknownCriterion);
        }
        if seen.contains(&score.criterion_id) {
            return Err(ReviewError::DuplicateCriterion);
        }
        if !(1..=MAX_CRITERION_SCORE).contains(&score.score) {
            return Err(ReviewError::ScoreOutOfRange);
        }
        seen.push(score.criterion_id);
    }

    match req.decision {
        ReviewDecision::Complete if seen.len() < criteria.len() => {
            return Err(ReviewError::MissingScore);
        }
        ReviewDecision::Resubmit if feedback.is_empty() => {
            return Err(ReviewError::FeedbackRequired);
        }
        ReviewDecision::Resubmit if attempt >= max_attempts => {
            return Err(ReviewError::NoAttemptsLeft);
        }
        _ => {}
    }

    Ok(feedback)
}

/// Folds assignment scores (already in week order) into one entry per week —
/// the comp draws one Recent Scores tile per week.
pub fn week_scores(scores: Vec<AssignmentScore>) -> Vec<SubmissionRecentScoreResponse> {
    let mut weeks: Vec<(SubmissionRecentScoreResponse, Vec<(i32, i32)>)> = Vec::new();
    for score in scores {
        if weeks
            .last()
            .is_none_or(|(week, _)| week.week_number != score.week_number)
        {
            weeks.push((
                SubmissionRecentScoreResponse {
                    week_number: score.week_number,
                    assignment_titles: Vec::new(),
                    average: None,
                    max: 0,
                },
                Vec::new(),
            ));
        }
        let Some((week, scored)) = weeks.last_mut() else {
            continue;
        };
        week.assignment_titles.push(score.title);
        week.max = week.max.max(score.max);
        if let Some(total) = score.total.filter(|_| score.max > 0) {
            scored.push((total, score.max));
        }
    }
    weeks
        .into_iter()
        .map(|(week, scored)| {
            let average = (!scored.is_empty()).then(|| {
                let sum: f64 = scored
                    .iter()
                    .map(|&(total, max)| f64::from(total) * f64::from(week.max) / f64::from(max))
                    .sum();
                sum / scored.len() as f64
            });
            SubmissionRecentScoreResponse { average, ..week }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rubric() -> Vec<Uuid> {
        (0..4).map(|_| Uuid::new_v4()).collect()
    }

    fn request(
        decision: ReviewDecision,
        criteria: &[Uuid],
        scores: &[i16],
        feedback: &str,
    ) -> ReviewSubmissionRequest {
        ReviewSubmissionRequest {
            decision,
            scores: criteria
                .iter()
                .zip(scores)
                .map(|(&criterion_id, &score)| ReviewScore {
                    criterion_id,
                    score,
                })
                .collect(),
            feedback: feedback.to_string(),
        }
    }

    use ReviewDecision::{Complete, Lock, Resubmit};

    #[test]
    fn complete_needs_every_criterion_scored() {
        let c = rubric();
        let full = request(Complete, &c, &[5, 4, 3, 2], "");
        assert_eq!(validate_review(&full, &c, 1, 2), Ok(""));

        let partial = request(Complete, &c, &[5, 4, 3], "Nice");
        assert_eq!(
            validate_review(&partial, &c, 1, 2),
            Err(ReviewError::MissingScore)
        );
        let none = request(Complete, &c, &[], "Nice");
        assert_eq!(
            validate_review(&none, &c, 1, 2),
            Err(ReviewError::MissingScore)
        );
        // Complete is allowed on the last attempt.
        assert!(validate_review(&full, &c, 2, 2).is_ok());
    }

    #[test]
    fn resubmit_needs_feedback_and_an_attempt_left() {
        let c = rubric();
        let ok = request(Resubmit, &c, &[], "  Add a worked example.  ");
        assert_eq!(validate_review(&ok, &c, 1, 2), Ok("Add a worked example."));
        // Missing scores are fine on a resubmit, and partial ones accepted.
        let partial = request(Resubmit, &c, &[3, 2], "Try again");
        assert_eq!(validate_review(&partial, &c, 1, 2), Ok("Try again"));

        let blank = request(Resubmit, &c, &[], "   ");
        assert_eq!(
            validate_review(&blank, &c, 1, 2),
            Err(ReviewError::FeedbackRequired)
        );
        assert_eq!(
            validate_review(&ok, &c, 2, 2),
            Err(ReviewError::NoAttemptsLeft)
        );
        assert_eq!(
            validate_review(&ok, &c, 1, 1),
            Err(ReviewError::NoAttemptsLeft)
        );
    }

    #[test]
    fn lock_needs_nothing_but_still_checks_what_is_sent() {
        let c = rubric();
        let bare = request(Lock, &c, &[], "");
        assert_eq!(validate_review(&bare, &c, 2, 2), Ok(""));

        let bad = request(Lock, &c, &[6], "");
        assert_eq!(
            validate_review(&bad, &c, 1, 2),
            Err(ReviewError::ScoreOutOfRange)
        );
    }

    #[test]
    fn scores_must_be_in_range_on_this_rubric_and_once_each() {
        let c = rubric();
        for decision in [Complete, Resubmit, Lock] {
            for out in [0, 6, -1] {
                let req = request(decision, &c, &[out, 4, 4, 4], "Feedback");
                assert_eq!(
                    validate_review(&req, &c, 1, 2),
                    Err(ReviewError::ScoreOutOfRange),
                    "{decision:?} with {out}"
                );
            }

            let mut foreign = request(decision, &c, &[4, 4, 4, 4], "Feedback");
            foreign.scores[0].criterion_id = Uuid::new_v4();
            assert_eq!(
                validate_review(&foreign, &c, 1, 2),
                Err(ReviewError::UnknownCriterion),
                "{decision:?}"
            );

            let mut twice = request(decision, &c, &[4, 4, 4, 4], "Feedback");
            twice.scores[1].criterion_id = c[0];
            assert_eq!(
                validate_review(&twice, &c, 1, 2),
                Err(ReviewError::DuplicateCriterion),
                "{decision:?}"
            );
        }
    }

    #[test]
    fn feedback_is_trimmed_and_capped_in_characters() {
        let c = rubric();
        let at_cap = request(Lock, &c, &[], &"é".repeat(FEEDBACK_MAX_LENGTH));
        assert!(validate_review(&at_cap, &c, 1, 2).is_ok());
        for decision in [Complete, Resubmit, Lock] {
            let long = request(
                decision,
                &c,
                &[4, 4, 4, 4],
                &"a".repeat(FEEDBACK_MAX_LENGTH + 1),
            );
            assert_eq!(
                validate_review(&long, &c, 1, 2),
                Err(ReviewError::FeedbackTooLong),
                "{decision:?}"
            );
        }
    }

    #[test]
    fn decisions_map_to_statuses() {
        assert_eq!(Complete.status(), "reviewed");
        assert_eq!(Resubmit.status(), "resubmit");
        assert_eq!(Lock.status(), "locked");
    }

    fn assignment(week_number: i32, title: &str, total: Option<i32>, max: i32) -> AssignmentScore {
        AssignmentScore {
            week_number,
            title: title.to_owned(),
            total,
            max,
        }
    }

    #[test]
    fn week_scores_average_each_week() {
        let weeks = week_scores(vec![
            assignment(1, "Gameplan", Some(17), 20),
            assignment(2, "RPC", Some(18), 20),
            assignment(2, "Merkle", Some(17), 20),
            assignment(2, "PoW", None, 20),
            assignment(3, "Block", None, 20),
        ]);
        assert_eq!(weeks.len(), 3);
        assert_eq!(weeks[0].average, Some(17.0));
        assert_eq!(weeks[1].assignment_titles, ["RPC", "Merkle", "PoW"]);
        // The unscored PoW is left out of the mean, not counted as zero.
        assert_eq!(weeks[1].average, Some(17.5));
        assert_eq!(weeks[2].average, None);
        assert_eq!(weeks[2].max, 20);
    }

    #[test]
    fn week_scores_scale_to_the_largest_rubric() {
        let weeks = week_scores(vec![
            assignment(1, "Four criteria", Some(20), 20),
            assignment(1, "Three criteria", Some(15), 15),
        ]);
        assert_eq!(weeks[0].max, 20);
        assert_eq!(weeks[0].average, Some(20.0));
    }
}
