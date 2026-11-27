# ABHAYA (SurakshaAI) — Persistent Working Memory

> **Document Responsibility:** This is the persistent working memory for all future AI coding sessions on **ABHAYA (SurakshaAI)**. Read this file first in every session to avoid rediscovering decisions, rules, or progress.

---

## 1. Project Snapshot

- **Project Name:** ABHAYA (by SurakshaAI)
- **Purpose:** AI-powered personal safety & threat intelligence platform (*"Safety Shouldn't Require Unlocking Your Phone."*).
- **Current Development Stage:** Phase 10 In Progress (Deployment Artifacts & Legal/404 Pages Ready; Live Hosting Pending)
- **Current Phase:** Phase 10 — Deployment & Launch Preparation (`T10.1`–`T10.3` In Progress)
- **Overall Status:** Phases 0–9 complete; `backend/Dockerfile`, `frontend/Dockerfile`, `docs/deployment.md`, `/privacy`, `/terms`, `not-found.tsx`, and updated `docs/ending.md` are in place. Live production provisioning, backup restore drill, and Lighthouse/screen-reader audit remain pending deployment to a live domain.
- **Architectural Direction:** Next.js + TypeScript PWA (`frontend/`), Python + FastAPI (`backend/`), PostgreSQL + PostGIS, on-device TensorFlow.js + Web Audio API, LangChain + ChromaDB RAG, Leaflet.js mapping, WebSockets, and WhatsApp Business API/Twilio.
- **Critical Constraints:**
  - Browsers/PWAs cannot guarantee continuous background microphone access when locked or backgrounded.
  - Raw microphone audio must never leave the device by default.
  - Legal chatbot must strictly cite verified sources and never fabricate laws.
  - Admins must never have unrestricted access to private personal data or live locations.

---

## 2. Completed Work

- **Phase 0 — Project Foundation (`T0.1`–`T0.4`):**
  - Inspected empty workspace at `c:\Users\khushi\Desktop\PROJECTS\ABHAYA`.
  - Created [`docs/rules.md`](./rules.md) — Engineering, security, privacy, AI, and code quality rulebook.
  - Created [`docs/design.md`](./design.md) — Brand tokens, 60/30/10 colour distribution, typography, components, skeleton loaders, WCAG 2.2 AA baseline.
  - Created [`docs/prd.md`](./prd.md) — Target users, personas, functional/non-functional requirements, RBAC, user journeys, MVP vs future scope, proposed metrics.
  - Created [`docs/architecture.md`](./architecture.md) — Tech stack evaluation, Mermaid system & sequence diagrams, ER diagram, API groups, folder structure, security, scalability, and ADRs.
  - Created [`docs/task.md`](./task.md) — Phased execution roadmap (Phases 0–11).
  - Created [`docs/memory.md`](./memory.md) — Persistent session memory & maintenance protocol.
  - Created [`docs/ending.md`](./ending.md) — Post-completion release checklist (for final release phase only).
  - Created [`README.md`](../README.md) — Repository entry point and documentation index.

- **Phase 1 — Environment & Infrastructure Setup (`T1.1`–`T1.5` Completed):**
  - Created `.gitignore`, `.env.example`, `backend/.env.example`, `frontend/.env.example`, and `docker-compose.yml` (`postgis/postgis:16-3.4`).
  - Connected Supabase PostgreSQL + PostGIS (`3.3 USE_GEOS=1 USE_PROJ=1 USE_STATS=1`) via gitignored `backend/.env`.
  - Built FastAPI backend skeleton (`backend/app/main.py`, `core/config.py`, `core/logging.py`, `core/database.py`, `middleware/request_id.py`, `api/v1/health.py`) and verified `ruff check` + `pytest` (2/2 passing).
  - Built Next.js 15 + TypeScript + Tailwind v4 + PWA shell (`frontend/src/app/layout.tsx`, `page.tsx`, `styles/tokens.css`, `components/ui/Skeleton.tsx`, `public/manifest.json`, `public/sw.js`) and verified `next lint`, `tsc --noEmit`, and `next build`.
  - Created `.github/workflows/ci.yml`.

- **Phase 2 — Authentication & User Management (`T2.1`–`T2.4` Completed):**
  - Added `User` and `GuardianLink` SQLAlchemy models (`backend/app/models/`) and Alembic async migrations (`backend/alembic/versions/20261127_0001_create_users_and_guardian_links.py`), verified `upgrade`/`downgrade`/`upgrade` on Supabase.
  - Implemented Argon2id hashing, JWT access + rotating `HttpOnly` refresh tokens (`backend/app/core/security.py`), sliding-window rate limiter (`backend/app/middleware/rate_limit.py`), RBAC guards (`backend/app/core/dependencies.py`), `/api/v1/auth/*`, `/api/v1/users/me`, and `/api/v1/guardians/*`.
  - Built frontend `AuthProvider`, `/login`, `/register`, and `/guardians` UI (`frontend/src/app/`).
  - Verified `ruff check` + `pytest` (4/4 passing) and `next lint`, `tsc --noEmit`, `next build`.

