# ABHAYA (SurakshaAI) — Product Requirements Document (PRD)

> **Document Responsibility:** This document defines **WHAT** ABHAYA (SurakshaAI) is building and **WHY**. It specifies target users, functional and non-functional requirements, roles, user journeys, MVP scope, and proposed success metrics. Technical implementation details live in [`architecture.md`](./architecture.md).

---

## 1. Product Overview

- **Project Name:** ABHAYA (by SurakshaAI)
- **Category:** AI-Powered Safety & Threat Intelligence Platform
- **Core Philosophy:** *"Safety Shouldn't Require Unlocking Your Phone."*

### 1.1 Problem Statement
Traditional personal safety applications rely almost exclusively on manual SOS triggers—requiring the user to unlock their phone, open an app, and press a button. During physical assault, struggle, stalking, or abduction, a victim is often physically unable to reach or operate their device. Furthermore, users frequently lack real-time awareness of unsafe areas, accessible multilingual legal guidance during or after an incident, and low-bandwidth emergency communication options.

### 1.2 Proposed Solution & Expected Impact
ABHAYA addresses these gaps through an integrated safety ecosystem combining:
1. **Live SOS & Distress Tracker** for rapid manual activation, live location/battery broadcasting, and guardian coordination.
2. **AI Acoustic Distress Detector** for opt-in, privacy-preserving on-device detection of screams, struggle sounds, and cries for help.
3. **Unsafe Hotspot & Safe-Route Map** for GIS-based risk awareness and safer route recommendations.
4. **Multilingual Legal & Safety RAG Chatbot** for source-grounded legal rights and safety guidance.
5. **WhatsApp Safety Companion** for low-bandwidth check-ins, alerts, and multilingual assistance.

---

## 2. Target Users

We distinguish clearly between **actual end users** and **institutional stakeholders**:

### 2.1 End Users
1. **Primary Users Seeking Personal Safety:** Individuals (e.g., commuters, students, solo travelers, night-shift workers) who want proactive protection, route risk awareness, and accessible safety tools.
2. **Trusted Guardians & Emergency Contacts:** Family members, friends, or designated contacts who receive SOS alerts and monitor live location/battery status during an active emergency.

### 2.2 Institutional & Operational Stakeholders
3. **Authorized Administrative Personnel:** Platform operators responsible for system health, verified legal corpus updates, and abuse/incident moderation under strict privacy boundaries.
4. **Law Enforcement & Emergency Response Partners:** Future/authorized institutional partners who may receive structured emergency escalations (subject to legal, consent, and API integration phases).
5. **NGOs & Community Safety Organizations:** Organizations supporting victims, contributing verified safety resources, or analyzing anonymized area risk trends.
6. **Universities & Corporate Safety Administrators:** Campus or workplace safety teams managing organizational safety zones or institutional dashboards.

---

## 3. User Personas (Hypothetical)

> **Note:** The personas below are **hypothetical product personas** derived from the problem statement to guide UX and requirements. They do **not** represent validated empirical user research.

| Persona | Group | Context & Needs |
| :--- | :--- | :--- |
| **Ananya (22, University Student / Commuter)** | Primary User | Travels late after evening classes; wants safer walking/transit routes, quick SOS without fumbling through menus, and opt-in acoustic protection when walking alone. |
| **Rajesh (50, Parent / Guardian)** | Trusted Guardian | Wants immediate, reliable alerts with live location and phone battery level if Ananya triggers an SOS, without needing complex software. |
| **Meera (29, Night-Shift Professional)** | Primary User (Low-Bandwidth) | Works irregular hours in areas with spotty mobile data; relies on WhatsApp check-ins and multilingual legal/safety guidance. |
| **Vikram (35, Campus Safety Coordinator)** | Institutional Stakeholder | Needs aggregated hotspot visibility and audit-logged incident management without access to private personal audio or non-emergency tracking. |

---

## 4. User Problems

- **Primary Users:** Cannot safely unlock phones during physical threats; lack reliable local risk awareness; face language barriers and misinformation regarding legal rights; experience battery drain or poor connectivity during emergencies.
- **Guardians:** Receive delayed or incomplete alerts (missing live coordinates or battery context); lack a single clear dashboard to coordinate response.
- **Institutional Stakeholders:** Lack structured, verified geospatial risk intelligence and face strict privacy/compliance obligations when handling sensitive safety data.

---

## 5. Functional Requirements

