use std::env;

#[derive(Debug, Clone)]
pub enum AppEnv {
    Local,
    Staging,
    Production,
}

impl AppEnv {
    /// The only place the recognised spellings are written down. `parse_env`
    /// and `is_recognised` both defer to it so they cannot disagree about what
    /// counts as valid — they previously did, and the gap was load-bearing:
    /// `is_recognised` trimmed while `parse_env` did not, so `APP_ENV`
    /// with a stray trailing space (trivially produced by a paste into the
    /// Railway dashboard) parsed as `Local` while reporting itself recognised.
    /// That silences the warning below and opens `is_seedable`. Trimming here
    /// closes both at once.
    fn parse_known(s: &str) -> Option<Self> {
        match s.trim().to_lowercase().as_str() {
            "local" => Some(Self::Local),
            "staging" => Some(Self::Staging),
            "production" | "prod" => Some(Self::Production),
            _ => None,
        }
    }

    /// Unrecognised values fall back to `Local`. `main` warns about them once
    /// the subscriber is up; this runs before logging exists and cannot.
    pub fn parse_env(s: &str) -> Self {
        Self::parse_known(s).unwrap_or(Self::Local)
    }

    /// Whether this environment may have test users seeded into it.
    ///
    /// An explicit ALLOW-list, deliberately not a `!is_production()`: an
    /// unrecognised `APP_ENV` falls back to `Local`, so a deny-list would seed
    /// a misconfigured production box. This only ever says yes to the two
    /// environments named here.
    pub fn is_seedable(&self) -> bool {
        matches!(self, Self::Local | Self::Staging)
    }

    /// Whether `parse_env` actually understood the raw value, as opposed to
    /// falling back. Lets `main` warn about a typo rather than swallowing it.
    pub fn is_recognised(raw: &str) -> bool {
        Self::parse_known(raw).is_some()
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
    /// The raw `APP_ENV` string, kept only so `main` can warn when it is not a
    /// spelling `parse_env` recognises. `app_env` above is the parsed value.
    pub app_env_raw: String,
    /// Password given to every seeded test user. `None` disables seeding
    /// outright — see `crate::seed`. Never committed: local devs set it in the
    /// gitignored `.env.local`, staging in the Railway dashboard.
    pub seed_password: Option<String>,
}

/// An optional secret, treated as absent when blank.
///
/// The caller needs the empty string to mean "not configured", not "configured
/// as nothing": `seed::run` gates on `Option::is_some`, so a bare `.ok()` would
/// let `SEED_PASSWORD=` read as permission to write rows into a database whose
/// `APP_ENV` was misspelled.
fn opt_env(key: &str) -> Option<String> {
    env::var(key).ok().filter(|s| !s.trim().is_empty())
}

impl Config {
    pub fn from_env() -> Self {
        dotenvy::dotenv().ok();

        let app_env_raw = env::var("APP_ENV").unwrap_or_else(|_| "local".to_string());
        let app_env = AppEnv::parse_env(&app_env_raw);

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
            seed_password: opt_env("SEED_PASSWORD"),
            database_url,
            port,
            cors_origin,
            jwt_secret,
            app_env,
            app_env_raw,
        }
    }
}
