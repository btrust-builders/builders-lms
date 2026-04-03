use crate::AppState;
use std::fmt;

#[derive(Debug)]
pub struct EmailError(pub String);

impl fmt::Display for EmailError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.0)
    }
}

impl From<reqwest::Error> for EmailError {
    fn from(e: reqwest::Error) -> Self {
        Self(e.to_string())
    }
}

async fn send_email(
    state: &AppState,
    to: &str,
    subject: &str,
    html: &str,
) -> Result<(), EmailError> {
    // if matches!(state.config.app_env, crate::config::AppEnv::Local) {
    //     tracing::debug!(
    //         to = to,
    //         subject = subject,
    //         "skipping email in local environment"
    //     );
    //     return Ok(());
    // }

    if state.config.mailgun_api_key.is_empty()
        || state.config.mailgun_domain.is_empty()
        || state.config.mailgun_from.is_empty()
        || state.config.frontend_url.is_empty()
    {
        tracing::warn!("mailgun not fully configured, skipping email send");
        return Ok(());
    }

    let url = format!(
        "https://api.mailgun.net/v3/{}/messages",
        state.config.mailgun_domain
    );

    tracing::info!(
        url = %url,
        to = to,
        from = state.config.mailgun_from.as_str(),
        subject = subject,
        "mailgun: sending email"
    );

    let response = state
        .http_client
        .post(&url)
        .basic_auth("api", Some(&state.config.mailgun_api_key))
        .form(&[
            ("from", state.config.mailgun_from.as_str()),
            ("to", to),
            ("subject", subject),
            ("html", html),
        ])
        .send()
        .await?;

    let status = response.status();
    let body = response.text().await.unwrap_or_default();

    if status.is_success() {
        tracing::info!(status = %status, body = %body, "mailgun: email sent");
        Ok(())
    } else {
        tracing::error!(status = %status, body = %body, to = to, "mailgun: email failed");
        Err(EmailError(format!("mailgun returned {status}: {body}")))
    }
}

pub async fn send_password_reset_email(
    state: &AppState,
    to_email: &str,
    reset_token: &str,
) -> Result<(), EmailError> {
    let reset_url = format!(
        "{}/reset-password?token={}",
        state.config.frontend_url, reset_token
    );

    let html = format!(
        r#"<h2>Password Reset</h2>
        <p>You requested a password reset. Click the link below to set a new password:</p>
        <p><a href="{url}">Reset Password</a></p>
        <p>This link expires in 1 hour.</p>
        <p>If you did not request this, ignore this email.</p>"#,
        url = reset_url
    );

    send_email(state, to_email, "Password Reset Request", &html).await
}

fn escape_html(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

pub async fn send_welcome_email(
    state: &AppState,
    to_email: &str,
    name: &str,
) -> Result<(), EmailError> {
    let safe_name = escape_html(name);
    let html = format!(
        r#"<h2>Welcome to Builders LMS!</h2>
        <p>Hi {name},</p>
        <p>Your account has been created successfully. You can now log in and start learning.</p>
        <p><a href="{url}/login">Log in to your account</a></p>"#,
        name = safe_name,
        url = state.config.frontend_url
    );

    send_email(state, to_email, "Welcome to Builders LMS", &html).await
}
