from __future__ import annotations

from redis import Redis
from rq import Queue

from app.core.config import get_settings

_queue: Queue | None = None


def get_queue() -> Queue:
    global _queue
    if _queue is None:
        conn = Redis.from_url(get_settings().redis_url)
        _queue = Queue("jm-research", connection=conn)
    return _queue


def enqueue(func, *args) -> None:
    # Link fetch + mentions + Apify diligence + LLM briefing can exceed 5 minutes.
    get_queue().enqueue(func, *args, job_timeout=900)
