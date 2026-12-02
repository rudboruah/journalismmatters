from __future__ import annotations

import html
import json
import re
from typing import Any

from app.services.email_notifications import _wrap_html
from app.services.email_service import EmailService
from app.services.llm import chat_completion
from app.services.prompts import fill_prompt, load_prompt


def _first_name(name: str) -> str:
    part = (name or "").strip().split()
    return part[0] if part else ""


def _fallback(submission: dict[str, Any], questions: list[str]) -> dict[str, str]:
    title = (submission.get("story_title") or "your nomination").strip()
    name = _first_name(str(submission.get("submitter_name") or "")) or "there"
    lines = [f"Hello {name},", "", f'We are reading the nomination of "{title}" and would like your help with a few questions:', ""]
    for index, question in enumerate(questions, start=1):
        lines.append(f"{index}. {question}")
    lines.extend(["", "A short reply is enough.", "", "Journalism Matters"])
    return {
        "to": str(submission.get("submitter_email") or "").strip(),
        "subject": f"A few questions about {title}"[:180],
        "body": "\n".join(lines),
    }


def draft_questions_email(submission: dict[str, Any], questions: list[str]) -> dict[str, str]:
    fallback = _fallback(submission, questions)
    try:
        template = load_prompt("desk", "nominee_questions.txt")
        raw = chat_completion(
            [
                {
                    "role": "system",
                    "content": "You draft short editorial emails. Return only the JSON object requested.",
                },
                {
                    "role": "user",
                    "content": fill_prompt(
                        template,
                        {
                            "name": str(submission.get("submitter_name") or "").strip(),
                            "title": str(submission.get("story_title") or "").strip(),
                            "outlet": str(submission.get("outlet") or "").strip(),
                            "questions": "\n".join(f"- {item}" for item in questions),
                        },
                    ),
                },
            ],
            temperature=0.3,
            json_mode=True,
        )
        data = json.loads(raw)
        subject = str(data.get("subject") or "").strip()
        body = str(data.get("body") or "").strip()
        if subject and body:
            return {"to": fallback["to"], "subject": subject[:180], "body": body[:8000]}
    except Exception:
        pass
    return fallback


def _plain_to_html(subject: str, body: str) -> str:
    parts: list[str] = []
    for block in re.split(r"\n\s*\n", body.strip()):
        lines = "<br>".join(html.escape(line) for line in block.splitlines())
        if lines:
            parts.append(f"<p>{lines}</p>")
    return _wrap_html(subject, "\n".join(parts))


def send_questions_email(*, to_email: str, subject: str, body: str) -> None:
    emailer = EmailService()
    if not emailer.email_enabled:
        raise RuntimeError("Email is turned off on this server")
    if not (emailer.smtp_host and emailer.smtp_user and emailer.smtp_pass and emailer.smtp_from):
        raise RuntimeError("SMTP is not configured")
    html_body = _plain_to_html(subject, body)
    sent = emailer.send_email(to_email, subject, html_body, body)
    if not sent:
        raise RuntimeError("The message could not be sent")
