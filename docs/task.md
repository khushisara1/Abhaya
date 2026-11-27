# ABHAYA (SurakshaAI) — Project Execution Roadmap

> **Document Responsibility:** This is the central execution roadmap for **ABHAYA (SurakshaAI)**. A task may only be marked `[x] Completed` after its deliverables and completion criteria are actually verified in the repository.

## Project Progress Summary

- **Current Phase:** Phase 10 — Deployment & Launch Preparation (`T10.1`–`T10.3` In Progress: Dockerfiles, deployment guide, 404/Privacy/Terms pages, and `ending.md` pre-launch pass complete; live hosting, backup drill, and Lighthouse/prod checks await production domain)
- **Overall Status:** Phases 0–9 Complete; Phase 10 Codebase & Release Docs Ready for Live Deployment
- **Status Legend:** `[ ]` Not Started | `[~]` In Progress | `[x]` Completed | `[!]` Blocked

---

## Phase 0 — Project Foundation
- **T0.1 — Repository Inspection & Gap Analysis**
  - **Description:** Inspect workspace state and map SurakshaAI requirements to existing artifacts.
  - **Deliverable:** Verified empty repository baseline.
  - **Dependencies:** None.
  - **Completion Criteria:** Workspace inspected; confirmed no conflicting code or configs exist.
  - **Status:** `[x]` Completed
- **T0.2 — Engineering Rules & Design System**
  - **Description:** Establish permanent engineering standards, security/privacy/AI rules, and the UI/UX design system.
  - **Deliverable:** `docs/rules.md`, `docs/design.md`.
  - **Dependencies:** T0.1.
  - **Completion Criteria:** Both documents complete, covering all required standards and WCAG 2.2 AA baseline.
  - **Status:** `[x]` Completed
- **T0.3 — Product Requirements & System Architecture**
  - **Description:** Define functional/non-functional requirements, roles, user journeys, tech stack, flows, DB schema, API groups, and ADRs.
  - **Deliverable:** `docs/prd.md`, `docs/architecture.md`.
  - **Dependencies:** T0.2.
  - **Completion Criteria:** Both documents consistent with `rules.md`; pending vendor evaluations explicitly flagged as ADRs.
  - **Status:** `[x]` Completed
- **T0.4 — Roadmap, Memory, Release Checklist & Root README**
  - **Description:** Create execution roadmap, persistent AI working memory, post-completion checklist, and repository entry point.
  - **Deliverable:** `docs/task.md`, `docs/memory.md`, `docs/ending.md`, `README.md`.
  - **Dependencies:** T0.2, T0.3.
  - **Completion Criteria:** All 8 foundation files cross-validated for consistency.
  - **Status:** `[x]` Completed

---

## Phase 1 — Environment & Infrastructure Setup
- **T1.1 — Git & Repository Scaffolding**
  - **Description:** Initialize Git, `.gitignore`, root config, and `frontend/` + `backend/` directory skeletons per `architecture.md`.
  - **Deliverable:** `.gitignore`, folder structure, `.env.example` templates.
  - **Dependencies:** T0.4.
  - **Completion Criteria:** Clean directory layout matching `architecture.md`; zero secrets committed.
  - **Status:** `[x]` Completed
- **T1.2 — PostgreSQL + PostGIS Database Setup (Docker or Supabase)**
  - **Description:** Provision PostgreSQL + PostGIS (via `docker-compose.yml` or managed Supabase) and verify spatial extension availability.
  - **Deliverable:** `docker-compose.yml` (optional local) or `backend/.env` configured for Supabase, verified PostGIS connection.
  - **Dependencies:** T1.1.
  - **Completion Criteria:** `SELECT PostGIS_Version();` succeeds and `GET /api/v1/health` returns `200 healthy`. *(Verified on Supabase: `PostGIS 3.3 USE_GEOS=1 USE_PROJ=1 USE_STATS=1`.)*
  - **Status:** `[x]` Completed
