"""Runs migrations with the same DATABASE_URL as the application."""

from sqlalchemy import create_engine

import app.db.models  # noqa: F401  Registers every table.
from alembic import context
from app.core.config import get_settings
from app.db.base import Base


def render_item(kind, obj, _autogen):
    """Write our enum columns as plain text columns, so migrations do not import application code."""
    if kind == "type" and type(obj).__name__ == "EnumText":
        return "sa.String(length=24)"
    return False


def run(connection=None, **options) -> None:
    context.configure(connection=connection, target_metadata=Base.metadata, render_item=render_item, **options)
    with context.begin_transaction():
        context.run_migrations()


url = get_settings().database_url
if context.is_offline_mode():
    run(url=url, literal_binds=True)
else:
    engine = create_engine(url, connect_args={"connect_timeout": 10})
    with engine.connect() as connection:
        run(connection)
    engine.dispose()
