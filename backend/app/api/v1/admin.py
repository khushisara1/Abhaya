import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_roles
from app.models.incident import IncidentReport
from app.models.sos import SOSEvent
from app.models.user import User
from app.repositories.audit_repository import AuditRepository
from app.schemas.admin import (
    AdminIncidentItem,
    AdminOverviewMetrics,
    AuditLogResponse,
    CorpusDocumentMeta,
    IncidentModerationRequest,
)
from app.services.rag_store import get_legal_store

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/overview", response_model=AdminOverviewMetrics)
async def get_admin_overview(
    actor: User = Depends(require_roles("admin", "authority")),
    db: AsyncSession = Depends(get_db),
) -> AdminOverviewMetrics:
    """Return aggregated non-PII platform metrics (audit-logged)."""
    total_users = (await db.execute(select(func.count()).select_from(User))).scalar_one() or 0
    active_sos = (
        await db.execute(
            select(func.count()).select_from(SOSEvent).where(SOSEvent.status == "ACTIVE")
        )
    ).scalar_one() or 0
    pending_inc = (
        await db.execute(
            select(func.count())
            .select_from(IncidentReport)
            .where(IncidentReport.moderation_status == "PENDING")
        )
    ).scalar_one() or 0
    verified_inc = (
        await db.execute(
            select(func.count())
            .select_from(IncidentReport)
            .where(IncidentReport.moderation_status == "VERIFIED")
        )
    ).scalar_one() or 0

    await AuditRepository(db).record(
        actor_id=actor.id,
        action="VIEW_ADMIN_OVERVIEW",
        target_type="platform",
        target_id="overview",
    )

    return AdminOverviewMetrics(
        total_users=int(total_users),
        active_sos_count=int(active_sos),
        pending_incidents_count=int(pending_inc),
        verified_incidents_count=int(verified_inc),
    )


@router.get("/incidents/pending", response_model=list[AdminIncidentItem])
async def list_pending_incidents(
    _actor: User = Depends(require_roles("admin", "authority")),
    db: AsyncSession = Depends(get_db),
) -> list[AdminIncidentItem]:
    """List pending community incident reports for moderation (without reporter PII)."""
    result = await db.execute(
        select(IncidentReport)
        .where(IncidentReport.moderation_status == "PENDING")
        .order_by(desc(IncidentReport.created_at))
        .limit(100)
    )
    return [AdminIncidentItem.model_validate(item) for item in result.scalars().all()]


@router.patch("/incidents/{incident_id}", response_model=AdminIncidentItem)
async def moderate_incident(
    incident_id: uuid.UUID,
    payload: IncidentModerationRequest,
    actor: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
) -> AdminIncidentItem:
    """Verify or reject a pending incident report and record an immutable audit log."""
    result = await db.execute(select(IncidentReport).where(IncidentReport.id == incident_id))
    report = result.scalar_one_or_none()
    if not report:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Incident report not found",
        )

    previous_status = report.moderation_status
    report.moderation_status = payload.moderation_status
    await db.commit()
    await db.refresh(report)

    await AuditRepository(db).record(
        actor_id=actor.id,
        action="MODERATE_INCIDENT",
        target_type="incident_report",
        target_id=str(report.id),
        metadata={"from": previous_status, "to": payload.moderation_status},
    )
    return AdminIncidentItem.model_validate(report)


@router.get("/corpus", response_model=list[CorpusDocumentMeta])
async def list_legal_corpus(
    _actor: User = Depends(require_roles("admin", "authority")),
) -> list[CorpusDocumentMeta]:
    """Return metadata for verified legal & safety RAG documents."""
    return [
        CorpusDocumentMeta(
            source_id=d.source_id,
            title=d.title,
            section=d.section,
            jurisdiction=d.jurisdiction,
            language=d.language,
        )
        for d in get_legal_store().documents
    ]


@router.get("/audit-logs", response_model=list[AuditLogResponse])
async def list_audit_logs(
    _actor: User = Depends(require_roles("admin")),
    db: AsyncSession = Depends(get_db),
) -> list[AuditLogResponse]:
    """Return recent immutable administrative audit logs."""
    logs = await AuditRepository(db).list_recent(limit=50)
    return [AuditLogResponse.model_validate(entry) for entry in logs]