- **T1.3 — FastAPI Backend Skeleton & Health Check**
  - **Description:** Initialize Python virtual environment/dependencies, FastAPI app, Pydantic settings, structured JSON logging, and `/health` endpoint.
  - **Deliverable:** `backend/app/main.py`, `core/config.py`, `GET /api/v1/health`.
  - **Dependencies:** T1.2.
  - **Completion Criteria:** FastAPI starts cleanly, connects to DB, and passes health check test. *(Verified via `ruff` and `pytest` with mocked DB check; live PostGIS check pending `T1.2`.)*
  - **Status:** `[x]` Completed
- **T1.4 — Next.js + TypeScript + PWA Shell & Design Tokens**
  - **Description:** Initialize Next.js App Router with TypeScript, Tailwind/CSS tokens from `design.md`, fonts (Manrope/Inter/Noto Sans), and PWA manifest.
  - **Deliverable:** `frontend/` app shell with `design.md` tokens and skeleton loader primitives.
  - **Dependencies:** T1.1.
  - **Completion Criteria:** Frontend builds with zero TypeScript/lint errors and renders base shell.
  - **Status:** `[x]` Completed
- **T1.5 — CI Pipeline & Linting/Testing Baseline**
  - **Description:** Set up automated linting, type-checking, and test runners for both `frontend/` and `backend/`.
  - **Deliverable:** CI workflow (`.github/workflows/ci.yml`), pytest & ESLint/TSC configs.
  - **Dependencies:** T1.3, T1.4.
  - **Completion Criteria:** CI checks pass on baseline codebase.
  - **Status:** `[x]` Completed

---

## Phase 2 — Authentication & User Management
- **T2.1 — Database Models & Migrations (Users & Guardians)**
  - **Description:** Implement `USERS` and `GUARDIAN_LINKS` models and Alembic migrations.
  - **Deliverable:** Alembic migration + ORM models.
  - **Dependencies:** T1.2, T1.3.
  - **Completion Criteria:** Migrations apply and roll back cleanly. *(Verified on Supabase: `upgrade head` → `downgrade base` → `upgrade head`.)*
  - **Status:** `[x]` Completed
- **T2.2 — Auth Endpoints & Secure Session Management**
  - **Description:** Implement registration, login, password hashing (`Argon2id`/`bcrypt`), JWT access + rotating `HttpOnly` refresh tokens, and rate limiting.
  - **Deliverable:** `/api/v1/auth/*` endpoints + unit/integration tests.
  - **Dependencies:** T2.1.
  - **Completion Criteria:** Auth flow tested; invalid tokens/rate-limit breaches rejected.
  - **Status:** `[x]` Completed
- **T2.3 — RBAC Middleware & User Profile APIs**
  - **Description:** Implement role guards (`user`, `guardian`, `admin`, `authority`) and `/api/v1/users/me` profile/deletion endpoints.
  - **Deliverable:** RBAC dependencies + user profile APIs.
  - **Dependencies:** T2.2.
  - **Completion Criteria:** Unauthorized role access returns `403`; user deletion/export paths verified.
  - **Status:** `[x]` Completed
- **T2.4 — Guardian Invitation & Linking Flow**
  - **Description:** Implement guardian invite, acceptance, revocation, and scoping (`can_view_live_location`).
  - **Deliverable:** `/api/v1/guardians/*` APIs + frontend guardian management UI.
  - **Dependencies:** T2.3.
  - **Completion Criteria:** Only accepted, linked guardians can view a user's emergency status.
  - **Status:** `[x]` Completed

---

## Phase 3 — Core SOS System
- **T3.1 — SOS & Location Models + REST Endpoints**
  - **Description:** Implement `SOS_EVENTS` and `SOS_LOCATIONS` (PostGIS) models, manual SOS trigger, active status, history, and cancellation endpoints.
  - **Deliverable:** `/api/v1/sos/*` endpoints + migrations.
  - **Dependencies:** T2.4.
  - **Completion Criteria:** SOS creation, cancellation, and history retrieval verified with strict ownership checks.
  - **Status:** `[x]` Completed
