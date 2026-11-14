# TERMINAL — Production Deployment Troubleshooting & Recovery Guide

This guide covers real-world failure patterns encountered when deploying TERMINAL on **Vercel**, **Render**, and **Supabase**, with exact diagnostic steps and non-destructive recovery procedures.

---

## 1. Database & Supabase Diagnostics

### Issue 1.1: `FATAL: (ENOTFOUND) tenant/user postgres.[REF] not found`
- **Symptom:** Backend logs show `PrismaClientInitializationError: Error querying the database: FATAL: (ENOTFOUND) tenant/user postgres.xxxx not found` or `/api/health` returns HTTP 503 with `"database": "error"`.
- **Root Cause:** The Supabase project associated with the tenant ID has been deleted, paused due to inactivity, or the project reference in the connection string is incorrect.
- **Diagnostic Command:**
  ```bash
  # Test connection without printing credentials
  node -e "require('dotenv').config(); const { PrismaClient } = require('@prisma/client'); const p = new PrismaClient(); p.\$queryRaw\`SELECT 1\`.then(()=>console.log('DB OK')).catch(e=>console.error('DB FAIL:', e.message)).finally(()=>p.\$disconnect());"
  ```
- **Recovery Procedure:**
  1. Open [Supabase Dashboard](https://supabase.com/dashboard).
  2. If the project is listed as **Paused**, click **Restore Project**.
  3. If the project was deleted, create a **New Project**.
  4. Copy the new **Transaction Pooler** string and **Direct** connection string from **Project Settings** -> **Database**.
  5. Update `DATABASE_URL` and `DIRECT_URL` in your Render Environment settings.
  6. Push schema: `npx prisma db push`.
  7. Seed data: `npm run db:seed`.

### Issue 1.2: Special Characters in Database Password (`P1000: Authentication failed`)
- **Symptom:** Prisma reports authentication failed even though you copied the password directly from Supabase.
- **Root Cause:** If your database password contains characters like `#`, `@`, `:`, `/`, or `%`, the URI parser misinterprets the username/password boundary.
- **Recovery Procedure:**
  - URL-encode the special characters in the connection string:
    - `@` -> `%40`
    - `#` -> `%23`
    - `:` -> `%3A`
    - `/` -> `%2F`
  - *Example:* `pass#123` becomes `pass%23123`.

### Issue 1.3: Prisma Migration Hangs or Fails on PgBouncer
- **Symptom:** Running `prisma migrate` or `prisma db push` hangs or reports `prepared statement already exists` or `advisory lock error`.
- **Root Cause:** Attempting to execute schema DDL queries through PgBouncer's Transaction Pooler (Port 6543). PgBouncer does not support session-level advisory locks.
- **Recovery Procedure:**
  - Ensure `DIRECT_URL` is configured to Port 5432 (Session mode / direct connection).
  - Verify that `prisma/schema.prisma` contains:
    ```prisma
    datasource db {
      provider  = "postgresql"
      url       = env("DATABASE_URL")
      directUrl = env("DIRECT_URL")
    }
    ```

---

## 2. Render Backend & Socket.IO Diagnostics

### Issue 2.1: Port Binding Timeout on Render
- **Symptom:** Render cancels the deployment after 10–15 minutes with `Timed out waiting for port to be bound`.
- **Root Cause:** The application is listening on `127.0.0.1` instead of `0.0.0.0`, or is failing synchronously during database bootstrap before `httpServer.listen()` is reached.
- **Solution in TERMINAL:**
  - TERMINAL explicitly binds to `HOST = process.env.HOST || '0.0.0.0'` and `process.env.PORT`.
  - Database connectivity checks run *inside* the server listen callback or via `/api/health`, so the HTTP server binds port immediately.
  - Set Render Health Check Path to `/health` (which responds with 200 without waiting on DB).

### Issue 2.2: Cold Starts on Free Tier
- **Symptom:** First request or WebSocket connection after 15 minutes of inactivity takes 45–60 seconds to respond.
- **Root Cause:** Render Free Tier spins down web services after 15 minutes of zero HTTP traffic.
- **Recovery & Workarounds:**
  - Upgrade to Render Starter Tier ($7/mo) for campus game events to ensure persistent uptime and zero lag.
  - Alternatively, set up an external cron/monitor (e.g. UptimeRobot or cron-job.org) that pings `https://your-api.onrender.com/health` every 10 minutes during game days.

### Issue 2.3: Socket.IO Connection Dropping or Transport Errors
- **Symptom:** Browser console logs: `WebSocket connection to 'wss://.../socket.io/' failed` or client falls back to polling constantly.
- **Root Cause:** Reverse proxy or CDN does not support WebSocket upgrading or blocks long-polling sessions.
- **Solution in TERMINAL:**
  - Client in [client/src/lib/socket.ts](file:///c:/Users/SOUMYA.B/Desktop/Terminal/client/src/lib/socket.ts) specifies `transports: ['websocket', 'polling']`.
  - Client automatically negotiates WebSocket connection, falling back gracefully to HTTP long-polling if campus networks block raw WS.

---

## 3. Vercel Frontend Diagnostics

### Issue 3.1: 404 Not Found on Page Refresh (e.g. `/play/ABC12` or `/presenter/ABC12`)
- **Symptom:** Navigating within the app works, but refreshing the page or pasting a direct session URL results in a Vercel 404 page.
- **Root Cause:** Single Page Applications (SPAs) use client-side HTML5 history routing. Vercel must rewrite all non-file route requests to `/index.html`.
- **Verification:**
  - Ensure [client/vercel.json](file:///c:/Users/SOUMYA.B/Desktop/Terminal/client/vercel.json) exists with:
    ```json
    {
      "rewrites": [
        { "source": "/(.*)", "destination": "/index.html" }
      ]
    }
    ```

### Issue 3.2: Frontend Still Connects to `localhost:3001` in Production
- **Symptom:** Deployed Vercel site tries to fetch `http://localhost:3001/api/...` and fails with `ERR_CONNECTION_REFUSED`.
- **Root Cause:** Vite statically bakes `VITE_API_URL` into JavaScript at **build time**. If the environment variable was added or updated *after* the build completed, the bundle still contains the old fallback.
- **Recovery Procedure:**
  1. Open [Vercel Dashboard](https://vercel.com/) -> Project -> **Settings** -> **Environment Variables**.
  2. Verify `VITE_API_URL` is set to your Render backend URL (e.g. `https://terminal-api.onrender.com`).
  3. Navigate to **Deployments** tab.
  4. Click the three dots `...` on the latest deployment -> **Redeploy**.
  5. Check **Use existing build cache**: UNCHECK / leave off to force a clean build.

### Issue 3.3: Mixed Content Warning (HTTPS -> HTTP)
- **Symptom:** Browser blocks requests with: `Mixed Content: The page at 'https://...' was loaded over HTTPS, but requested an insecure resource 'http://...'`.
- **Root Cause:** `VITE_API_URL` is configured with `http://` instead of `https://`.
- **Recovery:** Always use `https://` for deployed Render URLs on Vercel.

---

## 4. CORS & Preflight Diagnostics

### Issue 4.1: `Access-Control-Allow-Origin` Missing or Mismatched
- **Symptom:** Browser console displays:
  ```text
  Access to XMLHttpRequest at 'https://api.onrender.com/api/...' from origin 'https://my-app.vercel.app'
  has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present on the requested resource.
  ```
- **Diagnostic Step:**
  Run the smoke test script:
  ```bash
  node scripts/deployment_smoke_test.cjs https://api.onrender.com https://my-app.vercel.app
  ```
- **Recovery Procedure:**
  1. On Render, open **Environment** variables for the web service.
  2. Check `CLIENT_URL`.
  3. Ensure it matches your exact frontend origin without a trailing slash:
     ```text
     CLIENT_URL="https://my-app.vercel.app"
     ```
  4. If supporting multiple domains (e.g. custom domain + Vercel):
     ```text
     CLIENT_URL="https://my-app.vercel.app,https://campus-terminal.edu"
     ```
  5. Save changes. Render will restart the service and apply the new CORS policy immediately.

---

## 5. Non-Destructive Quick Health Check Script

You can verify your live backend at any time without resetting or modifying any data:

```bash
# Verify live backend health and database connectivity
curl -i https://<YOUR-RENDER-URL>.onrender.com/api/health

# Run full smoke test suite
node scripts/deployment_smoke_test.cjs https://<YOUR-RENDER-URL>.onrender.com https://<YOUR-VERCEL-URL>.vercel.app
```
