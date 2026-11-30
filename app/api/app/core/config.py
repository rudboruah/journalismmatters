from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

API_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = API_DIR.parents[1]  # journalism-matters/


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_url: str = "http://localhost:5173"
    port: int = 3000
    jwt_secret: str = "journalism-matters-dev-secret-do-not-use-in-production"
    jwt_expires_in: str = "7d"
    database_path: str = ""
    redis_url: str = "redis://127.0.0.1:6379/0"

    # Master admin email only — name/password and other desk users live in SQLite.
    admin_email: str | None = None

    llm_provider: str = "deepseek"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    deepseek_api_key: str = ""
    deepseek_model: str = "deepseek-chat"
    deepseek_base_url: str = "https://api.deepseek.com"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.0-flash"

    # Stage 2 research (optional keys; GDELT + Google News RSS need none)
    youtube_api_key: str = ""
    research_max_mentions: int = 8
    research_max_videos: int = 5

    # Apify social scrapers (same tokens as deepsys-meet LinkedIn / X actors)
    apify_api_token_linkedin: str = ""
    apify_api_token_x: str = ""

    # SMTP (same shape as deepsys-meet EmailService / Spacemail)
    email_enabled: bool = False
    email_server: str = ""
    email_server_port: int = 465
    email_username: str = ""
    email_password: str = ""
    email_from: str = ""
    email_from_name: str = "Journalism Matters"
    # Comma-separated desk inboxes for new-nomination alerts
    desk_notify_emails: str = ""
    # Compat alias used in deepsys-meet .env copies
    support_admin_emails: str = ""

    @property
    def is_production(self) -> bool:
        import os

        return os.getenv("NODE_ENV") == "production" or os.getenv("ENV") == "production"

    @property
    def db_path(self) -> Path:
        if self.database_path:
            p = Path(self.database_path)
            return p if p.is_absolute() else ROOT_DIR / p
        return API_DIR / "data" / "journalism-matters.db"

    @property
    def uploads_dir(self) -> Path:
        return API_DIR / "data" / "uploads"

    @property
    def resolved_jwt_secret(self) -> str:
        secret = self.jwt_secret
        if secret and len(secret) >= 16:
            return secret
        if self.is_production:
            raise RuntimeError("JWT_SECRET must be set (16+ characters) in production")
        return "journalism-matters-dev-secret-do-not-use-in-production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