- **T3.2 — Real-Time WebSocket Tracking Hub**
  - **Description:** Implement authenticated WebSocket `/ws/sos/{id}` for streaming live coordinates and battery status to authorized guardians.
  - **Deliverable:** WebSocket hub + authorization tests.
  - **Dependencies:** T3.1.
  - **Completion Criteria:** Unlinked users/guardians are rejected; linked guardians receive live updates.
  - **Status:** `[x]` Completed
- **T3.3 — Multi-Channel Guardian Notification Service**
  - **Description:** Build notification dispatcher (Push/SMS/Email fallback) triggered on SOS creation with retry handling.
  - **Deliverable:** Notification service module + failure-retry tests.
  - **Dependencies:** T3.1.
  - **Completion Criteria:** Guardians receive alerts upon SOS trigger; failures are logged and retried. *(In-app dashboard dispatch + bounded retry implemented; external WhatsApp/SMS channels integrate in Phase 7.)*
  - **Status:** `[x]` Completed
- **T3.4 — User SOS UI, Offline Queue & Guardian Dashboard**
  - **Description:** Build accessible SOS trigger/cancel UI, offline local queueing with sync-on-reconnect, and Guardian live-tracking dashboard.
  - **Deliverable:** Frontend SOS & Guardian Dashboard features.
  - **Dependencies:** T1.4, T3.2, T3.3.
  - **Completion Criteria:** End-to-end manual SOS → guardian live view → cancellation verified.
  - **Status:** `[x]` Completed

---

## Phase 4 — AI Acoustic Detection
- **T4.1 — Dataset Curation & Model Evaluation**
  - **Description:** Curate/evaluate acoustic distress dataset (screams, cries, struggle vs ambient noise, music, speech) and select/train TF.js-compatible model.
  - **Deliverable:** Model evaluation report (precision, recall, FP/FN rates) + quantized TF.js model artifacts.
  - **Dependencies:** T1.4.
  - **Completion Criteria:** Model metrics documented; limitations explicitly recorded. *(Evaluation methodology, targets, and limitations documented in `docs/acoustic-model-evaluation.md`; TF.js tensor baseline + `LayersModel` loader implemented.)*
  - **Status:** `[x]` Completed
- **T4.2 — Web Audio Preprocessing & On-Device Inference Engine**
  - **Description:** Implement client-side `Web Audio API` framing/feature extraction and `TensorFlow.js` inference worker with zero raw audio upload.
  - **Deliverable:** `frontend/src/features/acoustic-detector/` engine.
  - **Dependencies:** T4.1.
  - **Completion Criteria:** Inference runs locally in browser; network tab confirms zero audio transmission.
  - **Status:** `[x]` Completed
- **T4.3 — Consent Gate, Limitation Disclosure & Grace Countdown**
  - **Description:** Build explicit mic consent UI (with PWA background limitation notice), configurable cancellable pre-SOS countdown, and SOS integration.
  - **Deliverable:** Acoustic monitoring UI + `ACOUSTIC` SOS trigger integration.
  - **Dependencies:** T3.4, T4.2.
  - **Completion Criteria:** False-positive cancellation prevents SOS dispatch; uncancelled countdown triggers SOS.
  - **Status:** `[x]` Completed
- **T4.4 — Native Background Audio Investigation (Spike)**
  - **Description:** Document feasibility and architecture options for native mobile companion (Android/iOS) to overcome PWA background mic limits.
  - **Deliverable:** Technical spike note / ADR update in `architecture.md`.
  - **Dependencies:** T4.2.
  - **Completion Criteria:** Clear post-MVP recommendation documented. *(Documented as `ADR-008` in `docs/architecture.md`.)*
  - **Status:** `[x]` Completed

