use std::env;

#[derive(Debug, Clone)]
#[allow(dead_code)]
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

#[allow(dead_code)]
pub struct Config {
    pub app_env: AppEnv,
    pub database_url: String,
    pub port: u16,
    pub rust_log: String,
    pub cors_origin: String,
}

impl Config {
    pub fn from_env() -> Self {
        dotenvy::dotenv().ok();

        let app_env = AppEnv::parse_env(
            &env::var("APP_ENV").unwrap_or_else(|_| "local".to_string()),
        );

        Self {
            rust_log: env::var("RUST_LOG").unwrap_or_else(|_| match &app_env {
                AppEnv::Local => "debug".to_string(),
                AppEnv::Staging => "info".to_string(),
                AppEnv::Production => "warn".to_string(),
            }),
            cors_origin: env::var("CORS_ORIGIN")
                .unwrap_or_else(|_| "http://localhost:3000".to_string()),
            database_url: env::var("DATABASE_URL")
                .unwrap_or_else(|_| "postgres://postgres:dev@localhost:5432/app".to_string()),
            port: env::var("PORT")
                .ok()
                .and_then(|p| p.parse().ok())
                .unwrap_or(3001),
            app_env,
        }
    }
}
