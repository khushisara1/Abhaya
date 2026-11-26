from typing import Literal

from pydantic import BaseModel, Field


class ChatbotQueryRequest(BaseModel):
    query: str = Field(min_length=2, max_length=1000)
    language: Literal["en", "hi"] = "en"


class LegalCitation(BaseModel):
    source_id: str
    title: str
    section: str
    jurisdiction: str
    excerpt: str


class ChatbotQueryResponse(BaseModel):
    answer: str
    language: str
    grounded: bool
    citations: list[LegalCitation]
    disclaimer: str
    provider: str