- **Phase 3 — Core SOS System (`T3.1`–`T3.4` Completed):**
  - Added `SOSEvent` & `SOSLocation` (PostGIS Geography Point 4326) models and Alembic migration (`20261127_0002_create_sos_tables.py`), applied to Supabase.
  - Implemented `/api/v1/sos/*` endpoints, `SOSService`, `NotificationService` (bounded retries), and authenticated `SOSWebSocketManager` (`/api/v1/ws/sos/{id}`).
  - Built frontend offline SOS queue (`frontend/src/features/sos/offlineQueue.ts`), `/sos`, and `/guardian-dashboard` UI.
  - Verified `ruff check` + `pytest` (5/5 passing) and `next lint`, `tsc --noEmit`, `next build`.

- **Phase 4 — AI Acoustic Detection (`T4.1`–`T4.4` Completed):**
  - Documented evaluation methodology, FP/FN targets, and limitations in `docs/acoustic-model-evaluation.md`, and native background audio spike (`ADR-008`) in `docs/architecture.md`.
  - Installed `@tensorflow/tfjs` and implemented on-device Web Audio + TF.js inference (`frontend/src/features/acoustic-detector/model.ts`, `audioEngine.ts`) with zero audio upload.
  - Built `/acoustic` consent gate, browser background limitation disclosure, cancellable pre-SOS grace countdown, and `ACOUSTIC` SOS integration.
  - Verified `next lint`, `tsc --noEmit`, and `next build` pass cleanly.

- **Phase 5 — Geospatial Intelligence (`T5.1`–`T5.4` Completed):**
  - Accepted `ADR-006` (OSM Tiles + OSRM pedestrian routing with fallback corridor).
  - Added `IncidentReport` model + migration (`20261127_0003_create_incident_reports.py`) applied on Supabase, `/api/v1/incidents` (anonymized public `/nearby`), `SafeRouteService` (`/api/v1/routes/safe`), and Leaflet.js `/safe-map` UI.
- **Phase 6 — Legal & Safety RAG Chatbot (`T6.1`–`T6.4` Completed):**
  - Accepted `ADR-005` (Google Gemini API + verified-extractive fallback).
  - Curated `verified_legal_corpus.json` (BNS/BNSS/POSH/PWDVA/official helplines), built `VerifiedLegalStore` (ChromaDB + deterministic retriever), `ChatbotService` (PII redaction, 0-hallucination refusal, disclaimers), `/api/v1/chatbot/query`, and `/chatbot` UI.
  - Verified `ruff check` + `pytest` (7/7 passing) and `next lint`, `tsc --noEmit`, `next build`.

- **Phase 7 — WhatsApp Integration (`T7.1`–`T7.3` Completed):**
  - Accepted `ADR-007` (Official Meta WhatsApp Cloud API) in `docs/architecture.md`.
  - Implemented `whatsapp_client.py` (HMAC-SHA256 `X-Hub-Signature-256` verification + Graph API sender), `webhooks.py` (`GET`/`POST /api/v1/webhooks/whatsapp`), `WhatsAppService` (`SOS`, `CHECK_IN`, multilingual `LEGAL_QUERY`), and outbound guardian WhatsApp alert hook in `NotificationService`.
  - Verified `ruff check` + `pytest` (8/8 passing).

- **Phase 8 — Administrative & Institutional Dashboards (`T8.1`–`T8.3` Completed):**
  - Added immutable `AuditLog` model, Alembic migration (`20261127_0004_create_audit_logs.py`) applied on Supabase, and append-only `AuditRepository`.
  - Built RBAC-restricted `/api/v1/admin/*` endpoints (`overview`, `incidents/pending`, `incidents/{id}`, `corpus`, `audit-logs`) and `/admin` UI portal.
  - Verified `ruff check` + `pytest` (9/9 passing) and `next lint`, `tsc --noEmit`, `next build`.

- **Phase 9 — Integration & Testing (`T9.1`–`T9.4` Completed):**
  - Added cross-feature E2E & rate-limit test suite (`backend/tests/test_e2e_phase9.py`).
  - Ran frontend secret scan (0 leaks), `ruff check` + `pytest` (10/10 passing), and `next lint`, `tsc --noEmit`, `next build` (all 13 routes built).
  - Documented audit scope and findings in `docs/phase9-audit-report.md`.

- **Phase 10 — Deployment & Launch Preparation (`T10.1` Completed; `T10.2`–`T10.3` In Progress):**
  - Deployed live to **Vercel** (`https://abhaya-chi.vercel.app`) and **Render** (`https://abhaya-k1b8.onrender.com`) with **Supabase** PostGIS.
  - Verified live `GET /api/v1/health` (`200 healthy`, `environment: production`, `CORS=https://abhaya-chi.vercel.app`, PostGIS `3.3`) and frontend routes (`/`, `/privacy`, `/terms`, `/sos`, `/safe-map`, `/chatbot`, custom `404`).
  - Remaining for `T10.2`–`T10.3`: user to add external uptime monitor, verify Supabase backup/restore, and run live Lighthouse/a11y check.

