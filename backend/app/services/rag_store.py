import json
import logging
from dataclasses import dataclass
from pathlib import Path

logger = logging.getLogger(__name__)

CORPUS_PATH = Path(__file__).resolve().parent.parent / "data" / "verified_legal_corpus.json"


@dataclass
class CorpusDocument:
    source_id: str
    title: str
    section: str
    jurisdiction: str
    language: str
    keywords: list[str]
    content: str


class VerifiedLegalStore:
    """Verified legal corpus retriever backed by ChromaDB with deterministic fallback."""

    def __init__(self, corpus_path: Path = CORPUS_PATH) -> None:
        self.corpus_path = corpus_path
        self.documents = self._load_corpus()
        self._collection = self._init_chromadb()

    def _load_corpus(self) -> list[CorpusDocument]:
        if not self.corpus_path.exists():
            return []
        raw = json.loads(self.corpus_path.read_text(encoding="utf-8"))
        return [CorpusDocument(**item) for item in raw]

    def _init_chromadb(self):  # type: ignore[no-untyped-def]
        try:
            import chromadb

            client = chromadb.Client()
            collection = client.get_or_create_collection(name="abhaya_verified_legal")
            if collection.count() == 0 and self.documents:
                collection.add(
                    ids=[doc.source_id for doc in self.documents],
                    documents=[
                        f"{doc.title} {doc.section} {' '.join(doc.keywords)} {doc.content}"
                        for doc in self.documents
                    ],
                    metadatas=[
                        {
                            "source_id": doc.source_id,
                            "title": doc.title,
                            "section": doc.section,
                            "jurisdiction": doc.jurisdiction,
                        }
                        for doc in self.documents
                    ],
                )
            return collection
        except Exception as exc:
            logger.info("ChromaDB unavailable, using deterministic keyword retriever: %s", exc)
            return None

    def retrieve(self, query: str, top_k: int = 3) -> list[CorpusDocument]:
        """Retrieve relevant verified documents; returns empty list if no match."""
        stopwords = {
            "the", "is", "are", "was", "were", "in", "on", "at", "of", "to", "for",
            "and", "or", "an", "as", "by", "what", "when", "where", "who", "how", "can",
            "could", "should", "would", "do", "does", "did", "me", "my", "i", "a",
        }
        q_lower = query.lower()
        q_tokens = {
            tok.strip("?,.;:!")
            for tok in q_lower.split()
            if len(tok.strip("?,.;:!")) >= 3 and tok.strip("?,.;:!") not in stopwords
        }

        scored: list[tuple[int, CorpusDocument]] = []
        for doc in self.documents:
            score = 0
            for kw in doc.keywords:
                if kw.lower() in q_lower:
                    score += 3
            haystack = f"{doc.title} {doc.section} {doc.content}".lower()
            for tok in q_tokens:
                if tok in haystack:
                    score += 1
            if score >= 2:
                scored.append((score, doc))

        if scored:
            scored.sort(key=lambda item: item[0], reverse=True)
            return [doc for _, doc in scored[:top_k]]

        if self._collection is not None and q_tokens:
            try:
                res = self._collection.query(
                    query_texts=[query], n_results=min(top_k, len(self.documents))
                )
                ids = res.get("ids", [[]])[0]
                distances = res.get("distances", [[]])[0]
                by_id = {d.source_id: d for d in self.documents}
                matched = [
                    by_id[doc_id]
                    for doc_id, dist in zip(ids, distances, strict=False)
                    if doc_id in by_id and dist < 1.35
                ]
                return matched
            except Exception:
                return []

        return []


_store: VerifiedLegalStore | None = None


def get_legal_store() -> VerifiedLegalStore:
    global _store
    if _store is None:
        _store = VerifiedLegalStore()
    return _store
