use axum::{
    body::Bytes,
    extract::{Path, Query, State},
    http::{header, StatusCode},
    response::IntoResponse,
    Json,
};

use crate::handlers::curriculum::db_err;
use crate::middleware::auth::AdminUser;
use crate::models::pathway::PathwayCoverResponse;
use crate::AppState;
use serde::Deserialize;

/// Identify an upload from its first bytes, the only part of the request a
/// client cannot simply mislabel. The four types are `pathway_covers`'
/// CHECK; anything else — SVG included, which can carry script — is `None`.
///
/// A matching signature does not prove the rest is a valid image. It does not
/// need to: the bytes are only ever served back under this type with
/// `nosniff`, so a browser renders them as that image or not at all.
pub fn sniff(bytes: &[u8]) -> Option<&'static str> {
    match bytes {
        [0x89, b'P', b'N', b'G', b'\r', b'\n', 0x1A, b'\n', ..] => Some("image/png"),
        [0xFF, 0xD8, 0xFF, ..] => Some("image/jpeg"),
        [b'G', b'I', b'F', b'8', b'7' | b'9', b'a', ..] => Some("image/gif"),
        // RIFF, a four-byte length, then the form type: WAVE and AVI are
        // RIFF too.
        [b'R', b'I', b'F', b'F', _, _, _, _, b'W', b'E', b'B', b'P', ..] => Some("image/webp"),
        _ => None,
    }
}

/// Upload or replace a pathway's cover.
///
/// A raw body rather than multipart: one file, no fields, and axum's
/// `multipart` feature stays off. The route caps it at `MAX_COVER_BYTES`, so
/// an oversized upload is the extractor's 413 before this runs.
///
/// The cover row and `pathways.cover_url` change in ONE transaction, so the
/// URL never names a version that is not stored. The version is the row's
/// `updated_at`, so it moves on every upload and the GET can be immutable.
/// A replace takes `clock_timestamp()`, not `NOW()` (the transaction's start,
/// which two quick uploads can share), and at least 1ms past the stored
/// value, so a new image never reuses an old `?v=` that a cache already holds.
pub async fn put_pathway_cover(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    body: Bytes,
) -> Result<Json<PathwayCoverResponse>, StatusCode> {
    // An empty body matches no signature, so this is its 400 too.
    let content_type = sniff(&body).ok_or(StatusCode::BAD_REQUEST)?;

    let mut tx = state.db.begin().await.map_err(db_err)?;

    // A lookup rather than reading the FK violation off the insert: an
    // over-long slug would 22001 against VARCHAR(60) before the FK is
    // checked. `FOR UPDATE` holds the row against a concurrent rename or
    // delete, and serialises two uploads to one pathway.
    sqlx::query_scalar!(
        "SELECT 1 AS \"one!\" FROM pathways WHERE slug = $1 FOR UPDATE",
        &slug
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let updated_at = sqlx::query_scalar!(
        r#"INSERT INTO pathway_covers (slug, content_type, bytes)
                VALUES ($1, $2, $3)
           ON CONFLICT (slug) DO UPDATE
                 SET content_type = EXCLUDED.content_type,
                     bytes = EXCLUDED.bytes,
                     updated_at = GREATEST(
                         clock_timestamp(),
                         pathway_covers.updated_at + INTERVAL '1 millisecond'
                     )
             RETURNING updated_at"#,
        &slug,
        content_type,
        &body[..]
    )
    .fetch_one(&mut *tx)
    .await
    .map_err(db_err)?;

    // Served by the frontend's `/pathway-covers/[slug]` route, which proxies
    // `get_pathway_cover`: the browser cannot reach the API directly.
    let cover_url = format!("/pathway-covers/{slug}?v={}", updated_at.timestamp_millis());

    sqlx::query!(
        "UPDATE pathways SET cover_url = $2, updated_at = NOW() WHERE slug = $1",
        &slug,
        &cover_url
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;

    tx.commit().await.map_err(db_err)?;

    tracing::info!(slug = %slug, content_type, bytes = body.len(), "pathway cover uploaded");
    Ok(Json(PathwayCoverResponse { cover_url }))
}

/// `?v=` on a cover request: the version `cover_url` carries.
#[derive(Deserialize)]
pub struct CoverQuery {
    v: Option<i64>,
}

/// A pathway's uploaded cover, as the image itself.
///
/// PUBLIC, beside `GET /catalogue/pathways`: a cover is not sensitive, and
/// the Next.js server fetches it on the browser's behalf without a login.
///
/// Immutable ONLY when `?v=` names the version stored now — then those bytes
/// can never change under that URL. Without it, or with an old version, the
/// response is `no-cache`: this endpoint is public, and a year-long cache on a
/// URL that a re-upload reuses would keep serving the replaced image to any
/// client or intermediary that fetched it first. `nosniff` holds the browser
/// to the type `sniff` stored, so bytes that only look like an image are
/// never run as anything else.
pub async fn get_pathway_cover(
    State(state): State<AppState>,
    Path(slug): Path<String>,
    Query(query): Query<CoverQuery>,
) -> Result<impl IntoResponse, StatusCode> {
    let cover = sqlx::query!(
        "SELECT content_type, bytes, updated_at FROM pathway_covers WHERE slug = $1",
        &slug
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let current = query.v == Some(cover.updated_at.timestamp_millis());
    let cache_control = if current {
        "public, max-age=31536000, immutable"
    } else {
        "no-cache"
    };

    Ok((
        [
            (header::CONTENT_TYPE, cover.content_type),
            (header::CACHE_CONTROL, cache_control.to_string()),
            (header::X_CONTENT_TYPE_OPTIONS, "nosniff".to_string()),
        ],
        cover.bytes,
    ))
}

#[cfg(test)]
mod tests {
    use super::sniff;

    #[test]
    fn sniff_accepts_each_supported_format() {
        assert_eq!(sniff(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR"), Some("image/png"));
        assert_eq!(
            sniff(&[0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10]),
            Some("image/jpeg")
        );
        assert_eq!(sniff(b"GIF87a\x01\0\x01\0"), Some("image/gif"));
        assert_eq!(sniff(b"GIF89a\x01\0\x01\0"), Some("image/gif"));
        assert_eq!(sniff(b"RIFF\x24\0\0\0WEBPVP8 "), Some("image/webp"));
    }

    #[test]
    fn sniff_rejects_text_and_svg() {
        assert_eq!(sniff(b"hello, this is a .txt renamed to .png"), None);
        assert_eq!(sniff(b"<svg xmlns=\"http://www.w3.org/2000/svg\"/>"), None);
        assert_eq!(sniff(b"<?xml version=\"1.0\"?><svg/>"), None);
    }

    #[test]
    fn sniff_rejects_empty_and_truncated_signatures() {
        assert_eq!(sniff(b""), None);
        // Two of JPEG's three marker bytes.
        assert_eq!(sniff(&[0xFF, 0xD8]), None);
        // Seven of PNG's eight.
        assert_eq!(sniff(b"\x89PNG\r\n\x1a"), None);
        assert_eq!(sniff(b"GIF88a"), None);
        // RIFF, but audio.
        assert_eq!(sniff(b"RIFF\x24\0\0\0WAVEfmt "), None);
        assert_eq!(sniff(b"RIFF\x24\0\0\0WEB"), None);
    }
}