### Feature 1: Live SOS & Distress Tracker
- **Purpose:** Enable immediate emergency alerting and continuous live tracking during an active threat.
- **Expected Functionality:** Manual SOS trigger; continuous live location + battery status broadcasting; trusted guardian notifications; live guardian tracking dashboard; emergency event history; offline-aware queueing/fallback; location update management; explicit SOS cancellation (with PIN/confirmation).
- **User Interaction:** Single accessible SOS control (hold/confirm or quick trigger) and an active emergency screen with "I am safe / Cancel SOS" control.
- **Inputs:** User trigger, GPS/geolocation coordinates, accuracy, timestamp, device battery level (where supported by browser API), user notes/status.
- **Outputs:** Active `sos_event`, real-time WebSocket/API updates to guardian dashboard, multi-channel notifications (push/SMS/WhatsApp where configured).
- **Dependencies:** Geolocation API, Battery Status API (optional/browser-dependent), backend SOS service, notification provider.
- **Error Scenarios:** GPS permission denied; network offline during trigger (queue locally + prompt SMS/WhatsApp fallback); notification delivery failure (retry + fallback channel).
- **Acceptance Criteria:**
  - User can trigger and cancel an SOS event end-to-end.
  - Linked guardians receive alert and can view live location updates and battery status on a dedicated authenticated dashboard.
  - Past SOS events are recorded in user history with timestamps and status.
- **Security & Privacy:** Strict owner/guardian authorization checks; time-bound location sharing; no public exposure of live coordinates.

### Feature 2: AI Acoustic Distress Detector
- **Purpose:** Detect potential physical distress (screams, struggle sounds, cries for help) hands-free when the user cannot unlock their phone.
- **Expected Functionality:** Opt-in on-device acoustic monitoring with explicit consent; Web Audio API preprocessing (framing, spectrogram/MFCC extraction); real-time TensorFlow.js inference; confidence thresholding; cancellable pre-SOS countdown to manage false positives; automatic SOS escalation if uncancelled.
- **Critical Platform & Browser Limitations (Must Be Documented & Designed Around):**
  - **No Guaranteed Background Mic Access in Browsers/PWAs:** Web browsers (especially iOS Safari and Android Chrome) suspend `AudioContext` and revoke/pause microphone capture when the screen locks, the tab is backgrounded, or the OS enters power-saving mode.
  - **Battery & Thermal Impact:** Continuous audio inference increases CPU usage and battery drain.
  - **Permission & OS Constraints:** Requires active foreground/visible state or wake-lock (where supported), and explicit user-initiated gesture to start audio capture.
  - **Future Native Integration:** Because of these PWA/OS limitations, native mobile integration (Android Foreground Service / iOS background audio/Siri/action-button integration) must be investigated for post-MVP phases.
- **Inputs:** Live microphone audio stream (processed strictly in-memory on-device).
- **Outputs:** Distress confidence score, local pre-SOS alert/vibration/countdown, and (if uncancelled) an automatic SOS trigger event.
- **Dependencies:** Web Audio API, TensorFlow.js, trained & evaluated acoustic model, Feature 1 (SOS system).
- **Error Scenarios:** Microphone permission revoked; hardware unavailable; high ambient noise causing false positives; model load failure.
- **Acceptance Criteria:**
  - Monitoring starts only after explicit opt-in consent and clear disclosure of browser/background limitations.
  - Zero raw microphone audio is uploaded to servers by default.
  - Detected events trigger a configurable grace/cancellation countdown before dispatching guardian SOS alerts.
- **Security & Privacy:** On-device inference only; no persistent raw audio storage by default.

### Feature 3: Unsafe Hotspot & Safe-Route Map
- **Purpose:** Provide geospatial risk awareness and recommend safer alternative routes.
- **Expected Functionality:** Interactive GIS incident visualization; community-reported risk zones; location-based risk assessment; PostGIS geospatial queries; safer alternative route recommendations; incident verification workflow; risk data management.
- **Inputs:** User origin/destination, current location, incident report submissions (location, category, severity, timestamp, description).
- **Outputs:** Interactive Leaflet.js map with risk overlays/clusters, route options annotated with risk scores, and verified/unverified status indicators.
- **Dependencies:** Leaflet.js, PostgreSQL + PostGIS, external routing engine & map-tile provider (to be evaluated separately—see [`architecture.md`](./architecture.md)).
- **Error Scenarios:** Routing provider unavailable; sparse incident data in a region (must display "insufficient data" rather than falsely claiming "100% safe"); GPS unavailable.
- **Acceptance Criteria:**
  - Users can view aggregated risk zones and submit incident reports.
  - System computes and presents route options with transparent risk context.
  - Reporter identities are never exposed on public map endpoints.
