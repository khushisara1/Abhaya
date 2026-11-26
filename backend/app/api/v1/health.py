from fastapi import APIRouter, status
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.database import check_db_connection

router = APIRouter(tags=["Health"])


@router.get("/health")
async def health_check() -> JSONResponse:
    """Return service and database health status."""
    settings = get_settings()
    db_ok, postgis_version = await check_db_connection()
    overall_status = "healthy" if db_ok else "degraded"
    http_status = status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE

    return JSONResponse(
        status_code=http_status,
        content={
            "status": overall_status,
            "service": settings.app_name,
            "environment": settings.app_env,
            "database": {
                "connected": db_ok,
                "postgis_version": postgis_version,
            },
        },
    )
