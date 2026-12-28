from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.errors import add_error_handlers
from app.core.logging import configure_logging
from app.core.middleware import RequestMiddleware
from app.core.permissions import DB


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging()
    app = FastAPI(
        title="Aparna Grievance Management System API",
        description="Academic prototype with fictional data. Not an official Aparna Enterprises product.",
        version="1.0.0",
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None,
        openapi_url=None if settings.is_production else "/openapi.json",
    )
    app.add_middleware(RequestMiddleware)
    app.add_middleware(  # Added last, so it is outermost.
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH"],
        allow_headers=["Authorization", "Content-Type"],
        expose_headers=["X-Request-ID", "Retry-After"],
        max_age=600,
    )
    add_error_handlers(app)
    app.include_router(api_router)

    @app.get("/health", tags=["Health"])
    def health(db: DB) -> dict[str, str]:
        """Answers only when the database does."""
        db.execute(text("SELECT 1"))
        return {"status": "ok"}

    return app


app = create_app()
