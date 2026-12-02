from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    app_name: str = "ABHAYA API"
    app_env: str = "development"
    debug: bool = False
    api_v1_prefix: str = "/api/v1"
    database_url: str = Field(
        default="postgresql+asyncpg://abhaya:abhaya_dev_password@localhost:5432/abhaya_db"
    )
    jwt_secret_key: str = Field(default="dev-insecure-change-in-production-32bytes")
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7
    cookie_secure: bool = False
    cors_origins: str = "http://localhost:3000"
    osrm_base_url: str = "https://router.project-osrm.org"
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-2.0-flash"
    whatsapp_verify_token: str = "abhaya-dev-verify-token"
    whatsapp_app_secret: str | None = None
    whatsapp_access_token: str | None = None
    whatsapp_phone_number_id: str | None = None
    log_level: str = "INFO"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        """Return parsed list of allowed CORS origins."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()


def validate_production_settings(settings: Settings) -> None:
    """Reject insecure default secrets or wildcard CORS when running in production."""
    if settings.app_env.strip().lower() != "production":
        return

    secret = settings.jwt_secret_key.strip()
    if len(secret) < 32 or secret.startswith("dev-insecure"):
        raise ValueError(
            "Insecure JWT_SECRET_KEY in production: must be at least 32 characters "
            "and not use the development default."
        )
    if "*" in settings.cors_origin_list:
        raise ValueError(
            "Wildcard '*' is not permitted in CORS_ORIGINS when APP_ENV=production."
        )
