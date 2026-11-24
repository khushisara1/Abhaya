# ABHAYA (SurakshaAI) — Engineering Rulebook

> **Document Responsibility:** This document is the permanent engineering rulebook for **ABHAYA (SurakshaAI)**. All contributors and AI coding agents must follow these rules without exception. Any deviation from an established project decision must first be documented and justified in [`architecture.md`](./architecture.md) (via an ADR) and [`memory.md`](./memory.md) before implementation.

---

## 1. General Development Principles

1. **Write Clean, Maintainable, Modular Code:** Structure code into cohesive, single-purpose modules with shallow nesting and clear interfaces.
2. **Follow Established Coding Conventions:** Adhere to consistent formatting, linting, and type-checking rules across both TypeScript (frontend) and Python (backend).
3. **Prefer Simple and Understandable Solutions:** Choose clarity over cleverness. If a straightforward implementation satisfies the requirement, do not over-complicate it.
4. **Avoid Unnecessary Complexity:** Do not introduce patterns, abstractions, or infrastructure that are not justified by current requirements.
5. **Avoid Duplicate Implementations:** Reuse existing utilities, shared helpers, and UI components. Extract shared logic rather than copying and pasting.
6. **Follow Separation of Concerns:** Keep UI rendering, state management, API transport, business logic, data access, and external integrations cleanly separated.
7. **Use Reusable Components Where Appropriate:** Build composable UI primitives according to [`design.md`](./design.md) rather than one-off styled elements.
8. **Maintain Consistent Naming Conventions:** Use domain-accurate, unambiguous names across files, database tables, API endpoints, types, and variables.
9. **Write Meaningful Comments Where Necessary:** Document *why* non-obvious decisions, invariants, or edge-case guards exist; let clean code explain *what* it does.
10. **Never Leave Unfinished or Misleading Implementations:** Do not commit stubbed-out security checks, fake success responses, or silent TODOs in production paths.

---

## 2. Technology Rules

1. **Use the Approved Stack:** Follow the technology choices documented in [`architecture.md`](./architecture.md).
2. **Justify New Dependencies:** Do not introduce new third-party libraries or services without a documented reason, license check, and compatibility verification.
3. **No Arbitrary Replacements:** Do not swap out established frameworks, databases, or libraries without an approved Architecture Decision Record (ADR) in [`architecture.md`](./architecture.md).
4. **One Solution Per Problem:** Do not introduce multiple competing libraries for the same concern (e.g., two state managers, two HTTP clients, two mapping libraries).
5. **Verify Compatibility First:** Confirm version compatibility, TypeScript/Python support, and bundle/runtime impact before adding any package.
6. **Keep Frontend and Backend Responsibilities Separate:** Business logic, authorization enforcement, secrets handling, and data validation belong on the backend (except where explicitly designed for on-device privacy, such as client-side acoustic inference).

---

## 3. Security Rules

Security is mandatory across every layer of ABHAYA. Because the platform handles emergency distress signals, live locations, and vulnerable user data, security failures can cause real-world harm.

1. **Zero Secrets in Frontend or Git:**
   - Never expose API keys, private tokens, webhook secrets, or database credentials in frontend code or `NEXT_PUBLIC_*` environment variables.
   - Never commit `.env` files, certificates, or secrets to Git.
2. **Environment-Based Configuration:** Load all secrets and environment-specific settings via environment variables validated at startup.
3. **Validate All Incoming Data:** Enforce strict schema validation (e.g., Pydantic on backend, Zod/TypeScript validation on frontend) on all API payloads, query parameters, path parameters, and webhook payloads.
4. **Authentication & Authorization:**
   - Authenticate all non-public endpoints using short-lived tokens and secure session/refresh mechanisms.
   - Verify resource ownership and authorization on every request—never rely solely on client-side route guards.
5. **Role-Based Access Control (RBAC) & Least Privilege:**
   - Enforce strict RBAC for `user`, `guardian`, `admin`, and `authority` roles.
   - Guardians may only access SOS events and live locations for users who have explicitly linked and authorized them, and only within permitted emergency/check-in scopes.
   - Administrative and institutional roles must never have unrestricted access to private personal data, raw audio, or non-consented live locations.
6. **Protect Sensitive User Information:** Encrypt sensitive data in transit (TLS/HTTPS) and at rest. Mask or omit PII from logs, error responses, and analytics.
7. **Protect Guardian & Authority Dashboards:** Require authenticated, role-verified sessions with strict tenant/relationship scoping before rendering any dashboard data.
8. **Rate Limiting & Abuse Prevention:** Apply rate limiting on authentication, SOS creation, chatbot queries, incident reporting, and webhook endpoints to prevent brute-force attacks and spam.
9. **Secure Session Management:** Use secure, `HttpOnly`, `SameSite` cookies or equivalent hardened token storage, with token rotation and explicit revocation on logout or password change.
10. **Web Vulnerability Protection:** Defend against OWASP Top 10 risks including SQL injection (parameterized queries/ORM only), XSS (strict output encoding, CSP), CSRF, SSRF, and insecure direct object references (IDOR).
11. **File Upload Validation:** If file uploads are introduced (e.g., incident evidence or legal documents), validate MIME types, magic bytes, file extensions, and size limits, and store outside executable web roots.
12. **Audit Logs:** Maintain immutable, structured audit logs for sensitive administrative actions, role changes, emergency access grants, and incident moderation decisions.
13. **Webhook Verification:** Always verify cryptographic signatures (e.g., Meta/Twilio webhook signatures) before processing incoming WhatsApp or messaging webhooks.

---

