import logging
import re

import httpx

from app.core.config import get_settings
from app.schemas.chatbot import ChatbotQueryResponse, LegalCitation
from app.services.rag_store import CorpusDocument, get_legal_store

logger = logging.getLogger(__name__)

DISCLAIMER_EN = (
    "Disclaimer: This response provides general informational guidance grounded in verified "
    "sources. It is not formal legal advice. In an immediate emergency, call 112."
)
DISCLAIMER_HI = (
    "अस्वीकरण: यह जानकारी सत्यापित स्रोतों पर आधारित सामान्य मार्गदर्शन है, औपचारिक कानूनी सलाह नहीं। "
    "तत्काल आपात स्थिति में 112 पर कॉल करें।"
)


def redact_pii(text: str) -> str:
    """Redact emails and 10+ digit phone numbers before external LLM calls."""
    text = re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "[REDACTED_EMAIL]", text)
    text = re.sub(r"\+?\d[\d\s-]{8,}\d", "[REDACTED_PHONE]", text)
    return text


class ChatbotService:
    """Source-grounded multilingual legal & safety RAG service."""

    async def answer_query(self, query: str, language: str) -> ChatbotQueryResponse:
        disclaimer = DISCLAIMER_HI if language == "hi" else DISCLAIMER_EN
        sanitized_query = redact_pii(query.strip())
        docs = get_legal_store().retrieve(sanitized_query, top_k=3)

        if not docs:
            refusal = (
                "मैं उपलब्ध सत्यापित कानूनी स्रोतों से इस प्रश्न की पुष्टि नहीं कर सका। "
                "आपात स्थिति में कृपया 112 (आपातकालीन सहायता) या 181 (महिला हेल्पलाइन) पर कॉल करें।"
                if language == "hi"
                else "I could not verify an answer for this specific question from the currently "
                "indexed legal sources. For immediate danger, call 112 (Emergency) or 181 "
                "(Women Helpline)."
            )
            return ChatbotQueryResponse(
                answer=refusal,
                language=language,
                grounded=False,
                citations=[],
                disclaimer=disclaimer,
                provider="verified-refusal",
            )

        citations = [
            LegalCitation(
                source_id=d.source_id,
                title=d.title,
                section=d.section,
                jurisdiction=d.jurisdiction,
                excerpt=d.content,
            )
            for d in docs
        ]

        settings = get_settings()
        if settings.gemini_api_key:
            llm_answer = await self._call_gemini(
                query=sanitized_query,
                language=language,
                docs=docs,
                api_key=settings.gemini_api_key,
                model=settings.gemini_model,
            )
            if llm_answer:
                return ChatbotQueryResponse(
                    answer=llm_answer,
                    language=language,
                    grounded=True,
                    citations=citations,
                    disclaimer=disclaimer,
                    provider=f"gemini:{settings.gemini_model}",
                )

        # Grounded extractive fallback (0% hallucination)
        summary_lines = [f"- [{d.section}] {d.content}" for d in docs]
        prefix = (
            "सत्यापित कानूनी और सुरक्षा स्रोतों के आधार पर प्रासंगिक जानकारी:\n"
            if language == "hi"
            else "Based on verified legal and safety sources:\n"
        )
        return ChatbotQueryResponse(
            answer=prefix + "\n".join(summary_lines),
            language=language,
            grounded=True,
            citations=citations,
            disclaimer=disclaimer,
            provider="verified-extractive",
        )

    async def _call_gemini(
        self,
        query: str,
        language: str,
        docs: list[CorpusDocument],
        api_key: str,
        model: str,
    ) -> str | None:
        context = "\n\n".join(
            f"[{d.source_id}] {d.title} ({d.section}): {d.content}" for d in docs
        )
        lang_instruction = (
            "Respond in Hindi (Devanagari script)."
            if language == "hi"
            else "Respond in English."
        )
        prompt = (
            "You are ABHAYA's safety and legal information assistant. "
            "Answer ONLY using the verified sources below. "
            "Do NOT invent laws, section numbers, or helplines. "
            "Cite the source_id(s) in brackets.\n"
            f"{lang_instruction}\n\n"
            f"VERIFIED SOURCES:\n{context}\n\n"
            f"USER QUESTION: {query}"
        )
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(
                    url,
                    params={"key": api_key},
                    json={"contents": [{"parts": [{"text": prompt}]}]},
                )
                resp.raise_for_status()
                data = resp.json()
                candidates = data.get("candidates", [])
                if candidates:
                    parts = candidates[0].get("content", {}).get("parts", [])
                    if parts and isinstance(parts[0].get("text"), str):
                        return parts[0]["text"].strip()
        except Exception as exc:
            logger.warning("Gemini API call failed, falling back to extractive RAG: %s", exc)
        return None
