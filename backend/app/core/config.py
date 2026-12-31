from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings. DATABASE_URL is required: the app fails at start if it is missing."""

    app_env: str = "development"
    database_url: str
    allowed_origins: str = "http://localhost:5173"
    cookie_secure: bool = False
    session_days: int = 7
    enable_network_checks: bool = False
    trust_proxy_headers: bool = False
    urlhaus_auth_key: str = ""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    @property
    def origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        return self.app_env.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
