from __future__ import annotations

import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class EmailService:
    """SMTP mailer (stdlib). Mirrors deepsys-meet EmailService for Spacemail / similar hosts."""

    def __init__(self) -> None:
        settings = get_settings()
        self.smtp_host = (settings.email_server or "").strip()
        self.smtp_port = int(settings.email_server_port or 587)
        self.smtp_user = (settings.email_username or "").strip()
        self.smtp_pass = settings.email_password or ""
        self.smtp_from = (settings.email_from or self.smtp_user).strip()
        self.from_name = (settings.email_from_name or "Journalism Matters").strip()
        self.email_enabled = settings.email_enabled

    def send_email(
        self,
        to_email: str,
        subject: str,
        html_body: str,
        text_body: str | None = None,
    ) -> bool:
        if not self.email_enabled:
            logger.info("[email] disabled — skip send to %s (%s)", to_email, subject)
            return True

        if not (self.smtp_host and self.smtp_port and self.smtp_user and self.smtp_pass and self.smtp_from):
            logger.error("[email] SMTP configuration incomplete; cannot send")
            return False
        if not to_email:
            logger.error("[email] no recipient")
            return False

        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = formataddr((self.from_name, self.smtp_from))
        msg["To"] = to_email

        if text_body:
            msg.attach(MIMEText(text_body, "plain", "utf-8"))
        msg.attach(MIMEText(html_body, "html", "utf-8"))

        try:
            if self.smtp_port == 465:
                with smtplib.SMTP_SSL(self.smtp_host, self.smtp_port, timeout=30) as server:
                    server.login(self.smtp_user, self.smtp_pass)
                    server.sendmail(self.smtp_from, [to_email], msg.as_string())
            else:
                with smtplib.SMTP(self.smtp_host, self.smtp_port, timeout=30) as server:
                    server.starttls()
                    server.login(self.smtp_user, self.smtp_pass)
                    server.sendmail(self.smtp_from, [to_email], msg.as_string())

            logger.info("[email] sent to %s (%s)", to_email, subject)
            return True
        except Exception as exc:
            logger.error("[email] failed to %s: %s", to_email, exc)
            return False
