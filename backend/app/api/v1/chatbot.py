from fastapi import APIRouter, Depends

from app.core.dependencies import get_current_user
from app.middleware.rate_limit import RateLimiter
from app.models.user import User
from app.schemas.chatbot import ChatbotQueryRequest, ChatbotQueryResponse
from app.services.chatbot_service import ChatbotService

router = APIRouter(prefix="/chatbot", tags=["Legal & Safety Chatbot"])
chatbot_rate_limiter = RateLimiter(max_requests=20, window_seconds=60)


@router.get("/languages")
async def get_supported_languages() -> dict[str, list[dict[str, str]]]:
    """Return supported languages for the legal & safety chatbot."""
    return {
        "languages": [
            {"code": "en", "label": "English"},
            {"code": "hi", "label": "Hindi (हिन्दी)"},
        ]
    }


@router.post(
    "/query",
    response_model=ChatbotQueryResponse,
    dependencies=[Depends(chatbot_rate_limiter)],
)
async def query_legal_chatbot(
    payload: ChatbotQueryRequest,
    _current_user: User = Depends(get_current_user),
) -> ChatbotQueryResponse:
    """Answer a legal or safety query grounded strictly in verified sources."""
    return await ChatbotService().answer_query(payload.query, payload.language)
