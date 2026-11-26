# ABHAYA (SurakshaAI) — Persistent Working Memory

> **Document Responsibility:** This is the persistent working memory for all future AI coding sessions on **ABHAYA (SurakshaAI)**. Read this file first in every session to avoid rediscovering decisions, rules, or progress.

---

## 1. Project Snapshot

- **Project Name:** ABHAYA (by SurakshaAI)
- **Purpose:** AI-powered personal safety & threat intelligence platform (*"Safety Shouldn't Require Unlocking Your Phone."*).
- **Current Development Stage:** Phase 1 Scaffolding & Baseline Complete (awaiting Docker Desktop start for `T1.2` live PostGIS verification)
- **Current Phase:** Phase 1 — Environment & Infrastructure Setup → Next: Verify `T1.2` & start Phase 2 (`T2.1`)
- **Overall Status:** `backend/` (FastAPI + Ruff + Pytest), `frontend/` (Next.js 15 + TS + Tailwind v4 + PWA + `design.md` tokens), `docker-compose.yml`, `.env.example` templates, and `.github/workflows/ci.yml` are created and verified.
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

- **Phase 1 — Environment & Infrastructure Setup (`T1.1`, `T1.3`, `T1.4`, `T1.5` Completed; `T1.2` In Progress):**
  - Created `.gitignore`, `.env.example`, `backend/.env.example`, `frontend/.env.example`, and `docker-compose.yml` (`postgis/postgis:16-3.4`).
  - Built FastAPI backend skeleton (`backend/app/main.py`, `core/config.py`, `core/logging.py`, `core/database.py`, `middleware/request_id.py`, `api/v1/health.py`) and verified `ruff check` + `pytest` (2/2 passing).
  - Built Next.js 15 + TypeScript + Tailwind v4 + PWA shell (`frontend/src/app/layout.tsx`, `page.tsx`, `styles/tokens.css`, `components/ui/Skeleton.tsx`, `public/manifest.json`, `public/sw.js`) and verified `next lint`, `tsc --noEmit`, and `next build`.
  - Created `.github/workflows/ci.yml`.

---

## 3. Current Work

- **Active Tasks:** `T1.2` — `docker-compose.yml` is ready; `docker compose up -d` could not connect because Docker Desktop is not currently running on the host (`//./pipe/dockerDesktopLinuxEngine` not found).
- **Current Blockers:** Docker Desktop needs to be started on Windows before running `docker compose up -d` and `SELECT PostGIS_Version();` (also needed for Phase 2 Alembic migrations).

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
- **Repository State:** Phase 1 baseline code is in place. `T1.2` live PostGIS container verification is deferred until Docker Desktop is started.

---

## 8. Next Actions (Ordered)

1. **`T1.2` (Verify):** Start Docker Desktop, run `docker compose up -d`, and verify `SELECT PostGIS_Version();` + `GET /api/v1/health` returns `200 healthy`.
2. **`T2.1`:** Add Alembic and implement `USERS` + `GUARDIAN_LINKS` database models and initial migration.
3. **`T2.2`:** Implement `/api/v1/auth/*` registration, login, password hashing, and JWT/refresh token rotation.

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
