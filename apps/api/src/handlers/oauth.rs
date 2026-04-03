use axum::{
    extract::{Path, Query, State},
    http::{header::SET_COOKIE, HeaderValue},
    response::{IntoResponse, Redirect, Response},
};
use oauth2::basic::BasicClient;
use oauth2::{
    AuthUrl, AuthorizationCode, ClientId, ClientSecret, CsrfToken, PkceCodeChallenge,
    PkceCodeVerifier, RedirectUrl, Scope, TokenResponse, TokenUrl,
};
use serde::Deserialize;

use crate::config::AppEnv;
use crate::middleware::auth::create_token;
use crate::models::user::{User, ROLE_STUDENT};
use crate::services::email::send_welcome_email;
use crate::AppState;

// --- Provider Enum ---

#[derive(Debug, Clone, Copy)]
enum OAuthProvider {
    Google,
    GitHub,
    Discord,
}

impl OAuthProvider {
    fn parse(s: &str) -> Option<Self> {
        match s {
            "google" => Some(Self::Google),
            "github" => Some(Self::GitHub),
            "discord" => Some(Self::Discord),
            _ => None,
        }
    }

    fn name(&self) -> &'static str {
        match self {
            Self::Google => "google",
            Self::GitHub => "github",
            Self::Discord => "discord",
        }
    }

    fn auth_url(&self) -> &'static str {
        match self {
            Self::Google => "https://accounts.google.com/o/oauth2/v2/auth",
            Self::GitHub => "https://github.com/login/oauth/authorize",
            Self::Discord => "https://discord.com/api/oauth2/authorize",
        }
    }

    fn token_url(&self) -> &'static str {
        match self {
            Self::Google => "https://oauth2.googleapis.com/token",
            Self::GitHub => "https://github.com/login/oauth/access_token",
            Self::Discord => "https://discord.com/api/oauth2/token",
        }
    }

    fn scopes(&self) -> Vec<&'static str> {
        match self {
            Self::Google => vec!["email", "profile"],
            Self::GitHub => vec!["user:email"],
            Self::Discord => vec!["identify", "email"],
        }
    }

    fn credentials<'a>(&self, state: &'a AppState) -> Option<(&'a str, &'a str)> {
        match self {
            Self::Google => Some((
                state.config.oauth_google_client_id.as_deref()?,
                state.config.oauth_google_client_secret.as_deref()?,
            )),
            Self::GitHub => Some((
                state.config.oauth_github_client_id.as_deref()?,
                state.config.oauth_github_client_secret.as_deref()?,
            )),
            Self::Discord => Some((
                state.config.oauth_discord_client_id.as_deref()?,
                state.config.oauth_discord_client_secret.as_deref()?,
            )),
        }
    }
}

// --- Profile Types ---

struct OAuthUserProfile {
    email: String,
    name: String,
    provider_account_id: String,
}

#[derive(Deserialize)]
struct GoogleProfile {
    id: String,
    email: Option<String>,
    name: Option<String>,
    verified_email: Option<bool>,
}

#[derive(Deserialize)]
struct GitHubProfile {
    id: i64,
    login: String,
    name: Option<String>,
    email: Option<String>,
}

#[derive(Deserialize)]
struct GitHubEmail {
    email: String,
    primary: bool,
    verified: bool,
}

#[derive(Deserialize)]
struct DiscordProfile {
    id: String,
    username: String,
    email: Option<String>,
    verified: Option<bool>,
}

async fn checked_json<T: serde::de::DeserializeOwned>(
    response: reqwest::Response,
    context: &str,
) -> Result<T, String> {
    let status = response.status();
    if !status.is_success() {
        let body = response.text().await.unwrap_or_default();
        return Err(format!("{context}: HTTP {status}: {body}"));
    }
    response
        .json()
        .await
        .map_err(|e| format!("{context}: failed to parse JSON: {e}"))
}