---

## 3. Current Work

- **Active Tasks:** `T10.2` & `T10.3` — Live production deployment verified; remaining items are external uptime monitor, Supabase backup drill, and live Lighthouse/screen-reader check.
- **Current Blockers:** None.

---

## 4. Pending Work (Prioritized)

1. **Phase 1 (`T1.1`–`T1.5`):** Environment & Infrastructure Setup (Git init, Docker PostgreSQL+PostGIS, FastAPI skeleton, Next.js PWA shell with `design.md` tokens, CI).
2. **Phase 2 (`T2.1`–`T2.4`):** Authentication, RBAC, User Profiles, and Guardian Linking.
3. **Phase 3 (`T3.1`–`T3.4`):** Core Live SOS System, WebSockets, Notifications, and Guardian Dashboard.
4. **Phase 4 (`T4.1`–`T4.4`):** On-Device AI Acoustic Distress Detector + Native Background Audio Spike.
5. **Phase 5 (`T5.1`–`T5.4`):** Geospatial Intelligence, Hotspot Map & Safe-Route Engine (requires ADR-006).
6. **Phase 6 (`T6.1`–`T6.4`):** Multilingual Legal & Safety RAG Chatbot (requires ADR-005).
7. **Phase 7 (`T7.1`–`T7.3`):** WhatsApp Safety Companion (requires ADR-007).
8. **Phases 8–11 (`T8.1`–`T11.2`):** Admin Dashboards, Integration/Security/Accessibility Testing, Deployment, and Post-Launch.

---

## 5. Permanent Project Rules (Summary)

> **Authoritative Source:** [`docs/rules.md`](./rules.md). Never create conflicting rules here.

- Never expose secrets in frontend code or commit `.env` files to Git.
- Validate all incoming payloads (Pydantic / TypeScript) and enforce RBAC + ownership checks on every endpoint.
- Obtain explicit consent for microphone and geolocation; never upload raw microphone audio by default.
- Ground all legal chatbot answers in verified sources; never fabricate laws or claim 100% distress detection reliability.
- Use skeleton loaders for async UI; target WCAG 2.2 AA accessibility.
- Any deviation from `rules.md` or `architecture.md` must be documented and justified before implementation.

---

## 6. Architectural Decisions (Summary)

> **Authoritative Source:** [`docs/architecture.md`](./architecture.md#10-architecture-decision-records-adrs). Never silently overwrite an established ADR.

- **Confirmed:** Next.js + TypeScript PWA (ADR-001), Python + FastAPI (ADR-002), PostgreSQL + PostGIS (ADR-003), On-device TensorFlow.js + Web Audio API (ADR-004), Leaflet.js, LangChain + ChromaDB, WebSockets.
- **Pending Evaluation:**
  - **ADR-005:** LLM Provider for Multilingual RAG.
  - **ADR-006:** Routing Engine & Map Tile Provider.
  - **ADR-007:** WhatsApp Provider (Direct Meta Cloud API vs Twilio BSP).

---

## 7. Known Issues, Limitations & Unresolved Decisions

- **Browser/PWA Background Mic Limitation:** Mobile browsers suspend `AudioContext` and mic capture when backgrounded or screen-locked; native wrapper investigation is tracked in `T4.4`.
- **Unresolved Vendor Decisions:** ADR-005 (LLM), ADR-006 (Routing/Tiles), and ADR-007 (WhatsApp provider) must be resolved before Phases 6, 5, and 7 respectively.
- **Repository State:** Phases 0–9 are complete and verified. Ready for Phase 10 (`T10.1`–`T10.3` Deployment & Release Checklist).

---

## 8. Next Actions (Ordered)

1. **`T10.1` & `T10.2`:** Configure production hosting, secrets, monitoring, and backup restore drills.
2. **`T10.3`:** Execute the final pre-release checklist in `docs/ending.md`.

---

## 9. Memory Maintenance Protocol (Mandatory for All Future Sessions)

1. **Read `memory.md`** before beginning any development work.
2. **Read `rules.md`** before making implementation decisions.
3. **Read relevant parts of `prd.md` and `architecture.md`** before working on a feature.
4. **Read `task.md`** to identify the current task.
5. Do not unnecessarily reread the entire project when the required context is already accurately documented.
6. Inspect actual code and configuration when validating implementation status.
7. Update `memory.md` after completing meaningful work.
8. Update `task.md` whenever task status changes.
9. Record new architectural decisions in `architecture.md`.
10. Record important discoveries, blockers, and unresolved questions.
11. Never claim work has been completed without verification.
12. Keep memory concise, structured, and current.

### End-of-Session Checklist
At the end of every future development session:
- Record completed work with file references.
- Update current progress and blockers.
- Record unresolved issues.
- Update task statuses in `task.md`.
- Define the next recommended actions.
- Ensure `memory.md` reflects the **actual state of the repository**, not an imagined state.
