# ABHAYA (SurakshaAI) — Production Deployment, Monitoring & Backup Guide

> **Document Purpose:** Covers production infrastructure, secrets management, monitoring, and backup/recovery procedures for **Phase 10 (`T10.1`–`T10.2`)**.

---

## 1. Production Architecture & Containers

- **Database:** Managed PostgreSQL + PostGIS (e.g., Supabase Pro/Team or managed RDS with PostGIS 3.3+).
- **Backend (`backend/Dockerfile`):** Stateless FastAPI service running as non-root user `abhaya` on port `8000` behind a TLS-terminating reverse proxy/load balancer.
- **Frontend (`frontend/Dockerfile`):** Next.js 15 PWA production server running as non-root user `nextjs` on port `3000`.

---

## 2. Required Production Environment Variables

Configure via your cloud secret manager (never commit `.env` files to Git):

### Backend
- `APP_ENV=production`
- `DEBUG=false` (disables `/docs` and `/redoc` in production)
- `DATABASE_URL=postgresql+asyncpg://...` (with SSL/TLS enabled)
- `JWT_SECRET_KEY=<32+ byte cryptographically random secret>`
- `COOKIE_SECURE=true` (enforces `Secure` flag on `HttpOnly` refresh cookies over HTTPS)
- `CORS_ORIGINS=https://your-production-domain.com`
- `OSRM_BASE_URL=<managed or self-hosted OSRM URL>`
- `GEMINI_API_KEY=<Gemini API key>` (optional; falls back to verified-extractive RAG if unset)
- `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`

### Frontend
- `NEXT_PUBLIC_API_BASE_URL=https://api.your-production-domain.com/api/v1`
- `NEXT_PUBLIC_MAP_TILE_URL=<OSM or MapTiler tile URL>`

---

## 3. Migrations & Release Verification

1. Run Alembic migrations before rolling out new backend containers:
   ```bash
   alembic upgrade head
   ```
2. Verify health endpoint returns `200 OK` with `"status": "healthy"`:
   ```bash
   curl -fsS https://api.your-production-domain.com/api/v1/health
   ```

---

## 4. Monitoring, Alerting & Backup Recovery

- **Uptime & Health Monitoring:** Poll `GET /api/v1/health` every 30–60s; alert on non-200 (`503 degraded`) or latency > 2s.
- **Structured Logs:** Backend emits JSON logs with `request_id` correlation headers (`X-Request-ID`) for centralized log aggregation.
- **Database Backups:** Enable automated daily PostgreSQL/Supabase backups + Point-in-Time Recovery (PITR). Perform a periodic restore drill into a staging database and run `SELECT PostGIS_Version();` + `alembic current` to verify integrity.
