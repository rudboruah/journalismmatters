"""X/Twitter profile scrape via Apify (same actor as deepsys-meet)."""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

import httpx

from app.core.config import get_settings

APIFY_ACTOR_URL = (
    "https://api.apify.com/v2/acts/danek~twitter-scraper-ppr/run-sync-get-dataset-items"
)


def extract_x_username(value: str) -> str:
    v = (value or "").strip()
    if not v:
        return ""
    if v.startswith("@"):
        return v[1:]
    if re.fullmatch(r"[A-Za-z0-9_]{1,15}", v):
        return v
    try:
        parsed = urlparse(v if "://" in v else f"https://{v}")
        host = (parsed.hostname or "").lower()
        if host in ("x.com", "twitter.com", "www.x.com", "www.twitter.com"):
            parts = [p for p in (parsed.path or "").split("/") if p]
            if parts and parts[0].lower() not in ("intent", "i", "share", "home", "search"):
                return parts[0].lstrip("@")
    except Exception:
        pass
    return ""


def scrape_x_profile(x_handle_or_url: str) -> tuple[list[Any], str]:
    """Returns (items, error). error is empty on success (including empty dataset)."""
    token = (get_settings().apify_api_token_x or "").strip()
    username = extract_x_username(x_handle_or_url)
    if not token:
        return [], "APIFY_API_TOKEN_X is not set (restart API after adding it)"
    if not username:
        return [], f"Could not parse X username from {x_handle_or_url!r}"
    with httpx.Client(timeout=120.0) as client:
        res = client.post(
            APIFY_ACTOR_URL,
            params={"token": token},
            json={"max_posts": 5, "search_type": "Top", "username": username},
        )
    if res.status_code not in (200, 201):
        detail = res.text[:300]
        print(f"[twitter] Apify error {res.status_code}: {detail}")
        return [], f"Apify HTTP {res.status_code}: {detail}"
    data = res.json()
    items = data if isinstance(data, list) else []
    if not items:
        return [], f"Apify returned no posts for @{username} (private, suspended, or actor empty)"
    return items, ""


def process_x_data(profile_data: list[Any]) -> str:
    if not profile_data:
        return ""
    try:
        profile_info = ""
        if profile_data and isinstance(profile_data[0], dict) and "author" in profile_data[0]:
            author = profile_data[0]["author"] or {}
            profile_info = f"""X/Twitter Profile Analysis:
Username: @{author.get('screen_name', 'N/A')}
Display Name: {author.get('name', 'N/A')}
Verified: {author.get('blue_verified', False)}
"""

        engagement = {
            "total_tweets": len(profile_data),
            "total_favorites": 0,
            "total_retweets": 0,
            "tweet_types": {"original": 0, "retweet": 0, "reply": 0},
        }
        tweets_analysis = "Recent Tweet Activity Analysis:\n"
        for i, tweet in enumerate(profile_data[:10]):
            text = tweet.get("text", "")
            favorites = int(tweet.get("favorites") or 0)
            retweets = int(tweet.get("retweets") or 0)
            replies = int(tweet.get("replies") or 0)
            views = tweet.get("views", 0)
            engagement["total_favorites"] += favorites
            engagement["total_retweets"] += retweets
            if "RT @" in text:
                engagement["tweet_types"]["retweet"] += 1
                tweet_type = "RETWEET"
            elif text.startswith("@"):
                engagement["tweet_types"]["reply"] += 1
                tweet_type = "REPLY"
            else:
                engagement["tweet_types"]["original"] += 1
                tweet_type = "ORIGINAL"

            topics: list[str] = []
            entities = tweet.get("entities") or {}
            for tag in entities.get("hashtags") or []:
                if isinstance(tag, dict) and tag.get("text"):
                    topics.append(f"#{tag['text']}")
            for mention in entities.get("user_mentions") or []:
                if isinstance(mention, dict) and mention.get("screen_name"):
                    topics.append(f"@{mention['screen_name']}")

            clean = text.replace("RT @", "").strip()
            if clean.startswith("@") and ":" in clean:
                clean = clean.split(":", 1)[1].strip()

            tweets_analysis += f"""
Tweet {i + 1} ({tweet_type}) - {tweet.get('created_at', '')}:
Content: {clean[:200]}{'...' if len(clean) > 200 else ''}
Engagement: {favorites} likes, {retweets} retweets, {replies} replies, {views} views
Language: {tweet.get('lang', 'unknown')}
Topics: {', '.join(topics) if topics else 'None'}
"""

        n = max(1, len(profile_data))
        engagement_insights = f"""
Engagement Analysis:
- Total tweets analyzed: {engagement['total_tweets']}
- Average likes per tweet: {engagement['total_favorites'] / n:.1f}
- Average retweets per tweet: {engagement['total_retweets'] / n:.1f}
- Content breakdown: {engagement['tweet_types']['original']} original, {engagement['tweet_types']['retweet']} retweets, {engagement['tweet_types']['reply']} replies
"""
        return f"{profile_info}{engagement_insights}{tweets_analysis}".strip()
    except Exception as err:
        print(f"[twitter] process error: {err}")
        return f"X/Twitter Profile Data (Error processing): {str(profile_data)[:500]}"
