# ABHAYA (SurakshaAI) — System Architecture

> **Document Responsibility:** This document defines **HOW** ABHAYA (SurakshaAI) is structured and engineered. It covers the technology stack, technology evaluations, system diagrams, application flows, database schema, API groups, folder structure, security architecture, scalability, and Architecture Decision Records (ADRs).

---

## 1. Proposed Technology Stack

| Layer | Proposed Technologies | Status |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router), React, TypeScript, Progressive Web App (PWA) | Confirmed |
| **Backend** | Python 3.11+, FastAPI, Pydantic | Confirmed |
| **Database** | PostgreSQL + PostGIS | Confirmed |
| **On-Device AI** | TensorFlow.js, Web Audio API | Confirmed (with documented PWA/OS limitations) |
| **RAG & LLM AI** | LangChain, ChromaDB, LLM Provider (TBD) | LangChain/ChromaDB Confirmed; LLM Provider Pending |
| **Mapping & Routing** | Leaflet.js, Map Tile Provider (TBD), Routing Engine (TBD) | Leaflet Confirmed; Tile & Routing Providers Pending |
| **Real-Time & Messaging** | WebSockets (FastAPI/WS), Official Meta WhatsApp Business API or Twilio, Push/SMS Infra (TBD) | WebSockets Confirmed; Provider Selection Pending |
| **Infrastructure** | Docker, Environment Config, GitHub Actions CI/CD, Structured Logging/Monitoring | Confirmed |

---

## 2. Technology Evaluation & Justification

### 2.1 Frontend: Next.js + React + TypeScript + PWA
- **What it is:** React-based full-stack web framework with TypeScript and Progressive Web App capabilities (Service Workers, Web Manifest).
- **Problem solved:** Delivers fast, responsive, installable mobile-first web experiences across Android, iOS, and desktop without maintaining separate native codebases initially.
- **Why SurakshaAI needs it:** Enables rapid iteration, strong type safety for complex emergency state, offline shell caching via PWA, and seamless integration with browser APIs (Web Audio, Geolocation, TensorFlow.js).
- **Used in:** `frontend/` (User app, Guardian dashboard, Safe-route map, Chatbot UI, Admin portal).
- **Advantages:** Strong ecosystem, SSR/CSR flexibility, installable on home screen, TypeScript safety.
- **Limitations:** **Crucial:** PWAs cannot guarantee continuous background microphone access when mobile OSes suspend background tabs or lock screens.
- **Alternatives considered:** Plain Vite/React SPA (lacks built-in routing/SSR structure), React Native/Flutter (higher initial overhead; native wrapper remains a post-MVP option for background audio).
- **Decision Status:** **Confirmed** (with native companion investigation queued for post-MVP).

### 2.2 Backend: Python + FastAPI
- **What it is:** Modern, async-capable Python web framework with automatic OpenAPI docs and Pydantic validation.
- **Problem solved:** Provides high-performance REST & WebSocket APIs while sharing the Python ecosystem with AI/RAG pipelines.
- **Why SurakshaAI needs it:** Unifies backend APIs and LangChain/ChromaDB RAG services in one language, avoiding cross-language serialization friction.
- **Used in:** `backend/app/` (Auth, SOS, Geospatial APIs, RAG Chatbot, Webhooks).
- **Advantages:** Async I/O, strict Pydantic validation, native Python AI/ML compatibility, auto-generated OpenAPI specs.
- **Limitations:** Requires careful async/sync boundary management when calling blocking DB or LLM SDKs.
- **Alternatives considered:** Node.js/Express/NestJS (would require a separate Python microservice for LangChain/ChromaDB), Django (heavier, less native async/WebSocket ergonomics).
- **Decision Status:** **Confirmed**.

