"""X/Twitter profile scrape via Apify.

Uses apidojo/twitter-user-scraper — the previous danek~twitter-scraper-ppr actor
was removed from the Apify Store (HTTP 404 record-not-found).
"""

from __future__ import annotations

import re
from typing import Any
from urllib.parse import urlparse

import httpx

from app.core.config import get_settings

# Profile metadata (handle, bio, followers). Cheap and reliable for diligence.
APIFY_USER_ACTOR_URL = (
    "https://api.apify.com/v2/acts/apidojo~twitter-user-scraper/run-sync-get-dataset-items"
)
# Recent posts for activity context (optional enrichment).
APIFY_TWEETS_ACTOR_URL = (
    "https://api.apify.com/v2/acts/apidojo~twitter-profile-scraper/run-sync-get-dataset-items"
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
    """Returns (items, error). items[0] is a user profile; later items may be tweets."""
    token = (get_settings().apify_api_token_x or "").strip()
    username = extract_x_username(x_handle_or_url)
    if not token:
        return [], "APIFY_API_TOKEN_X is not set (restart API after adding it)"
    if not username:
        return [], f"Could not parse X username from {x_handle_or_url!r}"

    with httpx.Client(timeout=120.0) as client:
        user_res = client.post(
            APIFY_USER_ACTOR_URL,
            params={"token": token},
            json={
                "twitterHandles": [username],
                "getFollowers": False,
                "getFollowing": False,
                "getRetweeters": False,
                "maxItems": 1,
            },
        )
        if user_res.status_code not in (200, 201):
            detail = user_res.text[:300]
            print(f"[twitter] Apify user actor error {user_res.status_code}: {detail}")
            return [], f"Apify HTTP {user_res.status_code}: {detail}"
        try:
            raw_users = user_res.json()
        except Exception:
            raw_users = []
        users = [u for u in raw_users if isinstance(u, dict)] if isinstance(raw_users, list) else []
        if not users:
            return [], f"Apify returned no profile for @{username} (private, suspended, or actor empty)"

        tweets: list[Any] = []
        try:
            tweet_res = client.post(
                APIFY_TWEETS_ACTOR_URL,
                params={"token": token},
                json={
                    "startUrls": [{"url": f"https://x.com/{username}"}],
                    "maxItems": 5,
                },
            )
            if tweet_res.status_code in (200, 201):
                raw = tweet_res.json()
                if isinstance(raw, list):
                    tweets = [t for t in raw if isinstance(t, dict) and t.get("type") == "tweet"]
        except Exception as err:
            print(f"[twitter] tweet enrichment skipped: {err}")

    # Mark profile for the processor; keep tweets after it.
    profile = dict(users[0])
    profile["_jm_kind"] = "user"
    items: list[Any] = [profile]
    for t in tweets[:5]:
        t = dict(t)
        t["_jm_kind"] = "tweet"
        items.append(t)
    return items, ""


def process_x_data(profile_data: list[Any]) -> str:
    if not profile_data:
        return ""
    try:
        users = [x for x in profile_data if isinstance(x, dict) and x.get("_jm_kind") == "user"]
        tweets = [x for x in profile_data if isinstance(x, dict) and x.get("_jm_kind") == "tweet"]
        # Back-compat: old danek tweet rows with nested author
        if not users and profile_data and isinstance(profile_data[0], dict) and "author" in profile_data[0]:
            author = profile_data[0].get("author") or {}
            users = [
                {
                    "userName": author.get("screen_name"),
                    "name": author.get("name"),
                    "isVerified": author.get("blue_verified"),
                    "description": "",
                }
            ]
            tweets = profile_data

        user = users[0] if users else {}
        bio = (
            user.get("description")
            or user.get("bio")
            or user.get("profile_bio")
            or ""
        )
        if isinstance(bio, dict):
            bio = bio.get("description") or bio.get("text") or ""
        followers = (
            user.get("followers")
            or user.get("followersCount")
            or user.get("followers_count")
            or "N/A"
        )
        following = (
            user.get("following")
            or user.get("followingCount")
            or user.get("friends_count")
            or "N/A"
        )
        location = user.get("location") or user.get("locationName") or "N/A"
        profile_info = f"""X/Twitter Profile Analysis:
Username: @{user.get('userName') or user.get('username') or 'N/A'}
Display Name: {user.get('name') or 'N/A'}
Verified: {user.get('isVerified') or user.get('isBlueVerified') or False}
Followers: {followers}
Following: {following}
Location: {location}
Bio: {bio or 'N/A'}
Profile URL: {user.get('url') or user.get('twitterUrl') or 'N/A'}
"""

        if not tweets:
            return profile_info.strip()

        engagement = {
            "total_tweets": len(tweets),
            "total_favorites": 0,
            "total_retweets": 0,
            "tweet_types": {"original": 0, "retweet": 0, "reply": 0},
        }
        tweets_analysis = "Recent Tweet Activity Analysis:\n"
        for i, tweet in enumerate(tweets[:10]):
            text = str(tweet.get("text") or tweet.get("fullText") or "")
            favorites = int(tweet.get("favorites") or tweet.get("likeCount") or tweet.get("likes") or 0)
            retweets = int(tweet.get("retweets") or tweet.get("retweetCount") or 0)
            replies = int(tweet.get("replies") or tweet.get("replyCount") or 0)
            views = tweet.get("views") or tweet.get("viewCount") or 0
            engagement["total_favorites"] += favorites
            engagement["total_retweets"] += retweets
            if text.startswith("RT @") or tweet.get("isRetweet"):
                engagement["tweet_types"]["retweet"] += 1
                tweet_type = "RETWEET"
            elif text.startswith("@") or tweet.get("isReply"):
                engagement["tweet_types"]["reply"] += 1
                tweet_type = "REPLY"
            else:
                engagement["tweet_types"]["original"] += 1
                tweet_type = "ORIGINAL"

            tweets_analysis += f"""
Tweet {i + 1} ({tweet_type}) - {tweet.get('createdAt') or tweet.get('created_at') or ''}:
Content: {text[:200]}{'...' if len(text) > 200 else ''}
Engagement: {favorites} likes, {retweets} retweets, {replies} replies, {views} views
"""

        n = max(1, len(tweets))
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
