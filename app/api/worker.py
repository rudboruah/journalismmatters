"""RQ worker for Stage 1 research jobs.

Usage (from app/api, venv active, Redis running):
  python worker.py
"""
from redis import Redis
from rq import Worker

from app.core.config import get_settings
from app.workers.queue import get_queue


def main() -> None:
    settings = get_settings()
    redis = Redis.from_url(settings.redis_url)
    queue = get_queue()
    print(f"[worker] Listening on queue {queue.name} ({settings.redis_url})")
    Worker([queue], connection=redis).work(with_scheduler=False)


if __name__ == "__main__":
    main()
