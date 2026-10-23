use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use chrono::{Datelike, Days, Months, NaiveDate};
use serde::Deserialize;
use uuid::Uuid;

use crate::handlers::curriculum::db_err;
use crate::middleware::auth::AdminUser;
use crate::models::audience::valid_audience;
use crate::models::event::{
    CreateEventRequest, EventCalendarResponse, EventResponse, EVENT_DESCRIPTION_MAX_LENGTH,
    EVENT_LOCATION_MAX_LENGTH, EVENT_TITLE_MAX_LENGTH, EVENT_TYPES, MAX_EVENT_CAPACITY,
    MIN_EVENT_CAPACITY, UPCOMING_EVENTS,
};
use crate::AppState;

/// `?month=yyyy-mm`, optional. `deny_unknown_fields` so a misrouted call
/// fails loudly — `LearnerQuery`'s reasoning.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct CalendarQuery {
    #[serde(default)]
    pub month: Option<String>,
}

/// Events filtered by an inclusive date range and/or one id, in calendar
/// order — the one SELECT every event read goes through, the optional-filter
/// shape the rosters share. `limit: None` is no limit.
async fn event_rows(
    state: &AppState,
    from: Option<NaiveDate>,
    to: Option<NaiveDate>,
    id: Option<Uuid>,
    limit: Option<i64>,
) -> Result<Vec<EventResponse>, StatusCode> {
    sqlx::query_as!(
        EventResponse,
        r#"SELECT e.id, e.title, e.type AS event_type, e.held_on AS date,
                  e.starts_at AS start_time, e.ends_at AS end_time,
                  e.location, e.capacity, e.audience, e.description,
                  COALESCE(u.name, '') AS "host!"
             FROM events e
             LEFT JOIN users u ON u.id = e.host_id
            WHERE ($1::date IS NULL OR e.held_on >= $1)
              AND ($2::date IS NULL OR e.held_on <= $2)
              AND ($3::uuid IS NULL OR e.id = $3)
         ORDER BY e.held_on, e.starts_at, e.title, e.id
            LIMIT $4"#,
        from,
        to,
        id,
        limit,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// One event by id, or 404.
pub(crate) async fn event_by_id(state: &AppState, id: Uuid) -> Result<EventResponse, StatusCode> {
    event_rows(state, None, None, Some(id), Some(1))
        .await?
        .into_iter()
        .next()
        .ok_or(StatusCode::NOT_FOUND)
}

/// The Notices & Events page's events: the settled month and the Upcoming
/// card, with the arrows' targets and the database's today.
///
/// The server clamps the month, for the reason it clamps `?page=`: the bounds
/// come from the data, so the frontend cannot clamp before asking. "Today" is
/// the database's `current_date`, the one every derived status here uses.
pub async fn event_calendar(
    State(state): State<AppState>,
    _admin: AdminUser,
    Query(query): Query<CalendarQuery>,
) -> Result<Json<EventCalendarResponse>, StatusCode> {
    calendar(&state, query.month.as_deref()).await.map(Json)
}

/// The calendar read behind both gates; `month` is the raw `?month=`.
pub(crate) async fn calendar(
    state: &AppState,
    month: Option<&str>,
) -> Result<EventCalendarResponse, StatusCode> {
    let requested = match month {
        None => None,
        Some(raw) => Some(parse_month(raw).ok_or(StatusCode::BAD_REQUEST)?),
    };

    // The span query already reads every event, so the upcoming total rides on
    // it: `upcoming` below is capped, and a tile counting it needs the real
    // figure, not a guess at the cap.
    let span = sqlx::query!(
        r#"SELECT current_date AS "today!", min(held_on) AS first, max(held_on) AS last,
                  count(*) FILTER (WHERE held_on >= current_date) AS "upcoming_total!"
             FROM events"#
    )
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;

    let window = month_window(requested, span.today, span.first, span.last);
    let month_end = window.month + Months::new(1) - Days::new(1);

    // Independent once the window is known.
    let (events, upcoming) = tokio::try_join!(
        event_rows(state, Some(window.month), Some(month_end), None, None),
        event_rows(state, Some(span.today), None, None, Some(UPCOMING_EVENTS)),
    )?;

    Ok(EventCalendarResponse {
        today: span.today,
        month: month_label(window.month),
        prev_month: window.prev.map(month_label),
        next_month: window.next.map(month_label),
        events,
        upcoming,
        upcoming_total: span.upcoming_total as i32,
    })
}

/// One event, for the view modal. Not limited to any month: the Upcoming
/// card links to events the calendar is not showing.
pub async fn get_event(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(id): Path<Uuid>,
) -> Result<Json<EventResponse>, StatusCode> {
    event_by_id(&state, id).await.map(Json)
}

/// Schedule an event. The scheduling admin hosts it — the dialog has no Host
/// field, and inventing one would be inventing design.
pub async fn create_event(
    State(state): State<AppState>,
    admin: AdminUser,
    Json(req): Json<CreateEventRequest>,
) -> Result<Json<EventResponse>, StatusCode> {
    let title = req.title.trim();
    let location = req.location.trim();
    let description = req.description.trim();

    if title.is_empty()
        || title.chars().count() > EVENT_TITLE_MAX_LENGTH
        || !EVENT_TYPES.contains(&req.event_type.as_str())
        || req.end_time <= req.start_time
        || location.chars().count() > EVENT_LOCATION_MAX_LENGTH
        || description.chars().count() > EVENT_DESCRIPTION_MAX_LENGTH
        || req
            .capacity
            .is_some_and(|c| !(MIN_EVENT_CAPACITY..=MAX_EVENT_CAPACITY).contains(&c))
        || !valid_audience(&req.audience)
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    let id = sqlx::query_scalar!(
        "INSERT INTO events (title, type, held_on, starts_at, ends_at, location, capacity,
                             audience, description, host_id)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           RETURNING id",
        title,
        &req.event_type,
        req.date,
        req.start_time,
        req.end_time,
        location,
        req.capacity,
        &req.audience,
        description,
        admin.id,
    )
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;

    tracing::info!(event = %id, date = %req.date, "event scheduled");
    // Re-read for the host's name, `create_cohort`'s pattern.
    event_by_id(&state, id).await.map(Json)
}

/// `"yyyy-mm"` to the first of that month. Strict on shape: chrono alone would
/// take `2026-9`.
fn parse_month(raw: &str) -> Option<NaiveDate> {
    let bytes = raw.as_bytes();
    if bytes.len() != 7 || bytes[4] != b'-' {
        return None;
    }
    NaiveDate::parse_from_str(&format!("{raw}-01"), "%Y-%m-%d").ok()
}

fn month_label(month: NaiveDate) -> String {
    month.format("%Y-%m").to_string()
}

fn first_of_month(date: NaiveDate) -> NaiveDate {
    date.with_day(1).expect("day 1 exists in every month")
}

/// The month the calendar shows, and where its arrows go.
#[derive(Debug, PartialEq)]
struct MonthWindow {
    month: NaiveDate,
    /// `None` at the window's first month.
    prev: Option<NaiveDate>,
    /// `None` at the window's last month.
    next: Option<NaiveDate>,
}

/// The window runs from a month before the earlier of today and the first
/// event to a month after the later of today and the last: today's month is
/// always reachable even when empty, and "next" from the last busy month
/// lands on an empty one rather than stopping dead. The requested month is
/// clamped into it; no request means today's month. All firsts of months.
fn month_window(
    requested: Option<NaiveDate>,
    today: NaiveDate,
    first: Option<NaiveDate>,
    last: Option<NaiveDate>,
) -> MonthWindow {
    let today = first_of_month(today);
    let min = first.map_or(today, |d| first_of_month(d).min(today)) - Months::new(1);
    let max = last.map_or(today, |d| first_of_month(d).max(today)) + Months::new(1);
    let month = requested.map_or(today, first_of_month).clamp(min, max);
    MonthWindow {
        month,
        prev: (month > min).then(|| month - Months::new(1)),
        next: (month < max).then(|| month + Months::new(1)),
    }
}

#[cfg(test)]
mod tests {
    use super::{month_window, parse_month, MonthWindow};
    use chrono::NaiveDate;

    fn d(s: &str) -> NaiveDate {
        NaiveDate::parse_from_str(s, "%Y-%m-%d").unwrap()
    }

    #[test]
    fn window_spans_the_data_and_today_with_a_month_of_slack() {
        let w = month_window(
            None,
            d("2026-10-02"),
            Some(d("2026-07-01")),
            Some(d("2026-10-14")),
        );
        assert_eq!(
            w,
            MonthWindow {
                month: d("2026-10-01"),
                prev: Some(d("2026-09-01")),
                next: Some(d("2026-11-01")),
            }
        );
    }

    #[test]
    fn requested_month_is_clamped_and_the_arrows_stop_at_the_bounds() {
        let today = d("2026-10-02");
        let (first, last) = (Some(d("2026-07-01")), Some(d("2026-10-14")));
        assert_eq!(
            month_window(Some(d("2026-07-01")), today, first, last).month,
            d("2026-07-01")
        );

        let late = month_window(Some(d("2030-01-01")), today, first, last);
        assert_eq!((late.month, late.next), (d("2026-11-01"), None));

        let early = month_window(Some(d("2020-01-01")), today, first, last);
        assert_eq!((early.month, early.prev), (d("2026-06-01"), None));
    }

    #[test]
    fn no_events_still_reaches_the_current_month() {
        let w = month_window(None, d("2026-01-15"), None, None);
        assert_eq!(
            w,
            MonthWindow {
                month: d("2026-01-01"),
                prev: Some(d("2025-12-01")),
                next: Some(d("2026-02-01")),
            }
        );
    }

    #[test]
    fn month_parser_is_strict_on_shape() {
        assert_eq!(parse_month("2026-09"), Some(d("2026-09-01")));
        assert_eq!(parse_month("2026-9"), None);
        assert_eq!(parse_month("2026-13"), None);
    }

    /// The request takes `NaiveTime`; the form sends `HH:mm`, so serde must
    /// accept it without seconds — and refuse a time that is not one.
    #[test]
    fn request_times_parse_from_hh_mm() {
        assert!(serde_json::from_str::<chrono::NaiveTime>("\"09:30\"").is_ok());
        assert!(serde_json::from_str::<chrono::NaiveTime>("\"24:00\"").is_err());
        assert!(serde_json::from_str::<chrono::NaiveTime>("\"99:99\"").is_err());
    }
}
