//! The access log and the middleware stack around it: one line per request,
//! shaped for Railway.
//!
//! Railway lifts every top-level field of a JSON line into an `@name:value`
//! filter. `railway_json` therefore lifts the current span's fields — the
//! request's `request_id`, `http_method`, `http_route`, `http_path` — onto
//! every line logged inside a request, not just the access line:
//! `@request_id:<id>` then finds the `db_err` / `internal` line that explains
//! a 500 as well as the 500 itself, and `@http_route:/admin/cohorts/{slug}`
//! finds every line for one endpoint.
//!
//! json-subscriber does not merge an event field with a span field of the
//! same name; it writes the key twice, and the line is invalid JSON. Hence the
//! `http_` prefix: an event's own `path` or `method` cannot clash. An event
//! inside a request must still never use `request_id`, `name` (the span's
//! name, also lifted) or an `http_*` name — the access event carries only what
//! the span cannot: `status` and `latency_ms`.

use std::time::Duration;

use axum::{
    extract::{MatchedPath, Request},
    http::header::HeaderName,
    response::Response,
    Router,
};
use json_subscriber::JsonLayer;
use tower_http::{
    catch_panic::CatchPanicLayer,
    cors::CorsLayer,
    request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer},
    trace::TraceLayer,
};
use tracing::{Level, Span, Subscriber};
use tracing_subscriber::{fmt::MakeWriter, registry::LookupSpan};

pub const X_REQUEST_ID: HeaderName = HeaderName::from_static("x-request-id");

/// The staging/production log shape, shared by `main` and the test below so the
/// test checks exactly what Railway receives: timestamp, level and target, the
/// event's fields and the current span's fields, all at the top level.
pub fn railway_json<S, W>(layer: &mut JsonLayer<S, W>) -> &mut JsonLayer<S, W>
where
    S: Subscriber + for<'lookup> LookupSpan<'lookup>,
    W: for<'writer> MakeWriter<'writer> + 'static,
{
    layer
        .with_timer("timestamp", tracing_subscriber::fmt::time::SystemTime)
        .with_level("level")
        .with_target("target")
        .with_flattened_event()
        .with_top_level_flattened_current_span()
}

/// Wrap `router` in the request-id, access-log, CORS and panic layers.
///
/// `Router::layer` makes each call the new OUTERMOST layer, so a request passes
/// through them bottom-up:
///
/// SetRequestId → Trace → PropagateRequestId → CORS → CatchPanic → route
///
/// - SetRequestId outside Trace: the id must be on the request before
///   `make_span` reads it.
/// - Propagate inside SetRequestId, so the id it echoes is never missing.
/// - CatchPanic innermost: a panic becomes a 500 that still gets CORS headers
///   (else the browser reports a CORS error, not the 500) and an access line.
///   Its own "Service panicked" event logs at ERROR, inside the request span.
///
/// Every layer here runs after routing — `Router::layer` wraps each route and
/// the fallback — which is what makes `MatchedPath` visible to `make_span`.
/// The health check is mounted outside all of this (see `main`): Railway polls
/// it every few seconds, and `health()` logs its own failures.
pub fn layer(router: Router, cors: CorsLayer) -> Router {
    let trace = TraceLayer::new_for_http()
        .make_span_with(make_span)
        // The default is a DEBUG "started processing request"; the completion
        // line already says everything.
        .on_request(())
        .on_response(on_response)
        // `on_response` already logs a 5xx at ERROR; the default would log a
        // second ERROR line for the same request.
        .on_failure(());

    router
        .layer(CatchPanicLayer::new())
        .layer(cors)
        .layer(PropagateRequestIdLayer::x_request_id())
        .layer(trace)
        .layer(SetRequestIdLayer::x_request_id(MakeRequestUuid))
}

fn make_span(req: &Request) -> Span {
    let path = req.uri().path();
    let request_id = req
        .headers()
        .get(X_REQUEST_ID)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("-");
    // The template ("/admin/cohorts/{slug}"), so one endpoint is one filter
    // value. Only a request no route matched lacks one.
    let route = req
        .extensions()
        .get::<MatchedPath>()
        .map_or(path, MatchedPath::as_str);
    // ERROR, so the span is enabled under any filter that still shows errors:
    // at production's RUST_LOG=warn an INFO span would be filtered out, and
    // the very lines worth correlating — a 500, a panic, an `internal` — would
    // lose request_id and the http_* fields. A span's level only decides
    // whether it exists; spans are never written as lines of their own.
    tracing::error_span!(
        "request",
        request_id,
        http_method = %req.method(),
        http_route = route,
        http_path = path,
    )
}