### 2.3 Database: PostgreSQL + PostGIS
- **What it is:** Relational database with the PostGIS spatial extension.
- **Problem solved:** Stores transactional user/SOS data alongside high-performance geospatial queries (radius searches, route-segment intersections, hotspot clustering).
- **Why SurakshaAI needs it:** Safe-route scoring and hotspot queries require native spatial indexing (`GIST`), distance calculations (`ST_DWithin`), and transactional integrity for SOS events.
- **Used in:** Primary persistent data store (`backend/app/models/`, `repositories/`).
- **Advantages:** ACID compliance, industry-standard GIS capabilities, single database for relational + spatial data.
- **Limitations:** Spatial queries on large datasets require proper indexing and bounding-box optimization.
- **Alternatives considered:** MongoDB geospatial (weaker relational integrity and spatial tooling), separate GIS DB (unnecessary operational complexity).
- **Decision Status:** **Confirmed**.

### 2.4 On-Device AI: TensorFlow.js + Web Audio API
- **What it is:** Browser-based ML inference engine paired with low-level browser audio processing.
- **Problem solved:** Runs acoustic distress classification directly on the user's device.
- **Why SurakshaAI needs it:** Guarantees privacy—raw microphone audio never leaves the device by default—and avoids server-side audio streaming latency and bandwidth costs.
- **Used in:** `frontend/src/features/acoustic-detector/`.
- **Advantages:** Privacy-preserving, zero server audio bandwidth, works offline once model is cached.
- **Limitations:** Subject to browser tab lifecycle, iOS/Android background suspension, and device CPU/battery constraints.
- **Alternatives considered:** Server-side WebRTC audio streaming (violates default privacy rule and fails in low-bandwidth/offline conditions).
- **Decision Status:** **Confirmed** (for foreground/active PWA; native background service to be evaluated separately).

### 2.5 RAG & Legal AI: LangChain + ChromaDB + LLM Provider
- **What it is:** Orchestration framework (LangChain), vector database (ChromaDB), and a hosted/local LLM for grounded multilingual responses.
- **Problem solved:** Retrieves verified legal texts and safety procedures before generating answers, preventing hallucinated laws.
- **Why SurakshaAI needs it:** Legal guidance must be strictly grounded in verified Indian/regional statutes and safety protocols.
- **Used in:** `backend/app/services/chatbot/` and offline ingestion pipelines.
- **Advantages:** Rapid RAG prototyping, metadata filtering (by language/jurisdiction), local or containerized ChromaDB deployment.
- **Limitations:** ChromaDB is best for small-to-medium corpora; if vector scale grows massively, `pgvector` in PostgreSQL is a clean migration path. LLM provider choice impacts cost, latency, and multilingual quality.
- **Alternatives considered:** `pgvector` inside PostgreSQL (viable future consolidation), LlamaIndex.
- **Decision Status:** LangChain & ChromaDB **Confirmed** for MVP; **LLM Provider Pending Evaluation** (e.g., Gemini API vs OpenAI vs open-weights self-hosted, evaluated on multilingual accuracy, latency, privacy/data-retention terms, and cost).

### 2.6 Mapping & Routing: Leaflet.js + Map/Routing Providers
- **What it is:** Lightweight open-source interactive mapping library (`Leaflet.js`) paired with map tiles and a routing engine.
- **Problem solved:** Displays risk hotspots, live SOS locations, and multiple route alternatives.
- **Why SurakshaAI needs it:** Open, customizable, works well with GeoJSON overlays from PostGIS, and avoids vendor lock-in.
- **Used in:** `frontend/src/features/safe-map/` and Guardian live tracking.
- **Advantages:** Lightweight, mature plugin ecosystem, free library.
- **Limitations:** Leaflet renders maps; it does *not* provide map tiles or turn-by-turn routing by itself.
- **Alternatives considered:** Mapbox GL JS (proprietary pricing/tokens), Google Maps SDK (higher cost, stricter terms on custom risk overlays).
- **Decision Status:** Leaflet.js **Confirmed**; **Map Tile Provider** (e.g., OpenStreetMap/MapTiler) and **Routing Engine** (e.g., OSRM, OpenRouteService, Valhalla, or GraphHopper) **Pending Evaluation**.

