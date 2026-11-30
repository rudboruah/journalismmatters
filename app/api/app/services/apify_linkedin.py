"""LinkedIn profile scrape via Apify (same actor as deepsys-meet)."""

from __future__ import annotations

from typing import Any

import httpx

from app.core.config import get_settings

APIFY_ACTOR_URL = (
    "https://api.apify.com/v2/acts/apimaestro~linkedin-profile-detail/run-sync-get-dataset-items"
)


def scrape_linkedin_profile(linkedin_url: str) -> tuple[list[Any], str]:
    """Returns (items, error). error is empty on success."""
    token = (get_settings().apify_api_token_linkedin or "").strip()
    url = (linkedin_url or "").strip()
    if not token:
        return [], "APIFY_API_TOKEN_LINKEDIN is not set (restart API after adding it)"
    if not url:
        return [], "No LinkedIn URL provided"
    with httpx.Client(timeout=120.0) as client:
        res = client.post(
            APIFY_ACTOR_URL,
            params={"token": token},
            json={"username": url},
        )
    if res.status_code not in (200, 201):
        detail = res.text[:300]
        print(f"[linkedin] Apify error {res.status_code}: {detail}")
        return [], f"Apify HTTP {res.status_code}: {detail}"
    data = res.json()
    items = data if isinstance(data, list) else []
    if not items:
        return [], "Apify returned no LinkedIn profile data (private, blocked, or actor empty)"
    return items, ""


def process_linkedin_data(profile_data: list[Any]) -> str:
    if not profile_data:
        return ""
    try:
        profile = profile_data[0] if profile_data else {}
        basic = profile.get("basic_info") or {}
        location = basic.get("location") or {}
        location_full = location.get("full", "N/A") if isinstance(location, dict) else "N/A"

        experience_text = ""
        for exp in profile.get("experience") or []:
            experience_text += (
                f"Title: {exp.get('title', 'N/A')}\n"
                f"Company: {exp.get('company', 'N/A')}\n"
                f"Location: {exp.get('location', '')}\n"
                f"Duration: {exp.get('duration', 'N/A')}\n"
                f"Description: {exp.get('description', '')}\n\n"
            )

        education_text = ""
        for edu in profile.get("education") or []:
            education_text += (
                f"School: {edu.get('school', 'N/A')}\n"
                f"Degree: {edu.get('degree', 'N/A')}\n"
                f"Field: {edu.get('field_of_study', 'N/A')}\n"
                f"Duration: {edu.get('duration', 'N/A')}\n"
                f"Activities: {edu.get('activities', '')}\n\n"
            )

        skills = profile.get("skills") or []
        skills_text = ("Skills: " + ", ".join(skills)) if skills else ""

        certifications_text = ""
        for cert in profile.get("certifications") or []:
            certifications_text += (
                f"Certification: {cert.get('name', 'N/A')} - {cert.get('issuer', 'N/A')}\n"
            )

        languages_text = ""
        for lang in profile.get("languages") or []:
            languages_text += (
                f"Language: {lang.get('language', 'N/A')} - {lang.get('proficiency', '')}\n"
            )

        return f"""LinkedIn Profile: {basic.get('fullname', 'N/A')}
Headline: {basic.get('headline', 'N/A')}
Location: {location_full}
Current Company: {basic.get('current_company', 'N/A')}
Followers: {basic.get('follower_count', 0)}
Connections: {basic.get('connection_count', 0)}

About:
{basic.get('about', 'N/A')}

Experience:
{experience_text}

Education:
{education_text}

{skills_text}

{certifications_text}

{languages_text}""".strip()
    except Exception as err:
        print(f"[linkedin] process error: {err}")
        return f"LinkedIn Profile Data (Error processing): {str(profile_data)[:500]}"
