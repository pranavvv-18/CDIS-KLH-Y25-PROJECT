"""Settings, read from environment variables (or a local `.env` file)."""

from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal
from zoneinfo import ZoneInfo

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

# The value shipped in .env.example. Fine for local use, refused in production.
EXAMPLE_JWT_SECRET = "development-only-secret-change-me-please"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: Literal["development", "test", "production"] = "development"
    database_url: str
    jwt_secret: SecretStr

    access_token_minutes: int = Field(15, ge=1, le=60)
    # "Keep me signed in" uses the long lifetime; otherwise the session ends with the browser.
    session_hours: int = Field(12, ge=1)
    remembered_session_days: int = Field(30, ge=1)
    refresh_reuse_grace_seconds: int = Field(10, ge=0, le=60)

    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:5173"]
    public_api_url: str = "http://localhost:8000"
    frontend_url: str = "http://localhost:5173"

    upload_dir: Path = Path("uploads")
    download_url_seconds: int = Field(120, ge=10, le=900)

    password_reset_minutes: int = Field(30, ge=5)
    account_setup_hours: int = Field(72, ge=1)
    # "console" writes links to the server log and is only allowed outside production.
    email_backend: Literal["console", "disabled"] = "disabled"

    rate_limit_enabled: bool = True
    # Reference years and report days follow the organisation's clock. Storage is always UTC.
    organisation_timezone: str = "Asia/Kolkata"
    employee_email_domain: str = "ael-demo.example"

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, v):
        return [o.strip().rstrip("/") for o in v.split(",") if o.strip()] if isinstance(v, str) else v

    @model_validator(mode="after")
    def check_safety(self):
        secret = self.jwt_secret.get_secret_value()
        if len(secret) < 32:
            raise ValueError("JWT_SECRET must be at least 32 characters.")
        if "*" in self.cors_origins:
            raise ValueError("CORS_ORIGINS cannot be a wildcard, because the API uses cookies.")
        if self.is_production:
            if secret == EXAMPLE_JWT_SECRET:
                raise ValueError("Set a private JWT_SECRET in production.")
            if self.email_backend == "console":
                raise ValueError("EMAIL_BACKEND=console writes reset links to the log and is not allowed in production.")
        return self

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def tz(self) -> ZoneInfo:
        return ZoneInfo(self.organisation_timezone)


@lru_cache
def get_settings() -> Settings:
    return Settings()
