//! Slug policy for every server-minted slug: pathways, cohorts and groups.
//!
//! Lifted out of `models::pathway` once cohorts needed it, as that module's
//! docblock planned. Every slug column is `VARCHAR(60)` with the same format
//! CHECK (`^[a-z0-9]+(-[a-z0-9]+)*$`), so the length and the attempt cap are
//! shared; what differs per resource is the fallback word and the reserved
//! set, which are parameters.
//!
//! Originally a port of the frontend fixtures' `slugify`, with ONE DELIBERATE
//! DIVERGENCE kept: the JS version ran `.normalize("NFKD")` and stripped
//! combining marks, so "Café" slugified to "cafe"; std has no NFKD and this is
//! not worth a dependency, so it becomes "caf" here.

/// Matches every slug column's `VARCHAR(60)`.
pub const SLUG_MAX_LENGTH: usize = 60;

/// How many slugs to try before giving up: `base`, `base-2` … `base-10`.
/// Ten bounds the worst case at ten round trips; the caller's answer to ten
/// collisions is a 409 and a different title.
pub const SLUG_MAX_ATTEMPTS: u32 = 10;

/// ASCII alphanumeric runs, lowercased, joined by `-`. A title of only emoji
/// or CJK slugifies to nothing, and an empty segment is a different route, so
/// `fallback` stands in. The output always satisfies the slug format CHECK.
pub fn slugify(title: &str, fallback: &str) -> String {
    let slug = title
        .split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|run| !run.is_empty())
        .map(str::to_ascii_lowercase)
        .collect::<Vec<_>>()
        .join("-");

    if slug.is_empty() {
        fallback.to_string()
    } else {
        slug
    }
}

/// The slugs to try, in order, with reserved ones skipped: `base`, then
/// `base-2` … `base-10`.
///
/// A reserved slug is treated as TAKEN rather than as an error, so a cohort
/// titled "History" gets `history-2` instead of a 400. Reserved words are
/// route segments the frontend owns (`new`, `history`); a slug equal to one
/// would shadow that route and be unreachable.
///
/// The base is shortened BEFORE the suffix is appended, so the result fits
/// the column — truncating after appending would produce 62 characters and a
/// 22001.
pub fn candidates(base: &str, reserved: &[&str]) -> Vec<String> {
    (0..SLUG_MAX_ATTEMPTS)
        .map(|suffix| {
            if suffix == 0 {
                truncate(base, SLUG_MAX_LENGTH).to_string()
            } else {
                let tail = format!("-{}", suffix + 1);
                format!("{}{}", truncate(base, SLUG_MAX_LENGTH - tail.len()), tail)
            }
        })
        .filter(|slug| !reserved.contains(&slug.as_str()))
        .collect()
}

/// Truncate, then re-trim: cutting mid-run can leave a trailing hyphen, which
/// the format CHECK rejects. No char-boundary arithmetic: `slugify` emits only
/// ASCII, so every byte index is a boundary.
fn truncate(slug: &str, max: usize) -> &str {
    slug[..slug.len().min(max)].trim_end_matches('-')
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slugify_collapses_runs_and_falls_back() {
        assert_eq!(slugify("MB - Cohort 1", "cohort"), "mb-cohort-1");
        assert_eq!(slugify("  Café!! ", "cohort"), "caf");
        assert_eq!(slugify("🚀", "cohort"), "cohort");
    }

    #[test]
    fn candidates_skip_reserved_and_fit_the_column() {
        assert_eq!(candidates("history", &["history"])[0], "history-2");
        let long = "a".repeat(80);
        assert!(candidates(&long, &[])
            .iter()
            .all(|s| s.len() <= SLUG_MAX_LENGTH));
        assert_eq!(candidates("x", &[]).len(), SLUG_MAX_ATTEMPTS as usize);
        assert!(!candidates("a-".repeat(40).as_str(), &[])[0].ends_with('-'));
    }
}