async fn fetch_profile(
    provider: OAuthProvider,
    http_client: &reqwest::Client,
    access_token: &str,
) -> Result<OAuthUserProfile, String> {
    match provider {
        OAuthProvider::Google => {
            let response = http_client
                .get("https://www.googleapis.com/oauth2/v2/userinfo")
                .bearer_auth(access_token)
                .send()
                .await
                .map_err(|e| format!("failed to fetch Google profile: {e}"))?;
            let profile: GoogleProfile = checked_json(response, "Google profile").await?;

            if profile.verified_email != Some(true) {
                return Err("Google email not verified".to_string());
            }

            Ok(OAuthUserProfile {
                email: profile
                    .email
                    .ok_or_else(|| "Google profile missing email".to_string())?,
                name: profile.name.unwrap_or_else(|| "User".to_string()),
                provider_account_id: profile.id,
            })
        }
        OAuthProvider::GitHub => {
            let response = http_client
                .get("https://api.github.com/user")
                .bearer_auth(access_token)
                .header("Accept", "application/json")
                .header("User-Agent", "builders-lms")
                .send()
                .await
                .map_err(|e| format!("failed to fetch GitHub profile: {e}"))?;
            let profile: GitHubProfile = checked_json(response, "GitHub profile").await?;

            // GitHub requires verified primary email
            let email = if let Some(email) = profile.email {
                email
            } else {
                let response = http_client
                    .get("https://api.github.com/user/emails")
                    .bearer_auth(access_token)
                    .header("Accept", "application/json")
                    .header("User-Agent", "builders-lms")
                    .send()
                    .await
                    .map_err(|e| format!("failed to fetch GitHub emails: {e}"))?;
                let emails: Vec<GitHubEmail> = checked_json(response, "GitHub emails").await?;

                emails
                    .into_iter()
                    .find(|e| e.primary && e.verified)
                    .map(|e| e.email)
                    .ok_or_else(|| "no verified primary email on GitHub".to_string())?
            };

            Ok(OAuthUserProfile {
                email,
                name: profile.name.unwrap_or(profile.login),
                provider_account_id: profile.id.to_string(),
            })
        }
        OAuthProvider::Discord => {
            let response = http_client
                .get("https://discord.com/api/users/@me")
                .bearer_auth(access_token)
                .send()
                .await
                .map_err(|e| format!("failed to fetch Discord profile: {e}"))?;
            let profile: DiscordProfile = checked_json(response, "Discord profile").await?;

            if profile.verified != Some(true) {
                return Err("Discord email not verified".to_string());
            }

            Ok(OAuthUserProfile {
                email: profile
                    .email
                    .ok_or_else(|| "Discord profile missing email".to_string())?,
                name: profile.username,
                provider_account_id: profile.id,
            })
        }
    }
}

// --- Find or Create User ---

enum LinkResult {
    AlreadyLinked(User),
    LinkedToExisting(User),
    NeedsNewUser,
}

/// Check if the OAuth account is already linked. If not, try to link by email.
/// Returns the user if linked, or NeedsNewUser if a new user must be created.
async fn link_oauth_account(
    db: &sqlx::PgPool,
    provider: OAuthProvider,
    provider_account_id: &str,
    email: &str,
) -> Result<LinkResult, String> {
    // Check if this provider account is already linked to a user
    if let Some(user_id) = sqlx::query_scalar!(
        "SELECT user_id FROM oauth_accounts WHERE provider = $1 AND provider_account_id = $2",
        provider.name(),
        provider_account_id
    )
    .fetch_optional(db)
    .await
    .map_err(|e| format!("db error checking oauth account: {e}"))?
    {
        let user = sqlx::query_as!(
            User,
            "SELECT id, email, name, password_hash, roles, created_at, updated_at FROM users WHERE id = $1",
            user_id
        )
        .fetch_one(db)
        .await
        .map_err(|e| format!("db error fetching linked user: {e}"))?;

        return Ok(LinkResult::AlreadyLinked(user));
    }

    // Check if a user with this email exists — link the account
    if let Some(user) = sqlx::query_as!(
        User,
        "SELECT id, email, name, password_hash, roles, created_at, updated_at FROM users WHERE email = $1",
        email
    )
    .fetch_optional(db)
    .await
    .map_err(|e| format!("db error checking user by email: {e}"))?
    {
        // Insert — but if the provider account was linked concurrently, fetch that user instead
        let inserted = sqlx::query_scalar!(
            "INSERT INTO oauth_accounts (user_id, provider, provider_account_id) VALUES ($1, $2, $3) ON CONFLICT (provider, provider_account_id) DO NOTHING RETURNING id",
            user.id,
            provider.name(),
            provider_account_id
        )
        .fetch_optional(db)
        .await
        .map_err(|e| format!("db error linking oauth account: {e}"))?;

        if inserted.is_some() {
            tracing::info!(user_id = %user.id, provider = provider.name(), "linked OAuth account to existing user");
            return Ok(LinkResult::LinkedToExisting(user));
        }

        // Conflict — this provider account was linked to a different user concurrently
        // Return the user that owns this OAuth account
        let existing_user_id = sqlx::query_scalar!(
            "SELECT user_id FROM oauth_accounts WHERE provider = $1 AND provider_account_id = $2",
            provider.name(),
            provider_account_id
        )
        .fetch_one(db)
        .await
        .map_err(|e| format!("db error fetching conflicting oauth link: {e}"))?;

        let existing_user = sqlx::query_as!(
            User,
            "SELECT id, email, name, password_hash, roles, created_at, updated_at FROM users WHERE id = $1",
            existing_user_id
        )
        .fetch_one(db)
        .await
        .map_err(|e| format!("db error fetching user for conflicting link: {e}"))?;

        tracing::warn!(
            provider = provider.name(),
            "OAuth account linked to different user during race, using existing link"
        );
        return Ok(LinkResult::AlreadyLinked(existing_user));
    }

    Ok(LinkResult::NeedsNewUser)
}

