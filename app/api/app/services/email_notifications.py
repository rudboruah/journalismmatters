from __future__ import annotations

import html
import logging
import threading
from typing import Any

from app.core.config import get_settings
from app.services.email_service import EmailService

logger = logging.getLogger(__name__)

STATUS_NOTIFY = frozenset({"needs_info", "accepted", "rejected"})

STATUS_LABELS = {
    "new": "New",
    "in_review": "In review",
    "needs_info": "Needs more information",
    "accepted": "Accepted",
    "rejected": "Not selected",
}


def _escape(value: Any) -> str:
    return html.escape(str(value or ""), quote=True)


def _desk_notify_emails() -> list[str]:
    settings = get_settings()
    raw = (settings.desk_notify_emails or settings.support_admin_emails or "").strip()
    emails = [e.strip() for e in raw.split(",") if e.strip()]
    if emails:
        return emails
    if settings.admin_email:
        return [settings.admin_email]
    return []


def _app_url() -> str:
    return get_settings().app_url.rstrip("/")


def _brand() -> str:
    return get_settings().email_from_name or "Journalism Matters"


def _wrap_html(title: str, body: str) -> str:
    brand = _escape(_brand())
    return f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>{_escape(title)}</title></head>
<body style="font-family: Georgia, 'Times New Roman', serif; line-height: 1.5; color: #1a1a1a; max-width: 560px; margin: 0 auto; padding: 24px;">
  <p style="font-size: 13px; letter-spacing: 0.04em; text-transform: uppercase; color: #555; margin: 0 0 16px;">{brand}</p>
  {body}
  <p style="margin-top: 32px; font-size: 13px; color: #666;">— {_escape(_brand())}</p>
</body>
</html>"""


def _run_async(fn, *args, **kwargs) -> None:
    def _target() -> None:
        try:
            fn(*args, **kwargs)
        except Exception as exc:
            logger.exception("[email] background send failed: %s", exc)

    threading.Thread(target=_target, daemon=True).start()


def _send_submission_received(submission: dict[str, Any]) -> None:
    emailer = EmailService()
    brand = _brand()
    sid = submission.get("id")
    name = submission.get("submitter_name") or "there"
    title = submission.get("story_title") or "your nomination"
    outlet = submission.get("outlet") or ""
    desk_url = f"{_app_url()}/desk/submissions/{sid}"  # sid may be public UUID
    site_url = _app_url()

    # Thank-you to nominator
    to_user = (submission.get("submitter_email") or "").strip()
    if to_user:
        subject = f"We received your nomination: {title}"
        html_body = _wrap_html(
            subject,
            f"""
            <h1 style="font-size: 22px; font-weight: normal; margin: 0 0 16px;">Thank you, {_escape(name)}</h1>
            <p>We received your impact nomination and the editorial desk will review it.</p>
            <p><strong>Story:</strong> {_escape(title)}<br>
               <strong>Outlet:</strong> {_escape(outlet)}<br>
               <strong>Reference:</strong> #{_escape(sid)}</p>
            <p>We may follow up at this email address if we need more detail.</p>
            <p><a href="{_escape(site_url)}">Visit {_escape(brand)}</a></p>
            """,
        )
        text_body = (
            f"Thank you, {name}.\n\n"
            f"We received your impact nomination.\n"
            f"Story: {title}\nOutlet: {outlet}\nReference: #{sid}\n\n"
            f"Visit {site_url}"
        )
        emailer.send_email(to_user, subject, html_body, text_body)

    # Desk alert
    for desk_email in _desk_notify_emails():
        subject = f"[New nomination #{sid}] {title}"
        html_body = _wrap_html(
            subject,
            f"""
            <h1 style="font-size: 22px; font-weight: normal; margin: 0 0 16px;">New impact nomination</h1>
            <p><strong>#{_escape(sid)}</strong> — {_escape(title)}</p>
            <p><strong>From:</strong> {_escape(name)} &lt;{_escape(to_user)}&gt;<br>
               <strong>Outlet:</strong> {_escape(outlet)} · {_escape(submission.get('country'))}<br>
               <strong>Claimed type:</strong> {_escape(submission.get('claimed_case_type'))}</p>
            <p><a href="{_escape(desk_url)}">Open in Editorial Desk</a></p>
            """,
        )
        text_body = (
            f"New nomination #{sid}: {title}\n"
            f"From: {name} <{to_user}>\n"
            f"Outlet: {outlet}\n"
            f"{desk_url}"
        )
        emailer.send_email(desk_email, subject, html_body, text_body)


def _send_status_update(submission: dict[str, Any], new_status: str) -> None:
    if new_status not in STATUS_NOTIFY:
        return
    to_user = (submission.get("submitter_email") or "").strip()
    if not to_user:
        return

    emailer = EmailService()
    name = submission.get("submitter_name") or "there"
    title = submission.get("story_title") or "your nomination"
    sid = submission.get("id")
    label = STATUS_LABELS.get(new_status, new_status)

    messages = {
        "needs_info": (
            "Our editors need a little more information before we can continue reviewing your nomination. "
            "We may reach out separately, or you can reply to this email with additional context or evidence links."
        ),
        "accepted": (
            "Good news — the editorial desk has accepted your nomination. "
            "We may develop it into a published impact case on the site."
        ),
        "rejected": (
            "After review, we are not moving this nomination forward for publication at this time. "
            "Thank you for taking the time to document the work — nominations like yours help us track journalism’s impact."
        ),
    }
    blurb = messages.get(new_status, f"Status is now: {label}.")

    subject = f"Update on your nomination: {label}"
    html_body = _wrap_html(
        subject,
        f"""
        <h1 style="font-size: 22px; font-weight: normal; margin: 0 0 16px;">Nomination update</h1>
        <p>Hello {_escape(name)},</p>
        <p>{_escape(blurb)}</p>
        <p><strong>Story:</strong> {_escape(title)}<br>
           <strong>Reference:</strong> #{_escape(sid)}<br>
           <strong>Status:</strong> {_escape(label)}</p>
        """,
    )
    text_body = (
        f"Hello {name},\n\n{blurb}\n\n"
        f"Story: {title}\nReference: #{sid}\nStatus: {label}\n"
    )
    emailer.send_email(to_user, subject, html_body, text_body)


def _send_newsletter_welcome(subscriber_email: str) -> None:
    emailer = EmailService()
    brand = _brand()
    site_url = _app_url()
    subject = f"You're subscribed to {brand}"
    html_body = _wrap_html(
        subject,
        f"""
        <h1 style="font-size: 22px; font-weight: normal; margin: 0 0 16px;">Welcome</h1>
        <p>Thanks for subscribing. We'll send new impact stories to this address when they publish.</p>
        <p><a href="{_escape(site_url)}">Browse stories on {_escape(brand)}</a></p>
        """,
    )
    text_body = (
        f"Thanks for subscribing to {brand}.\n"
        f"We'll send new impact stories when they publish.\n{site_url}"
    )
    emailer.send_email(subscriber_email, subject, html_body, text_body)


def notify_submission_received(submission: dict[str, Any]) -> None:
    _run_async(_send_submission_received, submission)


def notify_submission_status(submission: dict[str, Any], new_status: str) -> None:
    if new_status not in STATUS_NOTIFY:
        return
    _run_async(_send_status_update, submission, new_status)


def notify_newsletter_welcome(subscriber_email: str) -> None:
    _run_async(_send_newsletter_welcome, subscriber_email)