fn on_response(res: &Response, latency: Duration, _span: &Span) {
    let status = res.status().as_u16();
    let latency_ms = latency.as_millis() as u64;
    // The request's id, method and route come from the span — see the module
    // docs. `event!` needs a const level, hence the two calls.
    if res.status().is_server_error() {
        tracing::event!(Level::ERROR, status, latency_ms, "request completed");
    } else {
        tracing::event!(Level::INFO, status, latency_ms, "request completed");
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{body::Body, http::StatusCode, routing::get};
    use serde::de::{Deserializer, Error as _, MapAccess, Visitor};
    use serde_json::{Map, Value};
    use std::{
        fmt,
        sync::{Arc, Mutex},
    };
    use tower::ServiceExt;
    use tracing_subscriber::{layer::SubscriberExt, EnvFilter};

    #[derive(Clone, Default)]
    struct Capture(Arc<Mutex<Vec<u8>>>);

    impl std::io::Write for Capture {
        fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
            self.0.lock().unwrap().extend_from_slice(buf);
            Ok(buf.len())
        }
        fn flush(&mut self) -> std::io::Result<()> {
            Ok(())
        }
    }

    impl Capture {
        /// Every line, parsed strictly: a repeated top-level key fails the test.
        fn lines(&self) -> Vec<Value> {
            String::from_utf8(self.0.lock().unwrap().clone())
                .unwrap()
                .lines()
                .map(|l| parse_strict(l).unwrap_or_else(|e| panic!("{e}: {l}")))
                .collect()
        }
    }

    /// `serde_json::from_str` silently keeps the last of two equal keys, which
    /// would hide exactly the clash flattening can cause. Only the top level is
    /// checked: that is the only level `railway_json` merges.
    fn parse_strict(line: &str) -> serde_json::Result<Value> {
        struct NoDuplicateKeys;

        impl<'de> Visitor<'de> for NoDuplicateKeys {
            type Value = Map<String, Value>;

            fn expecting(&self, f: &mut fmt::Formatter) -> fmt::Result {
                f.write_str("a JSON object")
            }

            fn visit_map<A: MapAccess<'de>>(self, mut map: A) -> Result<Self::Value, A::Error> {
                let mut out = Map::new();
                while let Some((key, value)) = map.next_entry::<String, Value>()? {
                    if out.contains_key(&key) {
                        return Err(A::Error::custom(format!("duplicate key `{key}`")));
                    }
                    out.insert(key, value);
                }
                Ok(out)
            }
        }

        let mut de = serde_json::Deserializer::from_str(line);
        let map = (&mut de).deserialize_map(NoDuplicateKeys)?;
        de.end()?;
        Ok(Value::Object(map))
    }

    #[test]
    fn parse_strict_rejects_a_repeated_key() {
        assert!(parse_strict(r#"{"path":"a","path":"b"}"#).is_err());
        assert!(parse_strict(r#"{"path":"a","http_path":"b"}"#).is_ok());
    }

    /// Logs a field named like a request attribute, as a handler might.
    async fn item() -> &'static str {
        tracing::warn!(path = "event-level", "inside handler");
        "item"
    }

    async fn boom() -> &'static str {
        panic!("boom")
    }

    /// Mounted as `main` does: the health check outside the stack.
    fn app() -> Router {
        let router = Router::new()
            .route("/items/{id}", get(item))
            .route("/boom", get(boom));
        layer(router, CorsLayer::new()).route("/health", get(|| async { "ok" }))
    }

    async fn send(app: &Router, uri: &str, request_id: Option<&str>) -> Response {
        let mut req = Request::builder().uri(uri);
        if let Some(id) = request_id {
            req = req.header(X_REQUEST_ID, id);
        }
        app.clone()
            .oneshot(req.body(Body::empty()).unwrap())
            .await
            .unwrap()
    }

    fn header(res: &Response) -> &str {
        res.headers().get(X_REQUEST_ID).unwrap().to_str().unwrap()
    }

    /// The same log shape as `main` uses for staging and production, captured
    /// at `filter` (a RUST_LOG value).
    fn capture_at(filter: &str) -> (Capture, tracing::subscriber::DefaultGuard) {
        let capture = Capture::default();
        let writer = capture.clone();
        let mut json = JsonLayer::new(move || writer.clone());
        railway_json(&mut json);
        let subscriber = tracing_subscriber::registry()
            .with(EnvFilter::new(filter))
            .with(json);
        (capture, tracing::subscriber::set_default(subscriber))
    }

    /// Production runs at RUST_LOG=warn: the INFO access lines go, but every
    /// line that remains must still carry the request's fields.
    #[tokio::test]
    async fn warn_filter_keeps_request_fields_on_failures() {
        let (capture, _guard) = capture_at("warn");
        let app = app();

        send(&app, "/items/7", Some("w-ok")).await;
        send(&app, "/boom", Some("w-boom")).await;

        let lines = capture.lines();
        assert!(
            !lines
                .iter()
                .any(|l| l["message"] == "request completed" && l["level"] == "INFO"),
            "INFO access lines are filtered at warn: {lines:#?}"
        );
        let handler_warn = lines
            .iter()
            .find(|l| l["message"] == "inside handler")
            .expect("the handler's WARN survives the filter");
        assert_eq!(handler_warn["request_id"], "w-ok");
        assert_eq!(handler_warn["http_route"], "/items/{id}");

        for line in lines.iter().filter(|l| l["request_id"] == "w-boom") {
            assert_eq!(line["level"], "ERROR");
            assert_eq!(line["http_route"], "/boom");
        }
        let boom_lines = lines.iter().filter(|l| l["request_id"] == "w-boom").count();
        assert_eq!(
            boom_lines, 2,
            "the panic and its 500 access line: {lines:#?}"
        );
    }

    #[tokio::test]
    async fn one_flat_info_line_per_request() {
        let (capture, _guard) = capture_at("info");
        let app = app();

        let minted = send(&app, "/items/7", None).await;
        assert_eq!(minted.status(), StatusCode::OK);
        let minted_id = header(&minted).to_string();
        assert!(uuid::Uuid::parse_str(&minted_id).is_ok());

        let echoed = send(&app, "/items/8", Some("abc-123")).await;
        assert_eq!(header(&echoed), "abc-123");

        // An unmatched path still gets the stack: the fallback is layered too.
        let missing = send(&app, "/nope", Some("n-1")).await;
        assert_eq!(missing.status(), StatusCode::NOT_FOUND);
        assert_eq!(header(&missing), "n-1");

        let health = send(&app, "/health", None).await;
        assert_eq!(health.status(), StatusCode::OK);
        assert!(health.headers().get(X_REQUEST_ID).is_none());

        let panicked = send(&app, "/boom", Some("p-1")).await;
        assert_eq!(panicked.status(), StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(header(&panicked), "p-1");

        let lines = capture.lines();
        let completed: Vec<&Value> = lines
            .iter()
            .filter(|l| l["message"] == "request completed")
            .collect();
        // The health check is outside the stack: four lines, not five.
        assert_eq!(completed.len(), 4, "{lines:#?}");

        let first = completed[0];
        assert_eq!(first["level"], "INFO");
        assert_eq!(first["status"], 200);
        assert_eq!(first["http_method"], "GET");
        assert_eq!(first["http_route"], "/items/{id}");
        assert_eq!(first["request_id"], minted_id.as_str());
        assert!(first["latency_ms"].is_u64());
        assert_eq!(first["http_path"], "/items/7");

        // The handler's own `path` sits beside the span's `http_path`, each
        // with its own value — and `lines()` has already proved no key repeats.
        let inside = lines
            .iter()
            .find(|l| l["message"] == "inside handler")
            .expect("the handler logs");
        assert_eq!(inside["level"], "WARN");
        assert_eq!(inside["path"], "event-level");
        assert_eq!(inside["http_path"], "/items/7");
        assert_eq!(inside["request_id"], minted_id.as_str());

        assert_eq!(completed[1]["request_id"], "abc-123");

        assert_eq!(completed[2]["status"], 404);
        assert_eq!(completed[2]["request_id"], "n-1");

        let failed = completed[3];
        assert_eq!(failed["level"], "ERROR");
        assert_eq!(failed["status"], 500);
        assert_eq!(failed["http_route"], "/boom");
        assert_eq!(failed["request_id"], "p-1");

        let panic_line = lines
            .iter()
            .find(|l| {
                l["message"]
                    .as_str()
                    .is_some_and(|m| m.starts_with("Service panicked"))
            })
            .expect("CatchPanic logs the panic");
        assert_eq!(panic_line["level"], "ERROR");
        // The point of lifting span fields: the line that explains a 500 is
        // found by the same `@request_id` filter as the 500 itself.
        assert_eq!(panic_line["request_id"], "p-1");
    }
}
