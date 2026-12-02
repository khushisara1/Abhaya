# ABHAYA — Deployment & Verification Runbook

This beginner-friendly checklist covers deploying and verifying **ABHAYA** across **Supabase** (PostgreSQL + PostGIS), **Render** (FastAPI backend), and **Vercel** (Next.js frontend).

---

## 1. Required Environment Variables (Names Only)

### Backend (Render Environment)
- `APP_ENV=production`
- `DEBUG=false`
- `DATABASE_URL` — PostgreSQL + PostGIS async connection string (`postgresql+asyncpg://...`)
- `JWT_SECRET_KEY` — Strong random secret (**>= 32 characters**, never the `dev-insecure...` default; startup rejects weak secrets in production)
- `COOKIE_SECURE=true` — Required for HTTPS `HttpOnly; Secure; SameSite=None` refresh cookies
- `CORS_ORIGINS` — Explicit comma-separated frontend origins (e.g. `https://abhaya-chi.vercel.app`), **never `*`**
- `OSRM_BASE_URL` — Walking route provider base URL (defaults to `https://router.project-osrm.org`)
- `GEMINI_API_KEY` *(optional)* & `GEMINI_MODEL` *(optional, default `gemini-2.0-flash`)*
- `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` *(optional for live WhatsApp Cloud API)*

### Frontend (Vercel Environment)
- `NEXT_PUBLIC_API_BASE_URL` — Optional; leave unset to use the `/api/v1` proxy in `next.config.ts`, or set to `https://<your-render-host>/api/v1`
- `NEXT_PUBLIC_WS_BASE_URL` — Set to `wss://<your-render-host>/api/v1` so Guardian Dashboard WebSockets connect directly to Render (`wss://`) rather than Vercel HTTP rewrites
- `NEXT_PUBLIC_MAP_TILE_URL` *(optional)* — Defaults to OpenStreetMap tiles
- `NEXT_PUBLIC_ACOUSTIC_MODEL_URL` *(optional)* — Hosted TF.js `model.json` URL when a trained acoustic model is ready

---

## 2. Database Migrations (Supabase / PostgreSQL + PostGIS)

1. Ensure the `postgis` extension is enabled on your target database.
2. Run all Alembic migrations from `backend/` before starting the new backend release:
   ```bash
   cd backend
   alembic upgrade head
   ```
   This includes `20261203_0005` (`revoked_tokens` table for persistent refresh-token revocation).

---

## 3. Vercel ↔ Render CORS, Cookie & `wss://` Setup

1. **Render Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT` (single worker keeps in-memory rate limiting & WebSocket room state consistent).
2. **Cookies across Vercel & Render:** `COOKIE_SECURE=true` sets `HttpOnly; Secure; SameSite=None` on `abhaya_refresh_token`, and `CORS_ORIGINS` must match the exact Vercel origin (`https://abhaya-chi.vercel.app`) with `allow_credentials=True`.
3. **WebSockets (`wss://`):** Guardian Dashboard connects directly to `wss://<render-host>/api/v1/ws/sos/{sos_id}` and sends `{"type": "auth", "token": "<access_token>"}` in the first JSON frame (no tokens in URL query strings).

---

## 4. Health Checks & Monitoring

1. Verify backend & DB connectivity:
   ```bash
   curl -s https://<your-render-host>/api/v1/health
   ```
   Expected: `200 OK` with `"status": "ok"` and `"database": "connected"`.
2. Add an external uptime monitor (e.g. UptimeRobot / Better Stack) pinging `/api/v1/health` every 5 minutes.

---

## 5. Safe Rollback Steps

1. **Frontend (Vercel):** Open Vercel Dashboard -> **Deployments** -> select the previous healthy deployment -> **Promote to Production**.
2. **Backend (Render):** Open Render Dashboard -> **Events / Deploys** -> **Rollback to previous deploy** (if rolling back a migration, run `alembic downgrade -1` only after confirming no new data depends on the column/table).

---

## 6. Two-Account Live Test Checklist

1. **Registration & Validation:** On `/register`, test invalid email/phone (verify inline `422` field errors) and register **User A** and **User B** (never expose tokens/cookies in screenshots).
2. **Guardian Linking:** User A invites User B on `/guardians`; User B accepts and keeps **Allow live location** enabled.
3. **Live SOS & WebSocket:** User B opens `/guardian-dashboard` (confirm `Live stream` badge and 1 `wss://` socket in DevTools Network -> WS). User A triggers SOS on `/sos` and confirms User B receives live updates without reconnect thrashing.
4. **Offline Queue:** On `/sos`, switch DevTools Network to **Offline**, trigger SOS (confirm **"Queued — waiting for connection"** + **Cancel** button), then switch back online and verify single `event_id` replay.
5. **Safe Map & Legal AI:** On `/safe-map`, verify route scoring + Safety Estimate Disclaimer; on `/chatbot`, test an in-corpus query (citations shown) and an out-of-corpus query (refusal returned).
