use serde::{Deserialize, Serialize};

/// The closed vocabularies, at the top of the model file the way `ROLE_*` sit
/// at the top of `user.rs`. Each mirrors a CHECK in the schema and an
/// `as const` array in `apps/frontend/lib/validation/pathway-options.ts`. The
/// Rust copy exists only so a bad value is a 400 here rather than a 23514
/// surfaced as a 500.
pub const PATHWAY_LEVELS: [&str; 5] = [
    "Beginner",
    "Intermediate",
    "Int./Adv.",
    "Advanced",
    "All Levels",
];

pub const STATUS_PUBLISHED: &str = "Published";
pub const STATUS_DRAFT: &str = "Draft";
pub const STATUS_ARCHIVED: &str = "Archived";

/// The whole status vocabulary, built FROM the constants above rather than
/// restated, so `update_pathway`'s validator and the seeder's literals cannot
/// disagree about a spelling (lesson 56). Mirrors `pathways_status_valid` and
/// `PATHWAY_STATUSES` in `lib/validation/pathway-options.ts`.
pub const PATHWAY_STATUSES: [&str; 3] = [STATUS_PUBLISHED, STATUS_DRAFT, STATUS_ARCHIVED];

pub const MODE_LIVE_COHORT: &str = "live-cohort";
pub const MODE_SELF_PACED: &str = "self-paced";

/// The engagement-mode vocabulary for the whole crate — `handlers::auth`
/// validates `users.engagement_mode` against this too, rather than keeping its
/// own copy. It mirrors two CHECKs, `users_engagement_mode_valid` and
/// `pathways_modes_valid`, which are two columns stating one vocabulary; the
/// Rust side must be one list or the two validators drift and a bad value
/// becomes a 23514 surfaced as a 500 instead of a 400.
///
/// Order matters: `create_pathway` rebuilds a submitted array in this order, so
/// two pathways offering the same modes store them identically.
pub const ENGAGEMENT_MODES: [&str; 2] = [MODE_LIVE_COHORT, MODE_SELF_PACED];

/// A pathway may not take the Create wizard's own URL segment as a slug — it
/// would shadow `/admin/pathways/new` and be permanently unreachable. Here
/// rather than in a CHECK because the reserved set is a property of the
/// frontend's routes: a `CHECK (slug <> 'new')` would make renaming a route a
/// database migration. Treated as *taken* rather than as an error, so a pathway
/// titled "New" gets `new-2` — matching `uniqueSlug`'s `taken` predicate.
pub const RESERVED_SLUGS: [&str; 1] = ["new"];

/// Mirror the column widths and the `createPathwaySchema` bounds, the same
/// contract as `PROFILE_FIELD_MAX_LENGTH` in `handlers::auth`.
pub const SLUG_MAX_LENGTH: usize = 60;
pub const TITLE_MAX_LENGTH: usize = 80;
pub const DESCRIPTION_MAX_LENGTH: usize = 100;
pub const MIN_DURATION_WEEKS: i32 = 1;
pub const MAX_DURATION_WEEKS: i32 = 52;

/// How many slugs to try before giving up: `base`, `base-2` … `base-10`.
/// `uniqueSlug` goes to 99 then a uuid; ten is plenty for a hand-curated
/// catalogue and bounds the worst case at ten round trips.
///
/// Named for the attempt count rather than the suffix because the suffix is
/// offset by one — the docs said "base-9" and "nine round trips" while the
/// code did ten, and the name is what made that easy to get wrong.
pub const SLUG_MAX_ATTEMPTS: u32 = 10;

/// One card in the Academy Pathways grid — the API shape of `Pathway` in
/// `apps/frontend/lib/types/pathways.ts`.
///
/// No `id`. The slug IS the primary key; `Pathway.id` is a fixture artifact
/// (its `option()` helper sets `id: slug`) and the frontend mapper fills it
/// from `slug`.
///
/// `weeks` is the DECLARED DURATION, not the curriculum length — the column is
/// `duration_weeks` and the queries alias it, so the wire name matches what the
/// card renders.
///
/// `level`, `status` and `modes` are plain strings, the way `UserResponse.roles`
/// is. They are constrained by CHECKs and by the constants above; the frontend
/// narrows them back to its unions in `lib/api/pathways.ts`.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PathwayResponse {
    pub slug: String,
    pub title: String,
    pub description: String,
    pub level: String,
    pub status: String,
    pub weeks: i32,
    pub modes: Vec<String>,
    pub cover_url: Option<String>,
}

/// The three alert tiles above the tabs, for one engagement mode.
///
/// Every one is counted from `enrolments`. The fixture had 64 / 41 / 320 as
/// literals over a twenty-row roster; these are 8 / 41 / 0 because that is
/// what the rows say.
///
/// `avg_completion_days` is a MEDIAN, which is what the tile's own caption
/// says — "days (median)". A mean would be dragged by one learner who
/// finished a year late. Null when nobody has completed, rather than 0: zero
/// days to complete is a claim, and "no data" is not.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ModeStatsResponse {
    pub mode: String,
    pub dropout_risk: i32,
    pub avg_completion_days: Option<i32>,
    pub graduated: i32,
}

