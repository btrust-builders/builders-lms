use axum::{
    extract::{FromRequestParts, Request, State},
    http::{header::AUTHORIZATION, request::Parts, HeaderMap, StatusCode},
    middleware::Next,
    response::Response,
};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::handlers::curriculum::db_err;
use crate::models::user::{ROLE_ADMIN, ROLE_FACULTY};
use crate::AppState;

#[derive(Debug, Serialize, Deserialize)]
pub struct Claims {
    pub sub: String,
    pub roles: Vec<String>,
    pub exp: usize,
    pub iat: usize,
}

pub fn create_token(
    user_id: &Uuid,
    roles: &[String],
    key: &EncodingKey,
    expiry: i64,
) -> Result<String, jsonwebtoken::errors::Error> {
    assert!(expiry > 0, "JWT expiry must be positive");
    let now = chrono::Utc::now().timestamp() as usize;
    let exp = now
        .checked_add(expiry as usize)
        .expect("JWT expiry overflow");
    let claims = Claims {
        sub: user_id.to_string(),
        roles: roles.to_vec(),
        exp,
        iat: now,
    };
    encode(&Header::default(), &claims, key)
}

pub fn validate_token(
    token: &str,
    key: &DecodingKey,
    validation: &Validation,
) -> Result<Claims, jsonwebtoken::errors::Error> {
    let token_data = decode::<Claims>(token, key, validation)?;
    Ok(token_data.claims)
}

/// Bearer header to an authenticated user id — the half `AuthUser` and
/// `require_admin` share.
///
/// Synchronous: JWT validation is CPU work with nothing to await, so this
/// borrows the key and the validation rules rather than cloning them into a
/// future. One function rather than two copies because this is one security
/// rule: a `Bearer` casing fix, a cookie fallback or a clock-skew allowance
/// applied to `AuthUser` and not to `require_admin` would leave them answering
/// differently for the same header, and nothing in the type system would notice.
fn authenticated_id(headers: &HeaderMap, state: &AppState) -> Result<Uuid, StatusCode> {
    let token = headers
        .get(AUTHORIZATION)
        .and_then(|v| v.to_str().ok())
        .and_then(|header| header.strip_prefix("Bearer "))
        .ok_or(StatusCode::UNAUTHORIZED)?;

    let claims = validate_token(token, &state.decoding_key, &state.jwt_validation)
        .map_err(|_| StatusCode::UNAUTHORIZED)?;

    Uuid::parse_str(&claims.sub).map_err(|_| StatusCode::UNAUTHORIZED)
}

#[derive(Debug, Clone)]
pub struct AuthUser {
    pub id: Uuid,
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = StatusCode;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        Ok(AuthUser {
            id: authenticated_id(&parts.headers, state)?,
        })
    }
}

/// The admin gate, as router middleware — applied once, over every admin
/// router, by `routes::admin_routes`.
///
/// Roles come from the DATABASE, not from `claims.roles`. The JWT is the
/// authentication; `users.roles` is the authorization. Measured, not
/// theoretical: the first real session this gate saw was a user holding
/// `{student,admin}` whose token predated the grant, and a JWT check refused
/// an admin with no way for them to tell why. Reading the row means a granted
/// role works at once and a revoked one stops at once, instead of after
/// `JWT_EXPIRY` (seven days). One primary-key lookup per admin request — what
/// `/auth/me` already pays on every admin page render.
///
/// 401 for a missing, invalid or dead credential (no row for a valid token
/// means the account was deleted); 403 for a valid caller who is not an
/// admin — 401 there would tell the frontend the session is stale, and invite
/// it to bin a perfectly good one.
pub async fn require_admin(
    State(state): State<AppState>,
    mut request: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    let user_id = caller_with_role(&state, request.headers(), ROLE_ADMIN).await?;
    request.extensions_mut().insert(AdminUser { id: user_id });
    Ok(next.run(request).await)
}

/// The faculty gate — `require_admin`'s twin over `faculty_routes`, with the
/// same rules (roles from the database; 401 vs 403). Holding `admin` does not
/// pass it: admins have their own section, and a faculty route answers "your
/// cohorts", which an admin without the role has none of.
pub async fn require_faculty(
    State(state): State<AppState>,
    mut request: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    let user_id = caller_with_role(&state, request.headers(), ROLE_FACULTY).await?;
    request.extensions_mut().insert(FacultyUser { id: user_id });
    Ok(next.run(request).await)
}

/// The authenticated caller's id, provided their `users.roles` row holds
/// `role`. Shared by both gates so they cannot drift on how a role is read or
/// which status a refusal gets.
async fn caller_with_role(
    state: &AppState,
    headers: &HeaderMap,
    role: &str,
) -> Result<Uuid, StatusCode> {
    let user_id = authenticated_id(headers, state)?;

    let roles: Vec<String> = sqlx::query_scalar!("SELECT roles FROM users WHERE id = $1", user_id)
        .fetch_optional(&state.db)
        .await
        .map_err(db_err)?
        .ok_or(StatusCode::UNAUTHORIZED)?;

    if !roles.iter().any(|r| r == role) {
        tracing::warn!(user_id = %user_id, role, "role-gated route refused: caller lacks the role");
        return Err(StatusCode::FORBIDDEN);
    }
    Ok(user_id)
}

/// The admin who passed `require_admin`, read back from the request — in
/// effect `Extension<AdminUser>` with a logged rejection.
///
/// Free: the gate already did the lookup. Handlers keep taking it because it
/// FAILS CLOSED — a handler mounted outside `admin_routes` finds no extension
/// and answers 500, loudly, rather than serving the route — and because it
/// puts the gate in the signature, where a reader looks. `id` has no reader
/// yet; it is there for the first handler that records who acted.
#[derive(Debug, Clone)]
pub struct AdminUser {
    pub id: Uuid,
}

impl FromRequestParts<AppState> for AdminUser {
    type Rejection = StatusCode;

    async fn from_request_parts(
        parts: &mut Parts,
        _state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        parts.extensions.get::<AdminUser>().cloned().ok_or_else(|| {
            // No path field: the request span's `http_route` already names the
            // mis-mounted route.
            tracing::error!("AdminUser extracted on a route without require_admin; refusing");
            StatusCode::INTERNAL_SERVER_ERROR
        })
    }
}

/// The faculty member who passed `require_faculty` — `AdminUser`'s twin, and
/// fails closed the same way. Unlike `AdminUser`, `id` is load-bearing: it is
/// the scope every faculty query filters on.
#[derive(Debug, Clone)]
pub struct FacultyUser {
    pub id: Uuid,
}

impl FromRequestParts<AppState> for FacultyUser {
    type Rejection = StatusCode;

    async fn from_request_parts(
        parts: &mut Parts,
        _state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        parts
            .extensions
            .get::<FacultyUser>()
            .cloned()
            .ok_or_else(|| {
                tracing::error!(
                    "FacultyUser extracted on a route without require_faculty; refusing"
                );
                StatusCode::INTERNAL_SERVER_ERROR
            })
    }
}
