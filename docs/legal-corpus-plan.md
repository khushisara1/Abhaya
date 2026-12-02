# ABHAYA — Legal Corpus Expansion, Review & Multilingual Plan

> **Current Status:** The Legal & Safety RAG Assistant (`backend/app/services/rag_store.py` & `chatbot_service.py`) currently supports **English (`en`)** and **Hindi (`hi`)** using curated Indian statutory excerpts and helplines. When no matching source exists in the corpus, it returns `grounded: false` with `provider: "verified-refusal"` and refuses to fabricate statutes.

---

## 1. Current Verified Corpus Baseline (as of 2026-12-03)

Every document in `rag_store.py` must carry a stable `source_id`, `title`, `section`, `jurisdiction`, and `content`:
- **Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 (enacted Dec 2023, effective 1 Jul 2024):**
  - `IN-BNSS-173-ZERO-FIR` — Zero FIR registration regardless of territorial jurisdiction.
  - `IN-BNSS-199-VICTIM-STATEMENT` — Recording statement of woman/victim by a woman police officer / Magistrate.
- **Bharatiya Nyaya Sanhita (BNS), 2023 (effective 1 Jul 2024):**
  - Stalking, assault/outraging modesty, and criminal intimidation provisions.
- **Protection of Women from Domestic Violence Act (PWDVA), 2005**
- **Sexual Harassment of Women at Workplace (POSH) Act, 2013**
- **Information Technology (IT) Act, 2000** (cyber harassment / non-consensual imagery)
- **Official Helplines (India):** `112` (National Emergency), `181` (Women Helpline), `1930` (Cyber Crime Helpline).

---

## 2. Corpus Expansion & Qualified Review Workflow

1. **Authoritative Source Ingestion Only:**
   - Source statutory text exclusively from official gazettes / India Code (`indiacode.nic.in`) and official NCW/MHA helpline advisories.
   - Record the **statute year, amendment date, and verification date** on every corpus entry.
2. **Qualified Legal Review Gate:**
   - Before adding or updating any `CorpusDocument`, a qualified legal reviewer must verify section numbers, applicability, and plain-language summaries against current law (especially BNSS/BNS transitions from CrPC/IPC).
3. **Strict Grounding & Refusal Rule:**
   - Never allow the LLM (`GEMINI_API_KEY`) to answer from parametric memory when `retrieve()` returns zero relevant documents (`grounded: false`, `citations: []`).

---

## 3. Per-Language Expansion & Testing Steps

Before advertising any new language in `ChatbotQueryRequest` (`backend/app/schemas/chatbot.py`) or the frontend UI:
1. **Translation & Legal Terminology Review:** Have a bilingual legal reviewer verify statutory terms and helpline instructions in the target language.
2. **Disclaimer Localization:** Add a verified disclaimer string in `chatbot_service.py` for the new language code.
3. **Automated Per-Language Verification:**
   - Test at least 3 in-corpus queries per language -> assert `grounded is True` and `len(citations) >= 1`.
   - Test at least 2 out-of-corpus queries per language -> assert `grounded is False`, `citations == []`, and `provider == "verified-refusal"`.
   - Test PII redaction (`redact_pii`) on email/phone inputs before external LLM calls.

---

## 4. External LLM Configuration (`.env` Variable Names Only)

- `GEMINI_API_KEY` *(optional)*: When set, synthesizes natural-language answers strictly constrained to retrieved `VERIFIED SOURCES`. When unset or unavailable, `ChatbotService` falls back cleanly to `verified-extractive` mode.
- `GEMINI_MODEL` *(optional, default `gemini-2.0-flash`)*: Target Gemini model identifier.