/// One pathway plus the figures its detail header renders.
///
/// The counts are computed from `enrolments`, not stored. The fixture carried
/// hardcoded ones — 625 total against a 7-row roster — and a stat column that
/// contradicts its own rows is worse than no column.
///
/// `stats_by_mode` is here rather than on the Overview response because the
/// three tiles render on ALL THREE tabs — they sit above the tab strip — so
/// hanging them off the Overview payload would make the Curriculum and
/// Learners tabs fetch an overview they do not draw.
///
/// One entry per mode the pathway OFFERS, zero-filled server-side for a mode
/// nobody is enrolled in. A list rather than a map: ts-rs emits a
/// `Record<string, T>` for a HashMap, which loses the "only these two values"
/// guarantee the frontend then has to re-establish anyway.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PathwayDetailResponse {
    #[serde(flatten)]
    pub pathway: PathwayResponse,
    pub total_learners: i32,
    pub live_cohort_learners: i32,
    pub self_paced_learners: i32,
    /// `count(completed) / count(*)`, rounded. The same definition
    /// `lib/mock/cohorts.ts` already uses for a cohort, so the two screens
    /// cannot mean different things by one phrase. 0 over an empty roster.
    pub completion_rate: i32,
    pub stats_by_mode: Vec<ModeStatsResponse>,
}

/// What the Create Pathway wizard sends.
///
/// `objectives` is accepted now that `pathways.objectives` exists; the weeks
/// are not, because the wizard POSTs each one to `/weeks` after this returns —
/// it needs the slug, which only this response carries.
///
/// `#[serde(default)]` on `objectives` so a caller that sends none gets an
/// empty array rather than axum's 422, matching `description`.
///
/// No `slug`: the server mints it, because only the database knows what is
/// taken. No `status`: always Draft — the wizard's button says "Create
/// Pathway", not "Publish". No `coverUrl`: always NULL until uploads exist.
///
/// `description` is `Option` + `#[serde(default)]` because the wizard's Brief
/// Description is optional; without both, axum's `Json` extractor rejects a
/// payload missing the key with a 422 before the handler's 400 can run.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CreatePathwayRequest {
    pub title: String,
    #[serde(default)]
    pub description: Option<String>,
    pub level: String,
    pub duration_weeks: i32,
    pub modes: Vec<String>,
    #[serde(default)]
    pub objectives: Vec<String>,
}

/// What the publish controls send.
///
/// Status only. The pathway's other columns are the Create wizard's, and
/// nothing edits them yet; a PATCH that accepts every column before any screen
/// can send one is a surface with no caller. `Option` + `#[serde(default)]`
/// for the same reason `CreatePathwayRequest.description` has them — so a
/// missing key is the handler's 400 and not axum's 422 — and so the struct
/// has room for a second field without every caller changing.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct UpdatePathwayRequest {
    #[serde(default)]
    pub status: Option<String>,
}

/// Slug policy. Here rather than in `handlers::pathways` because these are
/// pure functions over the constants above, and a request handler is not where
/// "what may a slug look like" belongs. Cohorts and groups will want the same
/// rules — `lib/mock/slug.ts` already serves all three on the frontend — at
/// which point these move to `services/slug.rs` and take a max length, a
/// reserved predicate and an attempt cap as parameters. Not generalised yet:
/// one caller.
///
/// Port of `slugify` in `apps/frontend/lib/mock/slug.ts`.
///
/// ONE DELIBERATE DIVERGENCE: the JS version runs `.normalize("NFKD")` and
/// strips combining marks, so "Café" slugifies to "cafe"; std has no NFKD and
/// this is not worth a dependency, so it becomes "caf" here. The two no longer
/// have to agree for pathways — only this one runs now — but `uniqueSlug` still
/// serves cohorts and groups, so do not "unify" them by changing the JS side.
///
/// The output always satisfies the `pathways_slug_format` CHECK.
pub fn slugify(title: &str) -> String {
    let slug = title
        .split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|run| !run.is_empty())
        .map(str::to_ascii_lowercase)
        .collect::<Vec<_>>()
        .join("-");

    // The fallback `addPathway` passed: a title of only emoji or CJK slugifies
    // to nothing, and an empty segment is a different route.
    if slug.is_empty() {
        "pathway".to_string()
    } else {
        slug
    }
}

/// `base` for suffix 0, then `base-2` … `base-10`.
///
/// The base is shortened to make room BEFORE the suffix is appended, which the
/// JS `uniqueSlug` does not do: it truncates to 60 and then appends, producing
/// 62 characters. That never mattered without a column width; `slug
/// VARCHAR(60)` makes it a 22001.
pub fn candidate_slug(base: &str, suffix: u32) -> String {
    if suffix == 0 {
        return truncate_slug(base, SLUG_MAX_LENGTH).to_string();
    }
    let tail = format!("-{}", suffix + 1);
    format!(
        "{}{}",
        truncate_slug(base, SLUG_MAX_LENGTH - tail.len()),
        tail
    )
}

/// Truncate, then re-trim: cutting mid-run can leave a trailing hyphen, which
/// the format CHECK rejects.
///
/// No char-boundary arithmetic: the only caller passes `slugify` output, which
/// emits nothing but ASCII alphanumerics and `-`, so every byte index is a
/// boundary.
fn truncate_slug(slug: &str, max: usize) -> &str {
    slug[..slug.len().min(max)].trim_end_matches('-')
}