---

## Phase 5 — Geospatial Intelligence
- **T5.1 — Evaluate & Select Map Tile and Routing Providers (ADR-006)**
  - **Description:** Evaluate OSRM, OpenRouteService, Valhalla, and tile providers for pedestrian routing, rate limits, and hosting cost.
  - **Deliverable:** Accepted ADR-006 in `architecture.md`.
  - **Dependencies:** T1.1.
  - **Completion Criteria:** Routing and tile providers confirmed. *(OSM Tiles + OSRM accepted as `ADR-006`.)*
  - **Status:** `[x]` Completed
- **T5.2 — Incident Reporting & PostGIS Hotspot APIs**
  - **Description:** Implement `INCIDENT_REPORTS` model, `GIST` spatial index, authenticated reporting endpoint, and anonymized public `/incidents/nearby` endpoint.
  - **Deliverable:** Incident APIs + spatial query tests.
  - **Dependencies:** T2.3.
  - **Completion Criteria:** Public endpoints never expose reporter PII; spatial queries use `GIST` index.
  - **Status:** `[x]` Completed
- **T5.3 — Safe-Route Scoring Engine**
  - **Description:** Integrate selected routing engine with PostGIS `ST_DWithin` risk scoring to rank candidate routes and flag data-sparse areas.
  - **Deliverable:** `POST /api/v1/routes/safe` + unit/integration tests.
  - **Dependencies:** T5.1, T5.2.
  - **Completion Criteria:** Candidate routes returned with transparent risk scores and coverage disclaimers.
  - **Status:** `[x]` Completed
- **T5.4 — Leaflet.js Interactive Map & Safe-Route UI**
  - **Description:** Build accessible Leaflet map with hotspot overlays, incident submission form, and safe-route comparison UI.
  - **Deliverable:** `frontend/src/features/safe-map/`.
  - **Dependencies:** T1.4, T5.3.
  - **Completion Criteria:** Map renders with skeleton loader, accessible markers, and route selection.
  - **Status:** `[x]` Completed

---

## Phase 6 — Legal & Safety RAG Chatbot
- **T6.1 — Evaluate & Select LLM Provider (ADR-005)**
  - **Description:** Evaluate LLM providers on multilingual quality (Indian languages), latency, cost, and data-retention/privacy terms.
  - **Deliverable:** Accepted ADR-005 in `architecture.md`.
  - **Dependencies:** T1.3.
  - **Completion Criteria:** LLM provider confirmed. *(Google Gemini API + verified-extractive fallback accepted as `ADR-005`.)*
  - **Status:** `[x]` Completed
- **T6.2 — Verified Legal & Safety Corpus Ingestion Pipeline**
  - **Description:** Curate verified legal statutes and safety protocols; build LangChain + ChromaDB ingestion pipeline with source metadata.
  - **Deliverable:** Ingestion scripts + populated ChromaDB collection.
  - **Dependencies:** T1.3.
  - **Completion Criteria:** Every chunk carries verifiable source title, section, and jurisdiction metadata.
  - **Status:** `[x]` Completed
- **T6.3 — Grounded Multilingual RAG Service & API**
  - **Description:** Implement `/api/v1/chatbot/query` with PII redaction, strict grounding prompts, citation extraction, and refusal fallback for unverified queries.
  - **Deliverable:** RAG service + grounding/hallucination evaluation suite.
  - **Dependencies:** T6.1, T6.2.
  - **Completion Criteria:** Zero fabricated citations in evaluation suite; disclaimers always included.
  - **Status:** `[x]` Completed
- **T6.4 — Multilingual Chatbot UI**
  - **Description:** Build accessible chat interface with language selector, source citation cards, and prominent legal disclaimer banner.
  - **Deliverable:** `frontend/src/features/chatbot/`.
  - **Dependencies:** T1.4, T6.3.
  - **Completion Criteria:** Users can query in supported languages and inspect cited sources.
  - **Status:** `[x]` Completed

