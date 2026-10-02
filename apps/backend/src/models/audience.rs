/// The audience picker's six labels (Figma 12489:92444), shared by notices
/// and events. Mirrors the `audience_valid` SQL function in
/// `20261002100000_create_notices_and_events.sql` and `AUDIENCE_LABELS` in
/// `apps/frontend/lib/validation/admin-options.ts`.
pub const AUDIENCE_LABELS: [&str; 6] = [
    "All users",
    "Learner - Live cohort",
    "Learner - Self-paced",
    "Faculty",
    "Mentor",
    "Moderator",
];

/// `audience_valid`, in Rust: at least one label, every label known, and
/// "All users" alone — it already includes everyone.
pub fn valid_audience(audience: &[String]) -> bool {
    !audience.is_empty()
        && audience
            .iter()
            .all(|a| AUDIENCE_LABELS.contains(&a.as_str()))
        && (audience.len() == 1 || !audience.iter().any(|a| a == AUDIENCE_LABELS[0]))
}

#[cfg(test)]
mod tests {
    use super::valid_audience;

    fn labels(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn audience_rules_match_the_check() {
        assert!(valid_audience(&labels(&["All users"])));
        assert!(valid_audience(&labels(&["Faculty", "Mentor"])));
        assert!(!valid_audience(&labels(&[])));
        assert!(!valid_audience(&labels(&["All users", "Faculty"])));
        assert!(!valid_audience(&labels(&["Nobody"])));
    }
}
