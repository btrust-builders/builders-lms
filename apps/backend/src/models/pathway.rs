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

/// One pathway plus the figures its detail header renders.
///
/// The counts are computed from `enrolments`, not stored. The fixture carried
/// hardcoded ones — 625 total against a 7-row roster — and a stat column that
/// contradicts its own rows is worse than no column.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PathwayDetailResponse {
    #[serde(flatten)]
    pub pathway: PathwayResponse,
    pub total_learners: i32,
    pub live_cohort_learners: i32,
    pub self_paced_learners: i32,
}

/// What the Create Pathway wizard sends.
///
/// The COLUMNS ONLY — deliberately not the whole draft. The wizard also
/// collects `objectives` and a `weeks[]` curriculum, and this slice has no
/// table for either. Accepting them here and dropping them would be a lying
/// contract, so the frontend action goes on writing them to its fixture and
/// says so.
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