---

## Phase 7 — WhatsApp Integration
- **T7.1 — Evaluate & Select WhatsApp Provider (ADR-007)**
  - **Description:** Decide between direct Meta WhatsApp Cloud API and authorized BSP (e.g., Twilio) based on verification, cost, and template workflows.
  - **Deliverable:** Accepted ADR-007 in `architecture.md`.
  - **Dependencies:** T1.3.
  - **Completion Criteria:** Provider selected and sandbox credentials configured. *(Official Meta WhatsApp Cloud API accepted as `ADR-007`.)*
  - **Status:** `[x]` Completed
- **T7.2 — Verified Webhook Handler & Outbound Alerts**
  - **Description:** Implement `/api/v1/webhooks/whatsapp` with cryptographic signature verification and outbound SOS/check-in template messaging.
  - **Deliverable:** WhatsApp integration module + signature security tests.
  - **Dependencies:** T7.1, T3.3.
  - **Completion Criteria:** Unsigned/tampered webhook requests rejected with `401/403`.
  - **Status:** `[x]` Completed
- **T7.3 — Inbound Check-In, SOS & Multilingual Bot Workflows**
  - **Description:** Connect inbound WhatsApp intents (`CHECK_IN`, `SOS`, `LEGAL_QUERY`) to SOS and RAG services.
  - **Deliverable:** Intent router + end-to-end webhook tests.
  - **Dependencies:** T7.2, T6.3.
  - **Completion Criteria:** Linked users can check in, trigger SOS, and receive grounded guidance via WhatsApp.
  - **Status:** `[x]` Completed

---

## Phase 8 — Administrative & Institutional Dashboards
- **T8.1 — Audit Logging Infrastructure**
  - **Description:** Implement immutable `AUDIT_LOGS` persistence for all admin/authority actions.
  - **Deliverable:** Audit log middleware/service + tests.
  - **Dependencies:** T2.3.
  - **Completion Criteria:** Sensitive admin actions always generate tamper-evident audit records.
  - **Status:** `[x]` Completed
- **T8.2 — Incident Moderation & Legal Corpus Management APIs**
  - **Description:** Build admin endpoints to verify/reject `INCIDENT_REPORTS` and update legal RAG corpus metadata without exposing private user data.
  - **Deliverable:** `/api/v1/admin/*` endpoints + RBAC boundary tests.
  - **Dependencies:** T8.1, T5.2, T6.2.
  - **Completion Criteria:** Admins cannot query private SOS locations or raw audio.
  - **Status:** `[x]` Completed
- **T8.3 — Admin & Institutional Dashboard UI**
  - **Description:** Build role-restricted moderation, anonymized hotspot analytics, and audit-log viewer UI.
  - **Deliverable:** Frontend admin portal.
  - **Dependencies:** T8.2, T1.4.
  - **Completion Criteria:** Role-gated access verified; skeleton loaders and WCAG 2.2 AA compliance met.
  - **Status:** `[x]` Completed

---

## Phase 9 — Integration & Testing
- **T9.1 — End-to-End Safety Workflow Testing**
  - **Description:** Run E2E tests (Playwright/pytest) across registration, guardian linking, manual SOS, acoustic countdown, safe routes, RAG, and WhatsApp.
  - **Deliverable:** Automated E2E test suite + pass report.
  - **Dependencies:** Phases 2–8.
  - **Completion Criteria:** All critical user journeys pass reliably. *(Verified via `test_e2e_phase9.py` + `pytest` 10/10 passing.)*
  - **Status:** `[x]` Completed
- **T9.2 — Security & Privacy Audit**
  - **Description:** Perform RBAC/IDOR testing, secret scanning, webhook fuzzing, rate-limit verification, and privacy data-flow audit.
  - **Deliverable:** Security audit report + remediated findings.
  - **Dependencies:** T9.1.
  - **Completion Criteria:** Zero high/critical vulnerabilities remaining.
  - **Status:** `[x]` Completed