async fn find_or_create_oauth_user(
    state: &AppState,
    provider: OAuthProvider,
    profile: &OAuthUserProfile,
) -> Result<User, String> {
    // Check if OAuth account already linked
    let existing = sqlx::query_scalar!(
        "SELECT user_id FROM oauth_accounts WHERE provider = $1 AND provider_account_id = $2",
        provider.name(),
        &profile.provider_account_id
    )
    .fetch_optional(&state.db)
    .await
    .map_err(|e| format!("db error checking oauth account: {e}"))?;

    if let Some(user_id) = existing {
        let user = sqlx::query_as!(
            User,
            "SELECT id, email, name, password_hash, roles, created_at, updated_at FROM users WHERE id = $1",
            user_id
        )
        .fetch_one(&state.db)
        .await
        .map_err(|e| format!("db error fetching user: {e}"))?;

        return Ok(user);
    }

    let email = profile.email.to_lowercase();

    // Try to link this OAuth account — if it already exists elsewhere, use that user
    let linked =
        link_oauth_account(&state.db, provider, &profile.provider_account_id, &email).await?;
    match linked {
        LinkResult::AlreadyLinked(user) => return Ok(user),
        LinkResult::LinkedToExisting(user) => return Ok(user),
        LinkResult::NeedsNewUser => {}
    }

    // Create new user (handle unique constraint race on email)
    let default_roles = vec![ROLE_STUDENT.to_string()];
    let user_result = sqlx::query_as!(
        User,
        "INSERT INTO users (email, name, roles) VALUES ($1, $2, $3) RETURNING id, email, name, password_hash, roles, created_at, updated_at",
        &email,
        &profile.name,
        &default_roles as &[String]
    )
    .fetch_one(&state.db)
    .await;

    let user = match user_result {
        Ok(user) => user,
        Err(sqlx::Error::Database(db_err)) if db_err.code().as_deref() == Some("23505") => {
            tracing::info!(email = %email, "OAuth user created concurrently, linking instead");
            sqlx::query_as!(
                User,
                "SELECT id, email, name, password_hash, roles, created_at, updated_at FROM users WHERE email = $1",
                &email
            )
            .fetch_one(&state.db)
            .await
            .map_err(|e| format!("db error fetching concurrent user: {e}"))?
        }
        Err(e) => return Err(format!("db error creating user: {e}")),
    };

    // Link OAuth account to the new user
    sqlx::query!(
        "INSERT INTO oauth_accounts (user_id, provider, provider_account_id) VALUES ($1, $2, $3) ON CONFLICT (provider, provider_account_id) DO NOTHING",
        user.id,
        provider.name(),
        &profile.provider_account_id
    )
    .execute(&state.db)
    .await
    .map_err(|e| format!("db error creating oauth account: {e}"))?;

    tracing::info!(user_id = %user.id, provider = provider.name(), email = %email, "created new OAuth user");

    let state_clone = state.clone();
    let email_clone = email.clone();
    let name_clone = profile.name.clone();
    tokio::spawn(async move {
        if let Err(e) = send_welcome_email(&state_clone, &email_clone, &name_clone).await {
            tracing::error!(error = %e, email = %email_clone, "failed to send welcome email");
        }
    });

    Ok(user)
}

