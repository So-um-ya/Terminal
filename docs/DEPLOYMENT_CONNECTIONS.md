# TERMINAL — Production Deployment Architecture & Connections Guide

**Target Architecture:**
- **Frontend:** Vercel (React 19 + Vite 8 SPA)
- **Backend:** Render (Node.js Express 5 + Socket.IO 4)
- **Database:** Supabase (Managed PostgreSQL)
- **ORM:** Prisma 5.22.0

---

## 1. System Topology & Connection Diagram

```mermaid
flowchart TB
    subgraph Users ["Client Browsers & Campus Screens"]
        Student["Student Terminal\n(Desktop / Mobile)"]
        Presenter["Presenter / Projector Mode\n(Stage / Big Screen)"]
        GM["Game Master Console\n(Event Admin)"]
    end

    subgraph VercelEdge ["Vercel Edge Platform (Frontend)"]
        SPA["Vite Static Build (/dist)\nRewrites to /index.html"]
        ClientConfig["Build-time Config\n(VITE_API_URL, VITE_SOCKET_URL)"]
    end

    subgraph RenderPlatform ["Render Web Service (Backend)"]
        Express["Express 5 REST API\n(/api/auth, /api/sessions, /api/games)"]
        SocketEngine["Socket.IO Persistent Server\n(Rooms: 'session:CODE', 'user:ID')"]
        CORSGuard["Strict CORS & Security Headers\n(CLIENT_URL origin filter)"]
        HealthProbe["Liveness (/health) & Readiness (/api/health)"]
    end

    subgraph SupabaseCloud ["Supabase Cloud (Database Layer)"]
        Pooler["Connection Pooler (Supavisor)\nPort 6543 (?pgbouncer=true)"]
        DirectDB["Direct PostgreSQL Engine\nPort 5432 (Session Mode)"]
        Tables[("11 Relational Tables\nUsers, Games, Challenges, Sessions, etc.")]
    end

    Student -->|HTTPS REST| SPA
    Presenter -->|HTTPS REST| SPA
    GM -->|HTTPS REST| SPA

    SPA -->|HTTPS REST with Bearer JWT| Express
    SPA <-->|WSS WebSockets / Long-Polling| SocketEngine

    Express --> CORSGuard
    SocketEngine --> CORSGuard

    Express -->|Prisma Client Queries (DATABASE_URL)| Pooler
    RenderPlatform -.->|Prisma Migrations & Seeds (DIRECT_URL)| DirectDB

    Pooler --> Tables
    DirectDB --> Tables
```

---

## 2. Environment Variables Matrix

### A. Frontend Variables (`client/.env` / Vercel Project Settings)
> [!IMPORTANT]
> Vite embeds `VITE_*` variables into client-side JavaScript at **build time**. If you update these values on Vercel, you must trigger a **Redeploy** for the changes to take effect.
> **Never** place private database keys, passwords, or JWT secrets in frontend variables.

| Variable | Required | Example Production Value | Purpose & Notes |
| :--- | :---: | :--- | :--- |
| `VITE_API_URL` | **Yes** | `https://terminal-api.onrender.com` | Base HTTPS URL of your deployed Render backend. The client automatically normalizes trailing slashes and handles `/api` route prefixes cleanly. |
| `VITE_SOCKET_URL` | Optional | `https://terminal-api.onrender.com` | Base HTTPS/WSS URL of the Socket.IO server. If omitted, it automatically defaults to `VITE_API_URL`. |

### B. Backend Variables (`server/.env` / Render Web Service Environment)
> [!CAUTION]
> These variables contain sensitive infrastructure secrets and must only be configured on Render or in a protected, uncommitted local `.env`.

