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
    reset_code: &str,
) -> Result<(), EmailError> {
    let safe_code = escape_html(reset_code);
    let html = format!(
        r#"<h2>Password Reset</h2>
        <p>Use the code below to reset your password:</p>
        <p style="font-size: 28px; font-weight: bold; letter-spacing: 4px; margin: 24px 0;">{code}</p>
        <p>This code expires in 30 minutes.</p>
        <p>If you did not request this, ignore this email.</p>"#,
        code = safe_code
    );

    send_email(state, to_email, "Your password reset code", &html).await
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
