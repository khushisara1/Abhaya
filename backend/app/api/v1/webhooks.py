import json

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    HTTPException,
    Query,
    Request,
    Response,
    status,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.integrations.whatsapp_client import verify_whatsapp_signature
from app.middleware.rate_limit import RateLimiter
from app.services.whatsapp_service import WhatsAppService

router = APIRouter(prefix="/webhooks", tags=["Webhooks"])
webhook_rate_limiter = RateLimiter(max_requests=60, window_seconds=60)


@router.get("/whatsapp")
async def verify_whatsapp_webhook(
    hub_mode: str = Query(alias="hub.mode"),
    hub_verify_token: str = Query(alias="hub.verify_token"),
    hub_challenge: str = Query(alias="hub.challenge"),
) -> Response:
    """Handle Meta WhatsApp webhook subscription verification challenge."""
    settings = get_settings()
    if hub_mode == "subscribe" and hub_verify_token == settings.whatsapp_verify_token:
        return Response(content=hub_challenge, media_type="text/plain")
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Invalid WhatsApp webhook verification token",
    )


@router.post("/whatsapp", dependencies=[Depends(webhook_rate_limiter)])
async def receive_whatsapp_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
) -> dict[str, object]:
    """Verify cryptographic signature and process inbound WhatsApp messages."""
    settings = get_settings()
    raw_body = await request.body()
    signature = request.headers.get("X-Hub-Signature-256")

    if not verify_whatsapp_signature(raw_body, signature, settings.whatsapp_app_secret):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid or missing WhatsApp webhook signature",
        )

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except (ValueError, UnicodeDecodeError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid JSON webhook payload",
        ) from exc

    outcomes = await WhatsAppService(db).handle_webhook_payload(payload, background_tasks)
    return {"status": "processed", "outcomes": outcomes}