### 2.7 Real-Time & Messaging: WebSockets + WhatsApp Business API / Twilio
- **What it is:** Persistent bidirectional sockets for live tracking, plus Meta WhatsApp Business API (direct or via BSP like Twilio).
- **Problem solved:** Real-time location streaming to guardians and low-bandwidth WhatsApp emergency/check-in workflows.
- **Why SurakshaAI needs it:** Guardians need live coordinate updates without manual page refreshes; users in low-bandwidth areas need WhatsApp access.
- **Used in:** `backend/app/api/ws/` and `backend/app/integrations/whatsapp/`.
- **Advantages:** Low-latency updates; ubiquitous WhatsApp reach.
- **Limitations:** WebSockets require sticky/stateful or pub-sub coordination when scaling horizontally (e.g., Redis pub/sub). Direct Meta API requires business verification; Twilio adds per-message markup.
- **Decision Status:** WebSockets **Confirmed**; **WhatsApp Provider (Direct Meta Cloud API vs Twilio)** **Pending Evaluation**.

---

## 3. System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer (Next.js PWA)"]
        UI["UI & Safe-Route Map (Leaflet.js)"]
        Acoustic["On-Device Acoustic Detector (Web Audio + TF.js)"]
        SW["Service Worker (Offline Queue & Cache)"]
    end

    subgraph External["External Services"]
        WA["WhatsApp API (Meta / Twilio)"]
        Routing["Routing & Map Tile Provider"]
        LLM["LLM Provider"]
        Notify["Push / SMS Gateway"]
    end

    subgraph Backend["Backend Layer (Python / FastAPI)"]
        API["REST API & Auth Middleware"]
        WS["WebSocket Hub (Live SOS Tracking)"]
        RAG["RAG Service (LangChain)"]
        Risk["Geospatial & Safe-Route Engine"]
        Webhook["Verified Webhook Handler"]
    end

    subgraph Data["Data Layer"]
        PG[("PostgreSQL + PostGIS")]
        Chroma[("ChromaDB (Legal & Safety Corpus)")]
    end

    UI <-->|HTTPS / JSON| API
    UI <-->|WSS| WS
    Acoustic -->|Distress Trigger| UI
    UI -->|Map Tiles / Base Routes| Routing

    API --> PG
    WS --> PG
    Risk --> PG
    RAG --> Chroma
    RAG --> LLM
    API --> Notify
    Webhook <-->|Signed HTTPS| WA
    Webhook --> PG
    Webhook --> RAG
```

---

## 4. Application Flows

### 4.1 SOS Flow (Manual & Auto-Escalated)
```mermaid
sequenceDiagram
    participant U as User (PWA)
    participant API as FastAPI Backend
    participant DB as PostgreSQL/PostGIS
    participant N as Notification Service
    participant G as Guardian Dashboard (WSS)

    U->>API: POST /api/v1/sos (coords, battery, trigger_type)
    API->>API: Validate JWT & payload
    API->>DB: Create sos_event (status=ACTIVE) + initial location
    API->>N: Dispatch alerts (Push / SMS / WhatsApp) to linked Guardians
    API-->>U: 201 Created (sos_id, ws_token)
    loop Every N seconds while ACTIVE
        U->>G: WSS location_update (lat, lng, accuracy, battery)
        G->>DB: Persist location breadcrumb
        G-->>G: Broadcast to authorized Guardian sockets
    end
    U->>API: POST /api/v1/sos/{id}/cancel (confirmation)
    API->>DB: Update sos_event (status=CANCELLED)
    API-->>G: Broadcast SOS_CANCELLED
