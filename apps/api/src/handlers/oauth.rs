use axum::{
    extract::{Path, Query, State},
    http::{header::SET_COOKIE, StatusCode},
    response::{IntoResponse, Redirect, Response},
};
use oauth2::basic::BasicClient;
use oauth2::{
    AuthUrl, AuthorizationCode, ClientId, ClientSecret, CsrfToken, PkceCodeChallenge,
    PkceCodeVerifier, RedirectUrl, Scope, TokenResponse, TokenUrl,
};
use serde::Deserialize;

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
    fn from_str(s: &str) -> Option<Self> {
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
}

async fn fetch_profile(
    provider: OAuthProvider,
    http_client: &reqwest::Client,
    access_token: &str,
) -> Result<OAuthUserProfile, StatusCode> {
    match provider {
        OAuthProvider::Google => {
            let profile: GoogleProfile = http_client
                .get("https://www.googleapis.com/oauth2/v2/userinfo")
                .bearer_auth(access_token)
                .send()
                .await
                .map_err(|e| {
                    tracing::error!(error = %e, "failed to fetch Google profile");
                    StatusCode::INTERNAL_SERVER_ERROR
                })?
                .json()
                .await
                .map_err(|e| {
                    tracing::error!(error = %e, "failed to parse Google profile");
                    StatusCode::INTERNAL_SERVER_ERROR
                })?;

            Ok(OAuthUserProfile {
                email: profile.email.ok_or(StatusCode::BAD_REQUEST)?,
                name: profile.name.unwrap_or_else(|| "User".to_string()),
                provider_account_id: profile.id,
            })
        }
        OAuthProvider::GitHub => {
            let profile: GitHubProfile = http_client
                .get("https://api.github.com/user")
                .bearer_auth(access_token)
                .header("Accept", "application/json")
                .header("User-Agent", "builders-lms")
                .send()
                .await
                .map_err(|e| {
                    tracing::error!(error = %e, "failed to fetch GitHub profile");
                    StatusCode::INTERNAL_SERVER_ERROR
                })?
                .json()
                .await
                .map_err(|e| {
                    tracing::error!(error = %e, "failed to parse GitHub profile");
                    StatusCode::INTERNAL_SERVER_ERROR
                })?;

            let email = if let Some(email) = profile.email {
                email
            } else {
                // Fetch emails separately
                let emails: Vec<GitHubEmail> = http_client
                    .get("https://api.github.com/user/emails")
                    .bearer_auth(access_token)
                    .header("Accept", "application/json")
                    .header("User-Agent", "builders-lms")
                    .send()
                    .await
                    .map_err(|e| {
                        tracing::error!(error = %e, "failed to fetch GitHub emails");
                        StatusCode::INTERNAL_SERVER_ERROR
                    })?
                    .json()
                    .await
                    .map_err(|e| {
                        tracing::error!(error = %e, "failed to parse GitHub emails");
                        StatusCode::INTERNAL_SERVER_ERROR
                    })?;

                emails
                    .into_iter()
                    .find(|e| e.primary && e.verified)
                    .map(|e| e.email)
                    .ok_or(StatusCode::BAD_REQUEST)?
            };

            Ok(OAuthUserProfile {
                email,
                name: profile.name.unwrap_or(profile.login),
                provider_account_id: profile.id.to_string(),
            })
        }
        OAuthProvider::Discord => {
            let profile: DiscordProfile = http_client
                .get("https://discord.com/api/users/@me")
                .bearer_auth(access_token)
                .send()
                .await
                .map_err(|e| {
                    tracing::error!(error = %e, "failed to fetch Discord profile");
                    StatusCode::INTERNAL_SERVER_ERROR
                })?
                .json()
                .await
                .map_err(|e| {
                    tracing::error!(error = %e, "failed to parse Discord profile");
                    StatusCode::INTERNAL_SERVER_ERROR
                })?;

            Ok(OAuthUserProfile {
                email: profile.email.ok_or(StatusCode::BAD_REQUEST)?,
                name: profile.username,
                provider_account_id: profile.id,
            })
        }
    }
}

// --- Find or Create User ---