- **Security & Privacy:** Anonymized/aggregated public risk tiles; rate-limited and moderated incident reporting to prevent spam or targeted harassment.

### Feature 4: Multilingual Legal & Safety RAG Chatbot
- **Purpose:** Deliver accessible, source-grounded legal information, safety guidance, and situation-based threat analysis in multiple languages.
- **Expected Functionality:** Multilingual query understanding and response; retrieval-augmented generation (RAG) over verified legal & safety documents; source citations; clear disclaimers and limitations.
- **Inputs:** User text query, preferred language, optional situational context.
- **Outputs:** Grounded response with explicit citations to verified legal provisions/safety protocols, plus clear limitation disclaimers.
- **Dependencies:** Python, LangChain, ChromaDB, verified legal/safety document corpus, selected LLM provider.
- **Error Scenarios:** Query outside knowledge base (must state uncertainty/refuse to fabricate); LLM provider timeout; unsupported language.
- **Acceptance Criteria:**
  - Responses cite retrieved source documents and never fabricate laws, section numbers, or emergency numbers.
  - Disclaimers clearly state the tool provides informational guidance, not formal legal representation or emergency dispatch.
- **Security & Privacy:** Prompt-injection defenses; avoid logging sensitive PII in LLM prompts/telemetry; redact personal identifiers where possible.

### Feature 5: WhatsApp Safety Companion
- **Purpose:** Provide low-bandwidth, familiar messaging access for emergency notifications, safety check-ins, and multilingual guidance.
- **Expected Functionality:** Outbound SOS/check-in notifications to guardians; inbound user check-ins ("I'm safe", "SOS", legal/safety queries); multilingual bot replies; low-bandwidth text workflows.
- **Inputs:** Verified WhatsApp webhook events (phone number, message body, optional shared location).
- **Outputs:** Automated WhatsApp template/session messages, SOS/check-in state updates.
- **Dependencies:** Official Meta WhatsApp Business API or authorized BSP (e.g., Twilio), backend webhook handler.
- **Error Scenarios:** Invalid webhook signature (reject `401/403`); WhatsApp 24-hour session window expired (use approved templates); rate limits or delivery failure.
- **Acceptance Criteria:**
  - All incoming webhooks pass cryptographic signature verification.
  - Users and guardians can receive alerts and perform basic check-ins over WhatsApp.
- **Security & Privacy:** Strict signature verification, phone number masking in logs, opt-in messaging consent.

---

## 6. Non-Functional Requirements

> **Note:** Quantitative targets below are **proposed engineering targets**, not validated production measurements.

| Category | Requirement & Proposed Target |
| :--- | :--- |
| **Security** | HTTPS/TLS everywhere; RBAC on all protected routes; zero frontend secrets; encrypted sensitive fields; audit logs for admin actions. |
| **Reliability** | SOS dispatch and notification pipelines must support retries and multi-channel fallback; graceful degradation when secondary services (AI/routing) fail. |
| **Performance** | Proposed target: API p95 < 300ms for core CRUD/SOS endpoints; geospatial hotspot queries < 500ms; UI interactive shell < 2.5s on 4G. |
| **Scalability** | Stateless FastAPI backend horizontally scalable; PostGIS spatial indexing for geospatial growth. |
| **Accessibility** | WCAG 2.2 AA compliance across all user and guardian workflows. |
| **Availability** | Proposed target: 99.5%+ uptime for core SOS and authentication services during MVP/early production. |
| **Privacy** | On-device acoustic processing by default; explicit consent gates; data minimization and deletion workflows. |
| **Maintainability** | Modular codebase, typed interfaces (TypeScript + Python type hints), automated linting and test suites. |
| **Observability** | Structured JSON logging, health check endpoints, error tracking, and latency metrics. |
| **Offline Resilience** | PWA service worker for static shell; local queueing of SOS/location updates when offline with sync-on-reconnect and SMS/WhatsApp fallback prompts. |

---

## 7. User Roles and Permissions

| Role | Permitted Actions | Explicit Restrictions |
| :--- | :--- | :--- |
| **Normal User** | Manage own profile & guardians; trigger/cancel own SOS; enable/disable acoustic monitoring; report incidents; view safe routes; use RAG chatbot & WhatsApp companion. | Cannot view other users' private SOS events, live locations, or admin logs. |
| **Guardian** | View SOS alerts, live location, and battery status *only* for users who explicitly linked and authorized them during active/permitted events. | Cannot modify the user's profile, access chat history, or view unrelated users. |
| **Administrator** | Manage verified legal corpus, moderate reported incidents, view system health & anonymized metrics, manage role assignments (with audit logging). | **Does NOT have unrestricted access** to private personal data, raw audio, or non-emergency live user locations. |
| **Authority / Institutional Operator** | View authorized/escalated emergency events or aggregated institutional risk dashboards within their designated scope. | Strictly scoped to authorized escalations/tenants; all access is audit-logged. |

