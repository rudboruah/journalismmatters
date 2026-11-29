from __future__ import annotations

import httpx

from app.core.config import get_settings


def resolve_provider() -> dict[str, str] | None:
    s = get_settings()
    provider = (s.llm_provider or "deepseek").lower()
    if provider == "openai" and s.openai_api_key:
        return {
            "api_key": s.openai_api_key,
            "model": s.openai_model,
            "base_url": "https://api.openai.com/v1",
        }
    if provider == "deepseek" and s.deepseek_api_key:
        return {
            "api_key": s.deepseek_api_key,
            "model": s.deepseek_model,
            "base_url": s.deepseek_base_url.rstrip("/") + "/v1",
        }
    if s.deepseek_api_key:
        return {
            "api_key": s.deepseek_api_key,
            "model": s.deepseek_model,
            "base_url": s.deepseek_base_url.rstrip("/") + "/v1",
        }
    if s.openai_api_key:
        return {
            "api_key": s.openai_api_key,
            "model": s.openai_model,
            "base_url": "https://api.openai.com/v1",
        }
    return None


def llm_configured() -> bool:
    return resolve_provider() is not None


def chat_completion(messages: list[dict[str, str]], *, temperature: float = 0.2, json_mode: bool = False) -> str:
    provider = resolve_provider()
    if not provider:
        raise RuntimeError("No LLM API key configured")
    body: dict = {
        "model": provider["model"],
        "messages": messages,
        "temperature": temperature,
    }
    if json_mode:
        body["response_format"] = {"type": "json_object"}
    with httpx.Client(timeout=90.0) as client:
        res = client.post(
            f"{provider['base_url']}/chat/completions",
            headers={
                "Authorization": f"Bearer {provider['api_key']}",
                "Content-Type": "application/json",
            },
            json=body,
        )
    if res.status_code >= 400:
        raise RuntimeError(f"LLM request failed ({res.status_code}): {res.text[:400]}")
    data = res.json()
    content = (data.get("choices") or [{}])[0].get("message", {}).get("content", "").strip()
    if not content:
        raise RuntimeError("LLM returned empty content")
    return content
