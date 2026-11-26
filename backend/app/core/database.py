import logging
from collections.abc import AsyncGenerator

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_settings = get_settings()
engine: AsyncEngine = create_async_engine(
    _settings.database_url,
    pool_pre_ping=True,
)
async_session_factory = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Yield an async database session per request."""
    async with async_session_factory() as session:
        yield session


async def check_db_connection() -> tuple[bool, str | None]:
    """Verify PostgreSQL and PostGIS availability."""
    try:
        async with engine.connect() as conn:
            result = await conn.execute(text("SELECT PostGIS_Version();"))
            postgis_version = result.scalar_one_or_none()
            return True, str(postgis_version) if postgis_version else None
    except Exception as exc:
        logger.warning("Database health check failed: %s", exc)
        return False, None
