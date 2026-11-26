# ABHAYA — SurakshaAI

> **AI-Powered Safety & Threat Intelligence Platform**
> *"Safety Shouldn't Require Unlocking Your Phone."*

ABHAYA (by **SurakshaAI**) is a personal safety and threat intelligence platform designed to make personal safety proactive, accessible, intelligent, and responsive—even when a user cannot physically unlock or operate their phone.

---

## Core Features (Planned)

1. **Live SOS & Distress Tracker** — Rapid manual SOS activation, continuous live location and battery broadcasting, trusted guardian dashboard, emergency history, and offline-aware queueing.
2. **AI Acoustic Distress Detector** — Opt-in, privacy-preserving on-device detection of screams, struggle sounds, and cries for help (`TensorFlow.js` + `Web Audio API`), with a cancellable pre-SOS countdown and explicit documentation of browser/OS background limitations.
3. **Unsafe Hotspot & Safe-Route Map** — GIS-based incident visualization, community-reported risk zones, PostGIS spatial risk assessment, and safer alternative route recommendations (`Leaflet.js` + `PostgreSQL/PostGIS`).
4. **Multilingual Legal & Safety RAG Chatbot** — Source-grounded legal rights, safety guidance, and situational threat analysis in multiple languages (`Python`, `LangChain`, `ChromaDB`), with verified citations and clear disclaimers.
5. **WhatsApp Safety Companion** — Low-bandwidth emergency notifications, safety check-ins, and multilingual guidance via verified WhatsApp webhooks.

---

## Technology Overview (Planned)

- **Frontend:** Next.js (App Router), React, TypeScript, Progressive Web App (PWA), Leaflet.js, TensorFlow.js, Web Audio API
- **Backend:** Python 3.11+, FastAPI, Pydantic, LangChain, ChromaDB
- **Database:** PostgreSQL + PostGIS
- **Communication:** WebSockets, Official Meta WhatsApp Business API or authorized BSP (e.g., Twilio)
- **Infrastructure:** Docker, environment-based configuration, CI/CD, structured logging

*Note: Several external providers (LLM provider, routing/map-tile provider, WhatsApp BSP) are flagged for formal evaluation in [`docs/architecture.md`](./docs/architecture.md).*

---

## Repository Structure

```text
ABHAYA/
├── docs/                  # Project foundation, specifications, and living memory
│   ├── rules.md           # Engineering, security, privacy, and AI rulebook
│   ├── design.md          # Visual design system, tokens, and WCAG 2.2 AA baseline
│   ├── prd.md             # Product requirements, personas, roles, and journeys
│   ├── architecture.md    # System architecture, DB schema, APIs, and ADRs
│   ├── task.md            # Phased execution roadmap (Phases 0–11)
│   ├── memory.md          # Persistent working memory for AI coding sessions
│   └── ending.md          # Post-completion release checklist (pre-launch only)
└── README.md              # Project overview and documentation index
```

*(Application directories `frontend/` and `backend/` will be scaffolded in Phase 1.)*

---

## Documentation Index

| Document | Responsibility |
| :--- | :--- |
| [`docs/rules.md`](./docs/rules.md) | Permanent engineering, security, privacy, AI, and code quality rules |
| [`docs/design.md`](./docs/design.md) | Brand identity, colour tokens, typography, component rules, and accessibility |
| [`docs/prd.md`](./docs/prd.md) | Product requirements, target users, functional specs, RBAC, and MVP scope |
| [`docs/architecture.md`](./docs/architecture.md) | Tech stack, system diagrams, flows, DB design, APIs, and ADRs |
| [`docs/task.md`](./docs/task.md) | Actionable phased roadmap with task IDs, dependencies, and status |
| [`docs/memory.md`](./docs/memory.md) | Persistent session context, decisions, blockers, and next actions |
| [`docs/ending.md`](./docs/ending.md) | Final pre-release quality, security, and SurakshaAI verification checklist |

---

## Current Project Status

- **Stage:** Phase 10 — Deployment & Launch Preparation (`[~]` In Progress — Dockerfiles, [`docs/deployment.md`](./docs/deployment.md), legal/404 pages, and [`docs/ending.md`](./docs/ending.md) pre-launch pass complete; live hosting pending)
- **Next Phase:** Complete live deployment checks (`T10.1`–`T10.3`) → Phase 11 (`T11.1`–`T11.2`)

## Development Setup Status

1. **Database (PostgreSQL + PostGIS):** Start Docker Desktop, copy `.env.example` to `.env` if customizing credentials, and run `docker compose up -d`.
2. **Backend (FastAPI):**
   - `cd backend`
   - Activate `backend/.venv` (or create a venv and `pip install -r requirements.txt`)
   - Copy `backend/.env.example` to `backend/.env`
   - Run `uvicorn app.main:app --reload`
3. **Frontend (Next.js PWA):**
   - `cd frontend`
   - `npm install`
   - Copy `frontend/.env.example` to `frontend/.env.local`
   - Run `npm run dev`