async fn find_or_create_oauth_user(
    state: &AppState,
    provider: OAuthProvider,
    profile: &OAuthUserProfile,
) -> Result<User, StatusCode> {
    // Check if OAuth account already linked
    let existing = sqlx::query_scalar!(
        "SELECT user_id FROM oauth_accounts WHERE provider = $1 AND provider_account_id = $2",
        provider.name(),
        &profile.provider_account_id
    )
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    if let Some(user_id) = existing {
        let user = sqlx::query_as!(
            User,
            "SELECT id, email, name, password_hash, roles, created_at, updated_at FROM users WHERE id = $1",
            user_id
        )
        .fetch_one(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        return Ok(user);
    }

    // Check if user with same email exists (link accounts)
    let email = profile.email.to_lowercase();
    if let Some(user) = sqlx::query_as!(
        User,
        "SELECT id, email, name, password_hash, roles, created_at, updated_at FROM users WHERE email = $1",
        &email
    )
    .fetch_optional(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
    {
        // Link OAuth account to existing user
        sqlx::query!(
            "INSERT INTO oauth_accounts (user_id, provider, provider_account_id) VALUES ($1, $2, $3)",
            user.id,
            provider.name(),
            &profile.provider_account_id
        )
        .execute(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

        tracing::info!(
            user_id = %user.id,
            provider = provider.name(),
            "linked OAuth account to existing user"
        );
        return Ok(user);
    }

    // Create new user + OAuth account
    let default_roles = vec![ROLE_STUDENT.to_string()];
    let user = sqlx::query_as!(
        User,
        "INSERT INTO users (email, name, roles) VALUES ($1, $2, $3) RETURNING id, email, name, password_hash, roles, created_at, updated_at",
        &email,
        &profile.name,
        &default_roles as &[String]
    )
    .fetch_one(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    sqlx::query!(
        "INSERT INTO oauth_accounts (user_id, provider, provider_account_id) VALUES ($1, $2, $3)",
        user.id,
        provider.name(),
        &profile.provider_account_id
    )
    .execute(&state.db)
    .await
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    tracing::info!(
        user_id = %user.id,
        provider = provider.name(),
        email = %email,
        "created new OAuth user"
    );

    // Send welcome email in background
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

fn build_cookie(name: &str, value: &str, max_age: i64, path: &str, is_prod: bool) -> String {
    let secure = if is_prod { "; Secure" } else { "" };
    format!(
        "{}={}; HttpOnly; SameSite=Lax; Max-Age={}; Path={}{}",
        name, value, max_age, path, secure
    )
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

// --- Handlers ---

#[derive(Deserialize)]
pub struct OAuthCallbackParams {
    code: String,
    state: String,
}

pub async fn oauth_authorize(
    State(state): State<AppState>,
    Path(provider_name): Path<String>,
) -> Result<Response, StatusCode> {
    let provider = OAuthProvider::from_str(&provider_name).ok_or(StatusCode::NOT_FOUND)?;
    let (client_id, client_secret) = provider.credentials(&state).ok_or_else(|| {
        tracing::warn!(provider = provider.name(), "OAuth provider not configured");
        StatusCode::NOT_FOUND
    })?;

    let redirect_url = format!(
        "{}/auth/oauth/{}/callback",
        state.config.api_public_url,
        provider.name()
    );

    let client = BasicClient::new(ClientId::new(client_id.to_string()))
        .set_client_secret(ClientSecret::new(client_secret.to_string()))
        .set_auth_uri(AuthUrl::new(provider.auth_url().to_string()).unwrap())
        .set_token_uri(TokenUrl::new(provider.token_url().to_string()).unwrap())
        .set_redirect_uri(RedirectUrl::new(redirect_url).unwrap());

    let (pkce_challenge, pkce_verifier) = PkceCodeChallenge::new_random_sha256();

    let mut auth_request = client.authorize_url(CsrfToken::new_random);
    for scope in provider.scopes() {
        auth_request = auth_request.add_scope(Scope::new(scope.to_string()));
    }
    let (auth_url, csrf_state) = auth_request.set_pkce_challenge(pkce_challenge).url();

    let is_prod = state.config.app_env.is_production();
    let callback_path = format!("/auth/oauth/{}/callback", provider.name());
    let state_cookie = build_cookie(
        "oauth_state",
        csrf_state.secret(),
        600,
        &callback_path,
        is_prod,
    );
    let verifier_cookie = build_cookie(
        "oauth_pkce_verifier",
        pkce_verifier.secret(),
        600,
        &callback_path,
        is_prod,
    );

    tracing::info!(provider = provider.name(), "OAuth authorize redirect");

    let mut response = Redirect::to(auth_url.as_str()).into_response();
    response
        .headers_mut()
        .append(SET_COOKIE, state_cookie.parse().unwrap());
    response
        .headers_mut()
        .append(SET_COOKIE, verifier_cookie.parse().unwrap());

    Ok(response)
}

pub async fn oauth_callback(
    State(state): State<AppState>,
    Path(provider_name): Path<String>,
    Query(params): Query<OAuthCallbackParams>,
    headers: axum::http::HeaderMap,
) -> Result<Response, StatusCode> {
    let provider = OAuthProvider::from_str(&provider_name).ok_or(StatusCode::NOT_FOUND)?;
    let frontend_url = &state.config.frontend_url;

    let (client_id, client_secret) = provider.credentials(&state).ok_or(StatusCode::NOT_FOUND)?;
    let redirect_url = format!(
        "{}/auth/oauth/{}/callback",
        state.config.api_public_url,
        provider.name()
    );
    let client = BasicClient::new(ClientId::new(client_id.to_string()))
        .set_client_secret(ClientSecret::new(client_secret.to_string()))
        .set_auth_uri(AuthUrl::new(provider.auth_url().to_string()).unwrap())
        .set_token_uri(TokenUrl::new(provider.token_url().to_string()).unwrap())
        .set_redirect_uri(RedirectUrl::new(redirect_url).unwrap());

    // Helper to redirect with error
    let error_redirect = |msg: &str| -> Response {
        tracing::warn!(
            provider = provider.name(),
            error = msg,
            "OAuth callback failed"
        );
        Redirect::to(&format!("{}/login?error=oauth_failed", frontend_url)).into_response()
    };

    // Validate CSRF state
    let Some(stored_state) = extract_cookie(&headers, "oauth_state") else {
        return Ok(error_redirect("missing state cookie"));
    };
    if stored_state != params.state {
        return Ok(error_redirect("state mismatch"));
    }

    // Get PKCE verifier
    let Some(verifier_str) = extract_cookie(&headers, "oauth_pkce_verifier") else {
        return Ok(error_redirect("missing PKCE verifier cookie"));
    };
    let pkce_verifier = PkceCodeVerifier::new(verifier_str);

    // Exchange code for token
    let token_result = client
        .exchange_code(AuthorizationCode::new(params.code))
        .set_pkce_verifier(pkce_verifier)
        .request_async(&state.oauth_http_client)
        .await;

    let token_response = match token_result {
        Ok(t) => t,
        Err(e) => {
            tracing::error!(error = %e, provider = provider.name(), "OAuth token exchange failed");
            return Ok(error_redirect("token exchange failed"));
        }
    };

    let access_token = token_response.access_token().secret();

    // Fetch user profile
    let profile = match fetch_profile(provider, &state.http_client, access_token).await {
        Ok(p) => p,
        Err(_) => return Ok(error_redirect("failed to fetch profile")),
    };

    // Find or create user
    let user = match find_or_create_oauth_user(&state, provider, &profile).await {
        Ok(u) => u,
        Err(_) => return Ok(error_redirect("failed to create user")),
    };

    // Generate JWT
    let token = create_token(
        &user.id,
        &user.roles,
        &state.encoding_key,
        state.config.jwt_expiry,
    )
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    tracing::info!(
        user_id = %user.id,
        provider = provider.name(),
        "OAuth login successful"
    );

    // Build redirect response with auth cookie
    let is_prod = state.config.app_env.is_production();
    let auth_cookie = build_cookie("auth_token", &token, 60 * 60 * 24 * 7, "/", is_prod);
    let clear_state = build_cookie("oauth_state", "", 0, "/", is_prod);
    let clear_verifier = build_cookie("oauth_pkce_verifier", "", 0, "/", is_prod);

    let mut response = Redirect::to(&format!("{}/dashboard", frontend_url)).into_response();
    let h = response.headers_mut();
    h.append(SET_COOKIE, auth_cookie.parse().unwrap());
    h.append(SET_COOKIE, clear_state.parse().unwrap());
    h.append(SET_COOKIE, clear_verifier.parse().unwrap());

    Ok(response)
}