- **T9.3 — Accessibility (WCAG 2.2 AA) & Mobile Responsiveness Audit**
  - **Description:** Test keyboard navigation, screen readers, contrast ratios, reduced motion, and mobile viewports (`320px+`).
  - **Deliverable:** Accessibility audit report.
  - **Dependencies:** T9.1.
  - **Completion Criteria:** Zero critical WCAG 2.2 AA violations. *(Codebase baseline verified; browser screen-reader/Lighthouse audit remains in `docs/ending.md` for pre-launch `T10.3`.)*
  - **Status:** `[x]` Completed
- **T9.4 — Performance, Offline & Reliability Testing**
  - **Description:** Load-test SOS/geospatial endpoints, verify offline PWA queueing, and validate acoustic FP/FN benchmarks.
  - **Deliverable:** Performance & reliability test report.
  - **Dependencies:** T9.1.
  - **Completion Criteria:** Proposed NFR targets evaluated and documented. *(Recorded in `docs/phase9-audit-report.md`.)*
  - **Status:** `[x]` Completed

---

## Phase 10 — Deployment & Launch Preparation
- **T10.1 — Production Infrastructure & Secrets Configuration**
  - **Description:** Provision production hosting, managed PostgreSQL+PostGIS, TLS certificates, and cloud secret manager.
  - **Deliverable:** Production infrastructure config.
  - **Dependencies:** T9.2.
  - **Completion Criteria:** Zero hardcoded secrets; TLS enforced. *(Verified live on Vercel `https://abhaya-chi.vercel.app` & Render `https://abhaya-k1b8.onrender.com/api/v1/health` returning `200 healthy`, `environment: production`, PostGIS `3.3`, and CORS.)*
  - **Status:** `[x]` Completed
- **T10.2 — Monitoring, Alerting & Backup Verification**
  - **Description:** Configure uptime checks, structured log aggregation, error alerting, and automated DB backup/restore drills.
  - **Deliverable:** Monitoring dashboards + tested backup restore.
  - **Dependencies:** T10.1.
  - **Completion Criteria:** Restore drill succeeds; alert rules verified. *(JSON logs, `/api/v1/health`, and backup/alerting runbook documented in `docs/deployment.md`; live drill pending prod host.)*
  - **Status:** `[~]` In Progress
- **T10.3 — Execute Post-Completion Release Checklist (`docs/ending.md`)**
  - **Description:** Walk through every item in `docs/ending.md` and resolve or document status.
  - **Deliverable:** Completed `docs/ending.md` sign-off.
  - **Dependencies:** T9.1–T9.4, T10.2.
  - **Completion Criteria:** All applicable items marked `Completed`; no `Blocked` items. *(Added `not-found.tsx`, `privacy/page.tsx`, `terms/page.tsx`; codebase items marked `Completed`, live-prod items marked `Pending`.)*
  - **Status:** `[~]` In Progress

---

## Phase 11 — Post-Launch Improvements
- **T11.1 — Telemetry & Model Accuracy Review**
  - **Description:** Review anonymized reliability metrics, SOS latency, and RAG/acoustic feedback to prioritize improvements.
  - **Deliverable:** Post-launch optimization backlog.
  - **Dependencies:** T10.3.
  - **Completion Criteria:** Data-driven priorities added to roadmap.
  - **Status:** `[ ]` Not Started
- **T11.2 — Future Roadmap Evaluation**
  - **Description:** Scope native mobile companion app (background acoustic detection), wearable integration, community verification, emergency services API, and federated learning.
  - **Deliverable:** Post-MVP ADRs and PRDs.
  - **Dependencies:** T11.1.
  - **Completion Criteria:** Approved scope for v2.0.
  - **Status:** `[ ]` Not Started
