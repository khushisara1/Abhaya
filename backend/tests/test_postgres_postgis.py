import os
import subprocess
import sys
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.security import clear_revoked_token_cache, is_jti_revoked
from app.models.revoked_token import RevokedToken
from app.models.user import User
from app.repositories.incident_repository import IncidentRepository

TEST_DB_URL = os.getenv("TEST_DATABASE_URL")


@pytest.mark.skipif(not TEST_DB_URL, reason="TEST_DATABASE_URL not configured")
async def test_postgres_postgis_migrations_spatial_queries_and_constraints() -> None:
    assert TEST_DB_URL is not None
    backend_dir = Path(__file__).resolve().parents[1]
    env = {**os.environ, "DATABASE_URL": TEST_DB_URL}

    # Verify all Alembic migrations apply cleanly to a fresh PostGIS database
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=str(backend_dir),
        env=env,
        check=True,
    )

    engine = create_async_engine(TEST_DB_URL, echo=False)
    session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    try:
        async with session_factory() as db:
            # Verify PostGIS extension is active
            ext = await db.execute(text("SELECT PostGIS_Version();"))
            assert ext.scalar_one()

            # Create user + test unique email constraint
            u = User(
                full_name="PostGIS Tester",
                email=f"postgis-{uuid.uuid4()}@example.com",
                password_hash="hashed",
                role="user",
                preferred_lang="en",
                is_active=True,
            )
            db.add(u)
            await db.commit()
            await db.refresh(u)

            repo = IncidentRepository(db)
            near = await repo.create(
                reporter_id=u.id,
                latitude=28.6139,
                longitude=77.2090,
                category="poor_lighting",
                severity=4,
                description="Near point",
                occurred_at=datetime.now(UTC),
            )
            far = await repo.create(
                reporter_id=u.id,
                latitude=19.0760,
                longitude=72.8777,
                category="other",
                severity=2,
                description="Mumbai far point",
                occurred_at=datetime.now(UTC),
            )

            nearby = await repo.list_nearby_public(
                latitude=28.6140, longitude=77.2091, radius_m=2000.0
            )
            nearby_ids = {item.id for item in nearby}
            assert near.id in nearby_ids
            assert far.id not in nearby_ids

            # Test DB constraint (duplicate email fails with IntegrityError)
            dup = User(
                full_name="Duplicate",
                email=u.email,
                password_hash="hashed",
                role="user",
                preferred_lang="en",
                is_active=True,
            )
            db.add(dup)
            with pytest.raises(IntegrityError):
                await db.commit()
            await db.rollback()

            # Test RevokedToken persistence
            jti = f"jti-{uuid.uuid4()}"
            db.add(RevokedToken(jti=jti, expires_at=datetime.now(UTC) + timedelta(days=1)))
            await db.commit()
            clear_revoked_token_cache()
            assert await is_jti_revoked(db, jti) is True
    finally:
        await engine.dispose()
