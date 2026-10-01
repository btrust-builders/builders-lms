/// `(page, total_pages)` for a list of `total` rows shown `size` at a time.
///
/// The clamp is the server's job because only the server knows the total: the
/// requested page is pulled into `1..=total_pages`, so `?page=999` serves the
/// last page rather than an empty one, and an empty list is still one page.
/// Both paged lists — the pathway roster and the user directory — echo the
/// page this returns.
///
/// One function because the two used to compute it two ways (float `ceil`
/// and integer round-up) and a third paged list would have made a third.
pub fn page_window(total: i64, requested: Option<i64>, size: i64) -> (i64, i64) {
    let total_pages = ((total + size - 1) / size).max(1);
    (requested.unwrap_or(1).clamp(1, total_pages), total_pages)
}

#[cfg(test)]
mod tests {
    use super::page_window;

    #[test]
    fn clamps_into_range_and_never_reports_zero_pages() {
        assert_eq!(page_window(0, None, 10), (1, 1));
        assert_eq!(page_window(10, Some(2), 10), (1, 1));
        assert_eq!(page_window(11, Some(2), 10), (2, 2));
        assert_eq!(page_window(34, Some(999), 10), (4, 4));
        assert_eq!(page_window(34, Some(0), 10), (1, 4));
        assert_eq!(page_window(34, Some(-3), 10), (1, 4));
    }
}
