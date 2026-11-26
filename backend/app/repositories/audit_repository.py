import uuid

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit_log import AuditLog


class AuditRepository:
    """Append-only repository for immutable administrative audit logs."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def record(
        self,
        actor_id: uuid.UUID,
        action: str,
        target_type: str,
        target_id: str,
        metadata: dict[str, object] | None = None,
    ) -> AuditLog:
        entry = AuditLog(
            actor_id=actor_id,
            action=action,
            target_type=target_type,
            target_id=target_id,
            metadata_json=metadata or {},
        )
        self.db.add(entry)
        await self.db.commit()
        await self.db.refresh(entry)
        return entry

    async def list_recent(self, limit: int = 50) -> list[AuditLog]:
        result = await self.db.execute(
            select(AuditLog).order_by(desc(AuditLog.created_at)).limit(limit)
        )
        return list(result.scalars().all())