| Variable | Required | Example Production Value | Purpose & Notes |
| :--- | :---: | :--- | :--- |
| `DATABASE_URL` | **Yes** | `postgresql://postgres.[REF]:[PASS]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true` | Supabase Transaction Pooler connection string. Powers all runtime queries from Express routes and Socket handlers. |
| `DIRECT_URL` | **Yes** | `postgresql://postgres.[REF]:[PASS]@aws-0-[REGION].pooler.supabase.com:5432/postgres` | Supabase Direct Session connection string. Required by Prisma CLI for migrations (`prisma db push`). |
| `JWT_SECRET` | **Yes** | `d4f8a9e2c1b50736e4f8a1d7c3b9e2f4a6b8c0d2e4f6a8b0c2d4e6f8a0b2c4d6` | Min 32-character secret key for signing student, GM, and admin authentication tokens. |
| `CLIENT_URL` | **Yes** | `https://terminal-game.vercel.app` | Comma-separated list of allowed frontend origins for CORS and Socket.IO handshakes. Automatically permits Vercel branch previews for the same project name. |
| `PORT` | Auto | `10000` (Assigned by Render) | Server listening port. Express reads `process.env.PORT` automatically. |
| `HOST` | Recommended | `0.0.0.0` | Container network interface binding. Ensures Render routes traffic to the container. |
| `NODE_ENV` | **Yes** | `production` | Activates production optimizations, security header policies, and suppresses verbose error traces. |
| `ADMIN_PASSWORD` | Recommended | `StrongRootPass#2026` | Password for the singleton `root` administrator account initialized on startup. |
| `ADMIN_USERNAME` | Optional | `root` | Username for the root administrator account (defaults to `root`). |
| `CODENEX_GM_EMAIL` | Optional | `codenex.gm@campus.edu` | Email address required when running the optional `npm run seed:codenex-gm` bootstrap script. |

---

## 3. Service Configuration Specifications

### 3.1 Supabase Configuration
- **Project Type:** Standard PostgreSQL
- **Connection Mode:**
  - **Runtime queries:** Transaction Pooler (`aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true`)
  - **Schema migrations:** Direct connection (`aws-0-[region].pooler.supabase.com:5432/postgres`)
- **SSL Requirements:** Supabase enforces SSL. Connection strings include standard TLS parameters.

### 3.2 Render Web Service Configuration
- **Service Type:** Web Service
- **Environment:** Node
- **Repository Root:** Project root (`.`)
- **Build Command:**
  ```bash
  npm install && npm run build
  ```
  *(Note: `npm run build` runs `prisma generate` and compiles TypeScript to `server/dist/index.js`)*
- **Start Command:**
  ```bash
  npm start
  ```
- **Health Check Path:** `/health` (Responds instantly with HTTP 200 for Render port binding)
- **Auto-Deploy:** Yes (on Git push to main/master)

### 3.3 Vercel Project Configuration
- **Framework Preset:** Vite
- **Root Directory:** `client`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Rewrite Rule:** Configured via [client/vercel.json](file:///c:/Users/SOUMYA.B/Desktop/Terminal/client/vercel.json):
  ```json
  {
    "rewrites": [
      { "source": "/(.*)", "destination": "/index.html" }
    ]
  }
  ```

---

## 4. Connection Flow & Handshake Mechanics

### 4.1 REST API Request Flow
1. Client initializes Axios with `baseURL = `${API_BASE_URL}/api``.
2. If authenticated, client interceptor attaches `Authorization: Bearer <token>`.
3. Browser performs HTTP `OPTIONS` preflight.
4. Render Express backend validates `Origin` against `CLIENT_URL` and `server/src/config/cors.ts`.
5. Preflight responds with:
   - `Access-Control-Allow-Origin: <origin>`
   - `Access-Control-Allow-Credentials: true`
   - `Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS`
6. Main request executes, queries Supabase via Prisma pooler, and returns JSON.

### 4.2 Real-time Socket.IO Connection Flow
1. Client calls `getSocket()` or `connectSocket()` from [client/src/lib/socket.ts](file:///c:/Users/SOUMYA.B/Desktop/Terminal/client/src/lib/socket.ts).
2. Socket.IO initiates handshake to `SOCKET_URL` (normalized to backend origin, e.g. `https://terminal-api.onrender.com`).
3. Transports negotiate starting with `websocket`, falling back to `polling` if strict corporate/campus firewalls block raw WebSockets.
4. Client passes `{ auth: { token } }` (or `{ isStage: true }` for big-screen presentation views).
5. Backend verifies token, assigns socket to room channels (`session:<CODE>`, `user:<ID>`), and emits real-time events.
