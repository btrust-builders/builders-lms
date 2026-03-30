use crate::AppState;

pub async fn send_password_reset_email(
    state: &AppState,
    to_email: &str,
    reset_token: &str,
) -> Result<(), reqwest::Error> {
    let reset_url = format!(
        "{}/reset-password?token={}",
        state.config.frontend_url, reset_token
    );

    let html_body = format!(
        r#"<h2>Password Reset</h2>
        <p>You requested a password reset. Click the link below to set a new password:</p>
        <p><a href="{url}">Reset Password</a></p>
        <p>This link expires in 1 hour.</p>
        <p>If you did not request this, ignore this email.</p>"#,
        url = reset_url
    );

    let url = format!(
        "https://api.mailgun.net/v3/{}/messages",
        state.config.mailgun_domain
    );

    state
        .http_client
        .post(&url)
        .basic_auth("api", Some(&state.config.mailgun_api_key))
        .form(&[
            ("from", state.config.mailgun_from.as_str()),
            ("to", to_email),
            ("subject", "Password Reset Request"),
            ("html", &html_body),
        ])
        .send()
        .await?
        .error_for_status()?;

    Ok(())
}
