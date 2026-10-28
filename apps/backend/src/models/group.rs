use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// Mirror the CHECKs in `20261002090000_create_cohort_groups.sql` and
/// `apps/frontend/lib/validation/group-options.ts`. A study group is capped at
/// fifty where a cohort takes five hundred.
pub const MIN_GROUP_CAPACITY: i32 = 1;
pub const MAX_GROUP_CAPACITY: i32 = 50;
pub const GROUP_NAME_MAX_LENGTH: usize = 80;
pub const DISCORD_CHANNEL_MAX_LENGTH: usize = 100;

/// The route segment a group slug may not take.
pub const RESERVED_GROUP_SLUGS: [&str; 1] = ["new"];

/// How many members a card's overlapping avatar row draws.
pub const GROUP_AVATARS: i64 = 5;

/// A member as the avatar row draws them.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct GroupMemberRefResponse {
    /// The enrolment id.
    pub id: Uuid,
    pub name: String,
}

/// One group, as the card and the detail header draw it.
///
/// Named `CohortGroup…` because `overview::GroupResponse` is the Breakout
/// Groups card's narrower view of the same rows. `memberCount` is counted from
/// `enrolments.group_id`, never stored; `members` is the first few, for the
/// avatar row.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CohortGroupResponse {
    pub id: Uuid,
    pub slug: String,
    pub name: String,
    pub cohort_id: Uuid,
    pub cohort_slug: String,
    pub cohort_title: String,
    /// For suspend, which goes through the pathway's enrolment endpoint.
    pub pathway_slug: String,
    pub pathway_title: String,
    pub capacity: i32,
    pub discord_channel: Option<String>,
    pub member_count: i32,
    /// The members' mean `progress`, rounded; 0 for an empty group — the
    /// faculty card's "Group progress".
    pub average_progress: i32,
    pub members: Vec<GroupMemberRefResponse>,
    pub created_at: DateTime<Utc>,
}

/// What Create Group sends. `enrolmentIds` must belong to the cohort, and
/// there may be no more of them than `capacity`.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CreateGroupRequest {
    pub cohort_slug: String,
    pub name: String,
    pub capacity: i32,
    #[serde(default)]
    pub discord_channel: Option<String>,
    #[serde(default)]
    pub enrolment_ids: Vec<Uuid>,
}

/// Auto-generate. No `cohortSlug` means every cohort.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AutoGenerateGroupsRequest {
    #[serde(default)]
    pub cohort_slug: Option<String>,
    pub capacity: i32,
    #[serde(default)]
    pub discord_base: Option<String>,
}

/// What auto-generate did. Zero of both is a legitimate answer — everyone was
/// already in a group — and the caller decides how to say so.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AutoGenerateGroupsResponse {
    pub created: i32,
    pub assigned: i32,
    pub cohorts: i32,
}

/// Bijective base 26 — 0 → A, 25 → Z, 26 → AA — so a cohort with more than
/// twenty-six groups keeps getting distinct names.
pub fn group_letter(index: usize) -> String {
    let mut n = index + 1;
    let mut out = Vec::new();
    while n > 0 {
        let rem = (n - 1) % 26;
        out.push((b'A' + rem as u8) as char);
        n = (n - 1) / 26;
    }
    out.iter().rev().collect()
}

/// The name auto-generate gives its `index`-th group.
pub fn group_name(index: usize) -> String {
    format!("Homegroup {}", group_letter(index))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn letters_are_bijective_base_26() {
        assert_eq!(group_letter(0), "A");
        assert_eq!(group_letter(25), "Z");
        assert_eq!(group_letter(26), "AA");
        assert_eq!(group_letter(27), "AB");
        assert_eq!(group_name(4), "Homegroup E");
    }
}