// --- Cookie Helpers ---

fn is_secure_env(env: &AppEnv) -> bool {
    matches!(env, AppEnv::Staging | AppEnv::Production)
}

fn build_cookie(name: &str, value: &str, max_age: i64, path: &str, secure: bool) -> String {
    let secure_flag = if secure { "; Secure" } else { "" };
    format!(
        "{}={}; HttpOnly; SameSite=Lax; Max-Age={}; Path={}{}",
        name, value, max_age, path, secure_flag
    )
}

fn append_cookie(response: &mut Response, cookie: &str) {
    if let Ok(value) = cookie.parse::<HeaderValue>() {
        response.headers_mut().append(SET_COOKIE, value);
    } else {
        tracing::error!(cookie = cookie, "failed to parse cookie as header value");
    }
}

fn extract_cookie(headers: &axum::http::HeaderMap, name: &str) -> Option<String> {
    headers
        .get_all(axum::http::header::COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|s| s.split(';'))
        .map(|s| s.trim())
        .find(|s| s.starts_with(&format!("{}=", name)))
        .map(|s| s[name.len() + 1..].to_string())
}

fn error_redirect(frontend_url: &str) -> Response {
    Redirect::to(&format!("{}/login?error=oauth_failed", frontend_url)).into_response()
}

// --- Handlers ---

#[derive(Deserialize)]
pub struct OAuthCallbackParams {
    code: Option<String>,
    state: Option<String>,
    error: Option<String>,
}

pub async fn oauth_authorize(
    State(state): State<AppState>,
    Path(provider_name): Path<String>,
) -> Response {
    let frontend_url = &state.config.frontend_url;

    let Some(provider) = OAuthProvider::parse(&provider_name) else {
        return error_redirect(frontend_url);
    };
    let Some((client_id, client_secret)) = provider.credentials(&state) else {
        tracing::warn!(provider = provider.name(), "OAuth provider not configured");
        return error_redirect(frontend_url);
    };

    let redirect_url = format!(
        "{}/auth/oauth/{}/callback",
        state.config.api_public_url,
        provider.name()
    );

    let Ok(auth_uri) = AuthUrl::new(provider.auth_url().to_string()) else {
        return error_redirect(frontend_url);
    };
    let Ok(token_uri) = TokenUrl::new(provider.token_url().to_string()) else {
        return error_redirect(frontend_url);
    };
    let Ok(redir_uri) = RedirectUrl::new(redirect_url) else {
        return error_redirect(frontend_url);
    };

    let client = BasicClient::new(ClientId::new(client_id.to_string()))
        .set_client_secret(ClientSecret::new(client_secret.to_string()))
        .set_auth_uri(auth_uri)
        .set_token_uri(token_uri)
        .set_redirect_uri(redir_uri);

    let (pkce_challenge, pkce_verifier) = PkceCodeChallenge::new_random_sha256();

    let mut auth_request = client.authorize_url(CsrfToken::new_random);
    for scope in provider.scopes() {
        auth_request = auth_request.add_scope(Scope::new(scope.to_string()));
    }
    let (auth_url, csrf_state) = auth_request.set_pkce_challenge(pkce_challenge).url();

    let secure = is_secure_env(&state.config.app_env);
    let callback_path = format!("/auth/oauth/{}/callback", provider.name());
    let state_cookie = build_cookie(
        "oauth_state",
        csrf_state.secret(),
        600,
        &callback_path,
        secure,
    );
    let verifier_cookie = build_cookie(
        "oauth_pkce_verifier",
        pkce_verifier.secret(),
        600,
        &callback_path,
        secure,
    );

    tracing::info!(provider = provider.name(), "OAuth authorize redirect");

    let mut response = Redirect::to(auth_url.as_str()).into_response();
    append_cookie(&mut response, &state_cookie);
    append_cookie(&mut response, &verifier_cookie);

    response
}

