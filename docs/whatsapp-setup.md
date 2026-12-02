# ABHAYA — WhatsApp Business Companion Setup & Rules

> **Important Delivery Disclosure:** WhatsApp alerts and replies are **best-effort** and depend on Meta Cloud API availability, user opt-in/24-hour session rules, and valid credentials. ABHAYA never guarantees message delivery and explicitly classifies outbound failures (`unconfigured`, `consent_or_window_required`, `template_required`, `unauthorized`, `failed`).

---

## 1. Required `.env` Variable Names (Backend)

Configure these environment variables in `backend/.env` (local) and Render Environment Settings (production):
- `WHATSAPP_VERIFY_TOKEN` — Shared verification token used by Meta during `GET /api/v1/webhooks/whatsapp` challenge (`hub.verify_token`).
- `WHATSAPP_APP_SECRET` — Meta App Secret used to verify `X-Hub-Signature-256` HMAC-SHA256 signatures on `POST /api/v1/webhooks/whatsapp`.
- `WHATSAPP_ACCESS_TOKEN` — Meta Cloud API permanent/system-user access token for outbound messages.
- `WHATSAPP_PHONE_NUMBER_ID` — WhatsApp Business Phone Number ID from Meta App Dashboard.

---

## 2. WhatsApp Business Consent, 24-Hour Window & Template Rules

1. **24-Hour Customer Service Window:**
   - Free-form text replies (`type: "text"`) are only permitted by Meta within **24 hours** of an inbound user-initiated message.
   - Outside the 24-hour window (e.g., proactive SOS alerts sent to a guardian who hasn't messaged the bot in the last 24h), Meta rejects free-form text (error codes `131047`, `131026`, `470`), which `whatsapp_client.py` classifies as `consent_or_window_required`.
2. **Approved Message Templates:**
   - Proactive guardian SOS notifications outside the 24-hour window require a **Meta-approved utility/alert template** (`type: "template"`).
3. **User Opt-In & Account Linking:**
   - Users must register and store their E.164 phone number (`users.phone_e164`) in ABHAYA before inbound WhatsApp `SOS`, `SAFE`, or legal queries link to their account.

---

## 3. Remaining Meta Business Account Setup Steps

1. Create/verify a **Meta Business Portfolio** and **WhatsApp Business Account (WABA)** in Meta for Developers.
2. Add a production phone number (beyond Meta's test number) and generate a **System User permanent token** (`WHATSAPP_ACCESS_TOKEN`).
3. Submit and get approval for an **SOS Guardian Alert template** for proactive guardian alerts outside the 24h session window.
4. Register the production webhook URL `https://<your-backend-host>/api/v1/webhooks/whatsapp` in Meta App Dashboard -> WhatsApp -> Configuration, subscribe to `messages`, and verify with `WHATSAPP_VERIFY_TOKEN`.
