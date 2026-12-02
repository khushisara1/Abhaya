# ABHAYA — SurakshaAI

> **AI-Powered Personal Safety & Threat Intelligence Platform**
> *"Safety shouldn't need a free hand."*

**Live Frontend:** https://abhaya-chi.vercel.app/
**Live Backend API:** https://abhaya-k1b8.onrender.com

ABHAYA (by **SurakshaAI**) is a full-stack personal safety web application and Progressive Web App (PWA) built with **Next.js 15**, **FastAPI**, and **PostgreSQL + PostGIS**. It provides live guardian SOS tracking, an experimental on-device acoustic prototype, community hazard mapping, a source-grounded Legal AI assistant, and WhatsApp Business companion webhooks.

---

## Implemented Features

1. **Live SOS & Guardian Dashboard (`/sos`, `/guardian-dashboard`, `/guardians`)**
   - Manual SOS activation with optional GPS coordinates (non-blocking fallback if location permission is denied or unavailable).
   - Real-time guardian updates over authenticated WebSockets (`wss://` with first-frame JSON auth — no tokens in URL query strings) and exponential backoff reconnects.
   - Offline SOS queueing (`localStorage` + Service Worker app shell) with `event_id` deduplication on reconnect, chronological replay, and per-item **Cancel** before connectivity returns. *(Note: No alert can reach guardians while offline.)*
2. **Unsafe Hotspot & Safe-Route Map (`/safe-map`)**
   - Interactive **Leaflet** map with **PostgreSQL/PostGIS (`ST_DWithin`)** spatial queries and **OSRM** walking route scoring.
   - Anonymized public hotspots (`PENDING` unverified reports are clearly labeled and weighted transparently vs. `VERIFIED` reports; `REJECTED` reports are excluded).
   - XSS-safe DOM popup rendering and explicit `503` error reporting if OSRM is unavailable.
3. **Legal & Safety RAG Assistant (`/chatbot`)**
   - Source-grounded guidance in **English** and **Hindi (`हिन्दी`)** backed by curated Indian statutory excerpts (BNSS 2023, BNS 2023, PWDVA 2005, POSH Act 2013, IT Act 2000) and official helplines (`112`, `181`, `1930`).
   - Strict refusal (`verified-refusal`) when no matching source exists in the corpus, plus PII redaction before optional Gemini synthesis.
4. **Experimental Sound-Triggered Prototype (`/acoustic`)**
   - Opt-in, on-device **Web Audio API + TensorFlow.js** prototype (`tfjs-baseline` heuristic/weighted audio features, or optional `NEXT_PUBLIC_ACOUSTIC_MODEL_URL` `LayersModel`).
   - Zero raw audio leaves the device; includes 3-hit hysteresis, 30-second cooldown lockout, explicit mic consent, and a cancellable pre-SOS countdown. *(Foreground-only; browsers suspend background audio capture.)*
5. **WhatsApp Safety Companion (`/api/v1/webhooks/whatsapp`)**
   - Meta Cloud API webhook challenge verification and `X-Hub-Signature-256` HMAC validation.
   - Idempotent inbound command handling (`SOS`, `SAFE`, `CHECK_IN`, legal queries) and explicit outbound delivery state classification (`sent`, `unconfigured`, `consent_or_window_required`, `template_required`, `failed`).
6. **Admin Moderation & Audit Logs (`/admin`)**
   - Role-based access control (`admin`, `authority`) for reviewing `PENDING` incident reports with immutable audit logging.

---

## Technology Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, PWA Service Worker, Leaflet.js, TensorFlow.js, Web Audio API
- **Backend:** Python 3.11+, FastAPI, Pydantic v2, SQLAlchemy (async), Alembic, Argon2id, PyJWT, `phonenumbers`, `email-validator`, ChromaDB
- **Database:** PostgreSQL + PostGIS (Supabase in production; `postgis/postgis:16-3.4` in CI)
- **Hosting & CI:** Vercel (Frontend), Render (Backend), GitHub Actions (`.github/workflows/ci.yml`)

---

## Repository Structure

```text
ABHAYA/
├── .github/workflows/ci.yml   # Backend (Ruff + pytest + PostGIS) & Frontend (lint + typecheck + tests + build)
├── backend/
│   ├── alembic/               # Database migrations (0001–0005, incl. revoked_tokens)
│   ├── app/                   # FastAPI routers, models, schemas, repositories, services, integrations
│   └── tests/                 # Pytest unit, security, WebSocket, and PostGIS integration tests
├── frontend/
│   ├── public/                # PWA manifest, icons, sw.js, and hero imagery
│   ├── src/                   # Next.js App Router pages, components, features, and services
│   └── tests/                 # Node built-in unit & E2E smoke tests
├── docs/                      # Architecture, design, rules, plans, and deployment runbook
└── README.md
```

---

## Documentation Index

| Document | Responsibility |
| :--- | :--- |
| [`docs/deployment-checklist.md`](./docs/deployment-checklist.md) | Production `.env` variable names, migrations, Vercel ↔ Render setup, rollback, and 2-account test checklist |
| [`docs/rules.md`](./docs/rules.md) | Engineering, security, privacy, AI, and code quality rules |
| [`docs/design.md`](./docs/design.md) | Brand identity, colour tokens, typography, and WCAG 2.2 AA accessibility |
| [`docs/prd.md`](./docs/prd.md) | Product requirements, personas, RBAC, and MVP scope |
| [`docs/architecture.md`](./docs/architecture.md) | System architecture, DB schema, APIs, and ADRs |
| [`docs/acoustic-model-plan.md`](./docs/acoustic-model-plan.md) | TensorFlow.js acoustic dataset, split, evaluation, and conversion plan |
| [`docs/legal-corpus-plan.md`](./docs/legal-corpus-plan.md) | Legal corpus review workflow and per-language expansion gates |
| [`docs/whatsapp-setup.md`](./docs/whatsapp-setup.md) | Meta WhatsApp Business API `.env` variables, 24h window, and template rules |

---

## Local Development & Verification

1. **Database (PostgreSQL + PostGIS):**
   - Start Docker Desktop and run `docker compose up -d`, or point `DATABASE_URL` in `backend/.env` to a PostGIS database.
2. **Backend (FastAPI):**
   ```bash
   cd backend
   python -m venv .venv
   # Activate venv, then:
   pip install -r requirements.txt
   alembic upgrade head
   uvicorn app.main:app --reload
   ```
   Run backend checks:
   ```bash
   ruff check app tests
   pytest -v
   ```
3. **Frontend (Next.js PWA):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Run frontend checks:
   ```bash
   npm run lint
   npm run typecheck
   npm run build
   ```
