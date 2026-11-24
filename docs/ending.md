# ABHAYA (SurakshaAI) — Post-Completion Release Checklist

> [!IMPORTANT]
> **DO NOT EXECUTE DURING INITIAL DEVELOPMENT.**
> This checklist is strictly for the **final quality, verification, and release phase** (`T10.3`) after the application has been built.
>
> **Allowed Statuses:** `Pending` | `Completed` | `Not Applicable` *(must include reason)* | `Blocked`

---

## 1. Website and Navigation

| Item | Status | Notes / Reason (if N/A or Blocked) |
| :--- | :--- | :--- |
| Custom 404 page | Pending | — |
| CTA above the fold where relevant | Pending | — |
| Appropriate internal links | Pending | — |
| Thank-you page / confirmation after inquiries or form submissions | Pending | — |
| Breadcrumb navigation where appropriate | Pending | — |
| Unique page titles | Pending | — |
| Meta descriptions | Pending | — |
| Mobile-friendly layouts | Pending | — |

---

## 2. Trust and Conversion

| Item | Status | Notes / Reason (if N/A or Blocked) |
| :--- | :--- | :--- |
| Case studies (only where genuine case studies are available) | Pending | — |
| Five relevant FAQs | Pending | — |
| Response-time promise (only if operationally supportable) | Pending | — |
| Sticky mobile CTA where appropriate | Pending | — |
| Social sharing image (Open Graph / Twitter card) | Pending | — |

---

## 3. SEO and Content

| Item | Status | Notes / Reason (if N/A or Blocked) |
| :--- | :--- | :--- |
| Appropriate image alt text | Pending | — |
| Local schema where geographically relevant | Pending | — |
| Favicon & PWA app icons | Pending | — |
| Optimized metadata | Pending | — |
| Search-engine indexing review (`robots.txt`, `sitemap.xml`, `noindex` on private dashboards) | Pending | — |

---

## 4. Legal and Privacy

| Item | Status | Notes / Reason (if N/A or Blocked) |
| :--- | :--- | :--- |
| Privacy Policy page | Pending | — |
| Terms and Conditions page (where applicable) | Pending | — |
| Cookie consent banner (if cookies/tracking require consent) | Pending | — |
| Review data collection and retention against `rules.md` | Pending | — |
| Verify zero secrets are exposed on the frontend bundle | Pending | — |

---

## 5. Technical Quality

| Item | Status | Notes / Reason (if N/A or Blocked) |
| :--- | :--- | :--- |
| Mobile responsiveness (`320px` to desktop) | Pending | — |
| Image compression | Pending | — |
| Image format optimization (WebP/AVIF where supported) | Pending | — |
| Broken-link check | Pending | — |
| Accessibility audit (WCAG 2.2 AA) | Pending | — |
| Performance audit (Lighthouse / Core Web Vitals) | Pending | — |
| Security audit (OWASP, RBAC, IDOR, headers, rate limits) | Pending | — |
| Error-page verification (404, 500, offline fallback) | Pending | — |
| Production configuration review (env vars, TLS, CORS) | Pending | — |
| Backup and recovery verification (tested DB restore) | Pending | — |

---

## 6. SurakshaAI-Specific Release Checks

| Item | Status | Notes / Reason (if N/A or Blocked) |
| :--- | :--- | :--- |
| SOS activation verification (manual trigger & cancellation) | Pending | — |
| Guardian notification verification (Push/SMS/WhatsApp) | Pending | — |
| Location permission verification (grant, deny, & recovery flows) | Pending | — |
| Live tracking verification (WebSocket updates & battery status) | Pending | — |
| Acoustic detection evaluation (on-device only, consent gate, countdown) | Pending | — |
| False-positive and false-negative testing documented | Pending | — |
| Offline behavior verification (local SOS queue & sync-on-reconnect) | Pending | — |
| RAG source accuracy verification (0% fabricated citations, disclaimers present) | Pending | — |
| Multilingual response testing across supported scripts/languages | Pending | — |
| WhatsApp webhook security verification (cryptographic signature enforcement) | Pending | — |
| Role-based access verification (`user`, `guardian`, `admin`, `authority` boundaries) | Pending | — |
| Emergency data privacy verification (no raw audio upload, no public PII/live coords) | Pending | — |
| Monitoring and incident recovery verification (alerts, structured logs, health checks) | Pending | — |
