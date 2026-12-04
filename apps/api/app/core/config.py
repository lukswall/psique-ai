from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Psique AI API"
    environment: str = "development"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/psique"
    cors_origins: list[str] = ["http://localhost:3000"]
    log_level: str = "INFO"

    supabase_url: str = ""
    supabase_jwt_aud: str = "authenticated"
    supabase_service_role_key: str = ""
    frontend_url: str = "http://localhost:3000"

    @property
    def supabase_issuer(self) -> str:
        return f"{self.supabase_url.rstrip('/')}/auth/v1"

    @property
    def supabase_jwks_url(self) -> str:
        return f"{self.supabase_issuer}/.well-known/jwks.json"

    @property
    def supabase_admin_url(self) -> str:
        return f"{self.supabase_issuer}/admin"


@lru_cache
def get_settings() -> Settings:
    return Settings()
