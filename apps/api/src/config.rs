use std::env;

#[derive(Debug, Clone)]
pub enum AppEnv {
    Local,
    Staging,
    Production,
}

impl AppEnv {
    pub fn parse_env(s: &str) -> Self {
        match s.to_lowercase().as_str() {
            "staging" => Self::Staging,
            "production" | "prod" => Self::Production,
            _ => Self::Local,
        }
    }

    #[allow(dead_code)]
    pub fn is_production(&self) -> bool {
        matches!(self, Self::Production)
    }
}

impl std::fmt::Display for AppEnv {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Local => write!(f, "local"),
            Self::Staging => write!(f, "staging"),
            Self::Production => write!(f, "production"),
        }
    }
}

#[derive(Clone)]
#[allow(dead_code)]
pub struct Config {
    pub app_env: AppEnv,
    pub database_url: String,
    pub port: u16,
    pub rust_log: String,
    pub cors_origin: String,
    pub jwt_secret: String,
    pub jwt_expiry: i64,
    pub db_max_connections: u32,
    pub frontend_url: String,
    pub mailgun_api_key: String,
    pub mailgun_domain: String,
    pub mailgun_from: String,
    pub api_public_url: String,
    pub oauth_google_client_id: Option<String>,
    pub oauth_google_client_secret: Option<String>,
    pub oauth_github_client_id: Option<String>,
    pub oauth_github_client_secret: Option<String>,
    pub oauth_discord_client_id: Option<String>,
    pub oauth_discord_client_secret: Option<String>,
}

impl Config {
    pub fn from_env() -> Self {
        dotenvy::dotenv().ok();

        let app_env =
            AppEnv::parse_env(&env::var("APP_ENV").unwrap_or_else(|_| "local".to_string()));

        let database_url = env::var("DATABASE_URL").expect("DATABASE_URL must be set");
        let port = env::var("PORT")
            .expect("PORT must be set")
            .parse::<u16>()
            .expect("PORT must be a valid number");
        let cors_origin = env::var("CORS_ORIGIN").expect("CORS_ORIGIN must be set");
        let jwt_secret = env::var("JWT_SECRET").expect("JWT_SECRET must be set");

        Self {
            rust_log: env::var("RUST_LOG").unwrap_or_else(|_| match &app_env {
                AppEnv::Local => "debug".to_string(),
                AppEnv::Staging => "info".to_string(),
                AppEnv::Production => "info".to_string(),
            }),
            jwt_expiry: env::var("JWT_EXPIRY")
                .ok()
                .and_then(|e| e.parse().ok())
                .unwrap_or(604800),
            db_max_connections: env::var("DB_MAX_CONNECTIONS")
                .ok()
                .and_then(|e| e.parse().ok())
                .unwrap_or(10),
            frontend_url: env::var("FRONTEND_URL")
                .unwrap_or_else(|_| "http://localhost:3000".to_string()),
            mailgun_api_key: env::var("MAILGUN_API_KEY").unwrap_or_default(),
            mailgun_domain: env::var("MAILGUN_DOMAIN").unwrap_or_default(),
            mailgun_from: env::var("MAILGUN_FROM")
                .unwrap_or_else(|_| "noreply@example.com".to_string()),
            api_public_url: env::var("API_PUBLIC_URL")
                .unwrap_or_else(|_| format!("http://localhost:{}", port)),
            oauth_google_client_id: env::var("OAUTH_GOOGLE_CLIENT_ID")
                .ok()
                .filter(|s| !s.trim().is_empty()),
            oauth_google_client_secret: env::var("OAUTH_GOOGLE_CLIENT_SECRET")
                .ok()
                .filter(|s| !s.trim().is_empty()),
            oauth_github_client_id: env::var("OAUTH_GITHUB_CLIENT_ID")
                .ok()
                .filter(|s| !s.trim().is_empty()),
            oauth_github_client_secret: env::var("OAUTH_GITHUB_CLIENT_SECRET")
                .ok()
                .filter(|s| !s.trim().is_empty()),
            oauth_discord_client_id: env::var("OAUTH_DISCORD_CLIENT_ID")
                .ok()
                .filter(|s| !s.trim().is_empty()),
            oauth_discord_client_secret: env::var("OAUTH_DISCORD_CLIENT_SECRET")
                .ok()
                .filter(|s| !s.trim().is_empty()),
            database_url,
            port,
            cors_origin,
            jwt_secret,
            app_env,
        }
    }
}
