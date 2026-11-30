from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import get_settings
from app.core.errors import (
    HttpError,
    http_error_handler,
    unhandled_error_handler,
    validation_error_handler,
)
from app.db.seed import seed_all
from app.routers import admin, auth, content, stories, submissions


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    settings.uploads_dir.mkdir(parents=True, exist_ok=True)
    (settings.uploads_dir / "avatars").mkdir(parents=True, exist_ok=True)
    (settings.uploads_dir / "stories").mkdir(parents=True, exist_ok=True)
    seed_all()
    print(f"[api] SQLite → {settings.db_path}")
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    application = FastAPI(title="Journalism Matters API", lifespan=lifespan, docs_url="/api/docs")

    application.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.app_url] if settings.is_production else ["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.add_exception_handler(HttpError, http_error_handler)
    application.add_exception_handler(RequestValidationError, validation_error_handler)
    application.add_exception_handler(Exception, unhandled_error_handler)

    @application.get("/api/health")
    def health():
        return {"ok": True, "service": "journalism-matters-api"}

    for r in (auth.router, stories.router, content.router, submissions.router, admin.router):
        application.include_router(r, prefix="/api")

    uploads = settings.uploads_dir
    uploads.mkdir(parents=True, exist_ok=True)
    application.mount("/uploads", StaticFiles(directory=str(uploads)), name="uploads")

    return application


app = create_app()


def run() -> None:
    import uvicorn

    settings = get_settings()
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=settings.port,
        reload=not settings.is_production,
    )


if __name__ == "__main__":
    run()