## 4. Privacy Rules

1. **Data Minimization:** Collect only the personal data strictly necessary for the user's safety workflows.
2. **Explicit Consent for Sensitive Permissions:** Obtain clear, revocable, explicit user consent before accessing the microphone or continuous geolocation. Explain why each permission is needed and what happens if denied.
3. **Never Upload Raw Microphone Audio by Default:** Acoustic distress detection must process audio on-device. Raw audio streams or recordings must never be transmitted to servers by default.
4. **Documented Data Retention Policies:** Define and enforce clear retention windows for SOS events, live location breadcrumbs, incident reports, and chat history.
5. **Deletion Mechanisms:** Provide users with clear mechanisms to revoke guardian access, delete location history, and request account/data deletion.
6. **Protect Emergency Location Information:** Live location coordinates are high-sensitivity data. Never expose user-identifiable live locations on public endpoints, unauthenticated maps, or unencrypted channels.
7. **No Private Data on Public Endpoints:** Public hotspot/risk-zone endpoints must return aggregated or anonymized geospatial risk data without exposing reporter identities or victim details.
8. **Purpose Limitation:** Never repurpose safety, location, or distress data for advertising, profiling, or unrelated commercial use.

---

## 5. AI Development Rules

1. **Never Blindly Trust AI Outputs:** Treat all LLM responses and ML model predictions as probabilistic outputs requiring validation and safeguards.
2. **Ground Legal Responses in Verified Sources:** The Legal & Safety RAG Chatbot must retrieve from a curated, verified corpus of legal provisions and official safety procedures. It must never fabricate laws, section numbers, helplines, or citations.
3. **Distinguish Verified Information from Generated Guidance:** Clearly separate quoted/cited verified legal references from synthesized conversational guidance, and display clear legal disclaimers (the chatbot is not a substitute for qualified legal counsel or emergency services).
4. **Evaluate Model Accuracy Rigorously:** Measure and track precision, recall, F1 score, false-positive rate, and false-negative rate for the acoustic distress detector, and retrieval/grounding accuracy for the RAG pipeline.
5. **Test False Positives and False Negatives:** Explicitly test edge cases (background noise, music, laughter, movie audio, muffled cries, low-volume distress) and document threshold trade-offs.
6. **Document Model Limitations:** Clearly document browser/OS/microphone constraints, language coverage limits, and confidence thresholds in technical docs and user-facing disclosures.
7. **Never Claim Guaranteed Distress Detection:** Never market, label, or present automatic acoustic detection as 100% reliable or guaranteed to trigger in all emergencies.
8. **Never Present Unverified Predictions as Facts:** Risk scores, hotspot classifications, and AI-generated threat assessments must be clearly framed as assistive indicators, not absolute guarantees of safety.

---

## 6. Code Quality Rules

1. **Avoid Unnecessary Code Duplication:** Centralize shared validation schemas, API error formats, and domain constants.
2. **Avoid Giant Components and Giant Backend Files:** Split large React components into focused subcomponents/hooks and large backend modules into routers, services, and repositories.
3. **Maintain Clear Folder Boundaries:** Follow the directory structure defined in [`architecture.md`](./architecture.md). Do not import database models directly into API presentation layers without schemas/DTOs.
4. **Handle Exceptions Properly:** Catch specific exceptions, map them to consistent user-safe error responses, and preserve stack traces in server logs.
5. **Never Silently Swallow Errors:** Empty `catch` blocks or ignored promises/exceptions are prohibited.
6. **Use Structured Logging:** Emit structured JSON logs (with correlation/request IDs, severity, and sanitized context) rather than ad-hoc `print` or `console.log` statements.
7. **Write Meaningful Tests:** Cover critical safety flows (SOS triggers, cancellations, RBAC boundaries, webhook verification, RAG grounding) with unit and integration tests.
8. **Remove Unused Dependencies and Code:** Keep the codebase clean of dead code, unused imports, and orphaned packages.
9. **Avoid Hardcoded Configuration:** Never hardcode URLs, ports, thresholds, API keys, or environment-specific flags in source code.
10. **No Mock Data in Production Workflows:** Never ship hardcoded mock incidents, fake guardian alerts, or dummy legal citations in production code paths.

---

## 7. Things to Avoid (DON'Ts)

- **DON'T** add unnecessary libraries or frameworks when standard language/framework features suffice.
- **DON'T** introduce premature abstractions (e.g., generic plugin frameworks or multi-layer wrappers for single-use code).
- **DON'T** allow uncontrolled dependency growth without auditing security and bundle size.
- **DON'T** create inconsistent UI patterns or bypass the tokens/components in [`design.md`](./design.md).
- **DON'T** hardcode secrets, tokens, or credentials anywhere in source files.
- **DON'T** build fake or simulated functionality that pretends an emergency action succeeded when it did not.
- **DON'T** serve unverified AI legal advice without source grounding and disclaimers.
- **DON'T** leave API endpoints unprotected or rely on "security through obscurity."
- **DON'T** write N+1 or unnecessary database queries, especially on geospatial or real-time tracking endpoints.
- **DON'T** build poorly structured, monolithic UI components or backend god-services.
- **DON'T** make arbitrary architectural changes mid-implementation without updating [`architecture.md`](./architecture.md) and [`memory.md`](./memory.md).
- **DON'T** ship inaccessible interfaces that fail keyboard navigation, screen reader semantics, or WCAG 2.2 AA contrast.

> **Deviation Rule:** Any necessary deviation from the rules above or from [`architecture.md`](./architecture.md) must be documented with context, alternatives considered, and justification *before* code is merged.