```

### 4.2 Acoustic Detection Flow (With False-Positive Safeguards)
1. User explicitly opts in and grants microphone permission (UI displays browser/background limitations).
2. `Web Audio API` captures audio frames in-memory; `TensorFlow.js` runs real-time inference on-device.
3. If distress confidence exceeds threshold `T` for `K` consecutive frames:
   - **Pre-SOS Grace Countdown (e.g., 10–15 seconds)** starts with vibration/visual/audio cue.
   - User can tap **"I am Safe / Cancel"** to dismiss (logged locally as false positive if user opts in to feedback, without uploading audio).
   - If not cancelled before countdown expires → invokes standard **SOS Flow** (`trigger_type="ACOUSTIC"`).
4. **No raw audio leaves the device.**

### 4.3 RAG Chatbot Flow
`User Query (language)` → `POST /api/v1/chatbot/query` → `Input Validation & PII Redaction` → `LangChain Retriever queries ChromaDB (filtered by language/jurisdiction)` → `Context + Strict Grounding Prompt sent to LLM` → `Source Citation Verification` → `Response returned with verified citations + legal disclaimer` (or explicit "I cannot verify this from available legal sources" fallback).

### 4.4 Safe Route Flow
`User Origin + Destination` → `POST /api/v1/routes/safe` → `Fetch candidate routes from Routing Engine` → `Query PostGIS for verified/recent hotspots intersecting route buffers (ST_DWithin)` → `Compute transparent risk score per route` → `Return routes sorted/labeled with risk context and data-coverage disclaimers`.

### 4.5 WhatsApp Flow
`Incoming WhatsApp Message` → `POST /api/v1/webhooks/whatsapp` → `Verify X-Hub-Signature-256 / Twilio Signature` → `Parse sender phone & intent (CHECK_IN, SOS, LEGAL_QUERY)` → `Authenticate linked user/guardian` → `Execute workflow (update check-in, trigger SOS, or query RAG)` → `Send localized WhatsApp reply`.

---

## 5. Database Design (Initial Core Schema)

```mermaid
erDiagram
    USERS ||--o{ GUARDIAN_LINKS : "has_guardians"
    USERS ||--o{ SOS_EVENTS : "triggers"
    USERS ||--o{ INCIDENT_REPORTS : "submits"
    SOS_EVENTS ||--o{ SOS_LOCATIONS : "records"
    USERS ||--o{ AUDIT_LOGS : "actor"

    USERS {
        uuid id PK
        string email UK
        string phone_e164 UK
        string password_hash
        string role
        string preferred_lang
        boolean is_active
        timestamp created_at
    }

    GUARDIAN_LINKS {
        uuid id PK
        uuid user_id FK
        uuid guardian_user_id FK
        string status
        boolean can_view_live_location
        timestamp created_at
    }

    SOS_EVENTS {
        uuid id PK
        uuid user_id FK
        string trigger_type
        string status
        int battery_level
        timestamp started_at
        timestamp resolved_at
    }

    SOS_LOCATIONS {
        bigint id PK
        uuid sos_event_id FK
        geography point
        float accuracy_m
        int battery_level
        timestamp recorded_at
    }

    INCIDENT_REPORTS {
        uuid id PK
        uuid reporter_id FK
        geography location
        string category
        int severity
        string moderation_status
        text description
        timestamp occurred_at
        timestamp created_at
    }

    AUDIT_LOGS {
        bigint id PK
        uuid actor_id FK
        string action
        string target_type
        string target_id
        jsonb metadata
        timestamp created_at
    }
```

### Key Indexing & Data Boundaries
- **Geospatial Indexes:** `GIST` index on `INCIDENT_REPORTS(location)` and `SOS_LOCATIONS(point)`.
- **Relational Indexes:** Composite index on `SOS_LOCATIONS(sos_event_id, recorded_at DESC)` and `GUARDIAN_LINKS(user_id, guardian_user_id)`.
- **Access Boundaries:** Public map queries only read anonymized/aggregated `INCIDENT_REPORTS` where `moderation_status = 'VERIFIED'` (never `reporter_id`, `SOS_EVENTS`, or `SOS_LOCATIONS`).
- **Data Retention:** Define configurable TTL/archival policies for `SOS_LOCATIONS` and `AUDIT_LOGS` in compliance with privacy rules.

---

## 6. API Design (Initial Endpoint Groups)

Base prefix: `/api/v1` (all protected endpoints require `Authorization: Bearer <JWT>`).

| Group | Base Path | Key Endpoints | Authorization |
| :--- | :--- | :--- | :--- |
| **Auth** | `/auth` | `POST /register`, `POST /login`, `POST /refresh`, `POST /logout` | Public (rate-limited) / Authenticated |
| **Users** | `/users` | `GET /me`, `PATCH /me`, `DELETE /me` | Authenticated (`user`) |
| **Guardians** | `/guardians` | `GET /`, `POST /invite`, `PATCH /{id}/accept`, `DELETE /{id}` | Authenticated (`user` / `guardian`) |
| **SOS** | `/sos` | `POST /`, `GET /active`, `GET /history`, `POST /{id}/cancel`, `WS /ws/sos/{id}` | Owner or linked active `guardian` |
| **Incidents** | `/incidents` | `POST /`, `GET /nearby` | `POST`: Authenticated; `GET /nearby`: Public (anonymized) |
| **Safe Routes** | `/routes` | `POST /safe` | Authenticated (or rate-limited public) |
| **Chatbot** | `/chatbot` | `POST /query`, `GET /languages` | Authenticated |
| **Webhooks** | `/webhooks` | `GET /whatsapp` (verify), `POST /whatsapp` (events) | Cryptographic webhook signature |
| **Admin** | `/admin` | `GET /incidents/pending`, `PATCH /incidents/{id}`, `GET /audit-logs` | `admin` role + audit-logged |

---

## 7. Repository Folder Structure

```text
ABHAYA/
├── docs/                       # Project foundation & living documentation
├── frontend/                   # Next.js + TypeScript + PWA
│   ├── public/                 # Manifest, icons, service worker assets
│   └── src/
│       ├── app/                # Next.js App Router pages & layouts
│       ├── components/         # Reusable UI primitives (design.md tokens)
│       ├── features/           # Domain modules (sos, acoustic-detector, safe-map, chatbot, guardians)
│       ├── hooks/              # Shared React hooks (geolocation, websocket, permissions)
│       ├── services/           # Typed API clients
│       ├── lib/                # Utilities, validators, constants
│       ├── types/              # Shared TypeScript interfaces
│       └── styles/             # Global styles & design tokens
└── backend/                    # Python + FastAPI
    ├── app/
    │   ├── api/                # Versioned REST routers & WebSocket endpoints
    │   ├── core/               # Config, security, JWT, RBAC, logging
    │   ├── models/             # SQLAlchemy / PostGIS ORM models
    │   ├── schemas/            # Pydantic request/response schemas
    │   ├── services/           # Business logic (SOS, RAG, routing, notifications)
    │   ├── repositories/       # Database access layer
    │   ├── integrations/       # WhatsApp, LLM, Routing, SMS/Push clients
    │   ├── middleware/         # Rate limiting, request ID, error handling
    │   └── utils/              # Shared helpers
    └── tests/                  # Unit, integration, and security tests
```

---

## 8. Security Architecture

- **Authentication:** Short-lived JWT access tokens + rotating refresh tokens stored in `HttpOnly`, `Secure`, `SameSite=Lax/Strict` cookies. Passwords hashed with `Argon2id` or `bcrypt`.
- **Authorization & RBAC:** Dependency-injected RBAC guards in FastAPI; every SOS/location query verifies `user_id == current_user.id` or an active `GUARDIAN_LINKS` record.
- **Secrets Management:** `.env` locally (gitignored); cloud secret manager in production.
- **Encryption:** TLS 1.2+ in transit; encrypted database volumes and sensitive column encryption where required.
- **Rate Limiting:** Per-IP and per-user rate limits on `/auth/*`, `/sos`, `/incidents`, and `/chatbot/query`.
- **Audit Logging:** All `admin` and `authority` mutations or sensitive reads emit immutable `AUDIT_LOGS` records.
- **Webhook Verification:** Mandatory HMAC-SHA256 signature verification on all WhatsApp webhooks.

---

## 9. Scalability & Reliability

- **Database Connection Pooling:** Async SQLAlchemy pool (`asyncpg`) tuned to worker count; avoid opening connections per request.
- **Geospatial Indexing:** PostGIS `GIST` indexes + bounding-box pre-filters before `ST_DWithin` calculations.
- **Event Queues & Redis (Introduced When Needed):** For MVP, FastAPI `BackgroundTasks` handles lightweight notifications. When horizontal scaling (multiple API replicas) is introduced, add **Redis** for WebSocket Pub/Sub fan-out and **Celery/ARQ** for reliable notification retries.
- **Failure Recovery:** Idempotent SOS creation keys, dead-letter logging for failed notifications, and circuit breakers around external Routing/LLM APIs.

---

## 10. Architecture Decision Records (ADRs)

| ID | Context | Options Considered | Selected Approach | Reason | Consequences | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **ADR-001** | Frontend platform for rapid cross-device access | Native iOS/Android vs React Native vs Next.js PWA | **Next.js + TypeScript PWA** | Single codebase, fast delivery, installable, Web Audio/TF.js support | Cannot guarantee background mic access when OS suspends browser; native wrapper needed later | **Accepted** |
| **ADR-002** | Backend language & framework | Node.js/NestJS vs Python/FastAPI | **Python + FastAPI** | Unifies REST/WebSockets with LangChain/ChromaDB AI stack | Requires careful async discipline for blocking AI/DB calls | **Accepted** |
| **ADR-003** | Primary & geospatial database | MongoDB vs PostgreSQL + PostGIS | **PostgreSQL + PostGIS** | ACID transactions for SOS + industry-standard GIS spatial queries | Requires PostGIS extension in local & prod environments | **Accepted** |
| **ADR-004** | Acoustic distress inference location | Server-side audio streaming vs On-device TF.js | **On-device TensorFlow.js + Web Audio API** | Preserves user privacy (no raw audio upload) & works in low-bandwidth | Limited by browser/OS background policies and device CPU | **Accepted** |
| **ADR-005** | LLM Provider for Multilingual RAG | OpenAI vs Gemini vs Self-hosted open-weights | **Google Gemini API (`GEMINI_API_KEY`) + grounded extractive fallback** | Strong multilingual support (English, Hindi, Indian scripts), low latency, and clean REST integration without heavy SDK lock-in | Requires `GEMINI_API_KEY` in `backend/.env` for generative synthesis; falls back to extractive verified-corpus responses when unset | **Accepted** |
| **ADR-006** | Routing & Map Tile Provider | OSRM vs OpenRouteService vs Valhalla vs Mapbox | **OpenStreetMap Tiles + OSRM (`OSRM_BASE_URL`)** | Free, open-source pedestrian routing (`foot` profile) and standard OSM tiles configurable via env vars; graceful straight-corridor fallback if OSRM is unreachable | Public OSRM demo server has rate limits; self-hosted OSRM or ORS recommended for high-volume production | **Accepted** |
| **ADR-007** | WhatsApp Integration Provider | Meta Cloud API (direct) vs Twilio BSP | **Official Meta WhatsApp Cloud API** | Direct official Graph API with `X-Hub-Signature-256` HMAC-SHA256 webhook verification and zero BSP per-message markup | Requires Meta App Secret, Verify Token, and Phone Number ID in `backend/.env` for live messaging | **Accepted** |
| **ADR-008** | Native Mobile Companion for Background Acoustic Monitoring (`T4.4` Spike) | Stay PWA-only vs Capacitor/React Native wrapper vs Native Android/iOS service | **Capacitor / Native Foreground Service (Post-MVP)** | PWAs cannot keep `AudioContext` & mic alive when screen-locked/backgrounded; Android Foreground Service (`microphone` type) & iOS background audio/Siri/Action Button are required for true lock-screen protection | Keeps MVP fast in Next.js PWA while preserving a clean native wrapper path for v2.0 | **Proposed** |