---

## 8. User Journeys

1. **Registration & Onboarding:** User registers → verifies account → reviews privacy/consent disclosures → completes safety profile.
2. **Adding Trusted Contacts:** User invites guardian (phone/email) → guardian accepts/links → relationship verified and scoped.
3. **Enabling Safety Permissions:** User reviews clear explanations → grants Geolocation (and optionally Microphone for acoustic monitoring) → browser limitation notice displayed.
4. **Activating Manual SOS:** User triggers SOS → API validates & creates `sos_event` → guardians notified → live location & battery streamed to guardian dashboard → user cancels with confirmation when safe.
5. **Handling Auto-Detected Distress Event:** On-device model detects high-confidence distress → local vibration/audio/visual countdown (e.g., 10–15s) → user can cancel if false positive → if uncancelled, automatic SOS workflow triggers.
6. **Guardian Receiving Alert:** Guardian receives push/WhatsApp/SMS alert → opens authenticated Guardian Dashboard → views live map, last known coordinates, timestamp, and battery level.
7. **Reporting an Unsafe Location:** User drops pin on map → selects category/severity/description → submitted as unverified/pending report → aggregated into risk layer after validation/moderation.
8. **Using the Legal Chatbot:** User selects language → asks safety/legal question → RAG retrieves verified legal texts → presents grounded answer with citations and disclaimer.
9. **Using WhatsApp Safety Assistance:** User sends check-in or help keyword to ABHAYA WhatsApp number → webhook verified → backend processes intent → replies or triggers guardian notification.

---

## 9. MVP, Post-MVP, and Future Scope

### 9.1 MVP (Phase 1–7 Core)
- Authentication, user profiles, and trusted guardian linking.
- Manual Live SOS with real-time location + battery broadcasting and guardian dashboard.
- Opt-in on-device AI Acoustic Distress Detector (foreground/active-session PWA with clear limitation disclosures and cancellable countdown).
- Unsafe Hotspot & Safe-Route Map (Leaflet + PostGIS + evaluated routing provider).
- Multilingual Legal & Safety RAG Chatbot with verified corpus and citations.
- WhatsApp Safety Companion (alerts + basic check-ins).

### 9.2 Post-MVP
- Institutional & administrative moderation/analytics dashboards (Phase 8).
- Advanced offline mesh/SMS fallback enhancements.
- Native mobile wrapper / companion app investigation to overcome PWA background microphone restrictions.

### 9.3 Future Roadmap (Not Immediate Requirements)
- **Wearable Integration** (smartwatches, BLE panic buttons).
- **Community Verification** (reputation/consensus-based incident verification).
- **Emergency Services API Integration** (direct 112/police CAD integration where legally supported).
- **Federated Learning** (privacy-preserving collaborative improvement of acoustic models across devices).

---

## 10. Out of Scope (Current Phase)

- Native iOS/Android app development (unless promoted via a future ADR after PWA evaluation).
- Direct automated dispatch to government emergency services (112/911).
- Hardware wearable firmware or Bluetooth peripheral integrations.
- Continuous 24/7 background microphone recording when the browser/OS suspends execution.
- Automated legal document filing or formal legal advice.

---

## 11. Success Metrics (Proposed Targets)

> All targets below are **proposed** and must be validated through testing and pilot telemetry.

| Metric | Proposed Target |
| :--- | :--- |
| **SOS Delivery Success Rate** | ≥ 99% of valid SOS triggers create an event and dispatch primary notifications |
| **Notification Latency** | < 5 seconds from SOS trigger to guardian notification dispatch |
| **Acoustic Detection Quality** | ≥ 85% recall on validated distress test set; false-positive rate < 1–2 per 24h in normal ambient testing |
| **Chatbot Answer Grounding** | 100% of legal provision citations traceable to verified corpus documents (0% fabricated citations) |
| **API & Map Responsiveness** | Core API p95 < 300ms; Safe-route/hotspot query p95 < 800ms |
| **Accessibility Compliance** | 0 critical WCAG 2.2 AA violations in automated and manual audits |
| **System Availability** | ≥ 99.5% uptime for SOS and Auth services |