pub async fn oauth_callback(
    State(state): State<AppState>,
    Path(provider_name): Path<String>,
    Query(params): Query<OAuthCallbackParams>,
    headers: axum::http::HeaderMap,
) -> Response {
    let frontend_url = &state.config.frontend_url;

    let Some(provider) = OAuthProvider::parse(&provider_name) else {
        return error_redirect(frontend_url);
    };

    // Handle provider error (user denied, etc.)
    if let Some(err) = &params.error {
        tracing::warn!(provider = provider.name(), error = %err, "OAuth provider returned error");
        return error_redirect(frontend_url);
    }

    let (Some(code), Some(param_state)) = (params.code, params.state) else {
        tracing::warn!(
            provider = provider.name(),
            "OAuth callback missing code or state"
        );
        return error_redirect(frontend_url);
    };

    let Some((client_id, client_secret)) = provider.credentials(&state) else {
        tracing::warn!(provider = provider.name(), "OAuth provider not configured");
        return error_redirect(frontend_url);
    };

    let redirect_url = format!(
        "{}/auth/oauth/{}/callback",
        state.config.api_public_url,
        provider.name()
    );

    let Ok(auth_uri) = AuthUrl::new(provider.auth_url().to_string()) else {
        return error_redirect(frontend_url);
    };
    let Ok(token_uri) = TokenUrl::new(provider.token_url().to_string()) else {
        return error_redirect(frontend_url);
    };
    let Ok(redir_uri) = RedirectUrl::new(redirect_url) else {
        return error_redirect(frontend_url);
    };

    let client = BasicClient::new(ClientId::new(client_id.to_string()))
        .set_client_secret(ClientSecret::new(client_secret.to_string()))
        .set_auth_uri(auth_uri)
        .set_token_uri(token_uri)
        .set_redirect_uri(redir_uri);

    // Validate CSRF state
    let Some(stored_state) = extract_cookie(&headers, "oauth_state") else {
        tracing::warn!(provider = provider.name(), "missing state cookie");
        return error_redirect(frontend_url);
    };
    if stored_state != param_state {
        tracing::warn!(provider = provider.name(), "state mismatch");
        return error_redirect(frontend_url);
    }

    // Get PKCE verifier
    let Some(verifier_str) = extract_cookie(&headers, "oauth_pkce_verifier") else {
        tracing::warn!(provider = provider.name(), "missing PKCE verifier cookie");
        return error_redirect(frontend_url);
    };
    let pkce_verifier = PkceCodeVerifier::new(verifier_str);

    // Exchange code for token
    let token_result = client
        .exchange_code(AuthorizationCode::new(code))
        .set_pkce_verifier(pkce_verifier)
        .request_async(&state.oauth_http_client)
        .await;

    let token_response = match token_result {
        Ok(t) => t,
        Err(e) => {
            tracing::error!(error = %e, provider = provider.name(), "OAuth token exchange failed");
            return error_redirect(frontend_url);
        }
    };

    let access_token = token_response.access_token().secret();

    // Fetch user profile (includes email verification check)
    let profile = match fetch_profile(provider, &state.http_client, access_token).await {
        Ok(p) => p,
        Err(e) => {
            tracing::warn!(provider = provider.name(), error = %e, "OAuth profile fetch failed");
            return error_redirect(frontend_url);
        }
    };

    // Find or create user
    let user = match find_or_create_oauth_user(&state, provider, &profile).await {
        Ok(u) => u,
        Err(e) => {
            tracing::error!(provider = provider.name(), error = %e, "OAuth user creation failed");
            return error_redirect(frontend_url);
        }
    };

    // Generate JWT
    let token = match create_token(
        &user.id,
        &user.roles,
        &state.encoding_key,
        state.config.jwt_expiry,
    ) {
        Ok(t) => t,
        Err(e) => {
            tracing::error!(error = %e, "failed to create JWT for OAuth user");
            return error_redirect(frontend_url);
        }
    };

    tracing::info!(
        user_id = %user.id,
        provider = provider.name(),
        "OAuth login successful"
    );

    // Build redirect response with auth cookie
    let secure = is_secure_env(&state.config.app_env);
    let callback_path = format!("/auth/oauth/{}/callback", provider.name());
    let auth_cookie = build_cookie("auth_token", &token, 60 * 60 * 24 * 7, "/", secure);
    let clear_state = build_cookie("oauth_state", "", 0, &callback_path, secure);
    let clear_verifier = build_cookie("oauth_pkce_verifier", "", 0, &callback_path, secure);

    let mut response = Redirect::to(&format!("{}/dashboard", frontend_url)).into_response();
    append_cookie(&mut response, &auth_cookie);
    append_cookie(&mut response, &clear_state);
    append_cookie(&mut response, &clear_verifier);

    response
}
