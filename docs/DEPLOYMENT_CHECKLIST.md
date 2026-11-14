# TERMINAL — Production Deployment Checklist

Follow this systematic step-by-step checklist to recover or perform a fresh deployment across **Supabase**, **Render**, and **Vercel**.

---

## Phase 0: Local Pre-flight Verification

Before triggering any remote deployments, ensure local code passes all automated checks:

- [ ] **1. Validate Prisma Schema**
  ```bash
  npx prisma validate --schema=prisma/schema.prisma
  ```
  *Expected Output:* `The schema at prisma\schema.prisma is valid 🚀`

- [ ] **2. Verify Backend Build**
  ```bash
  npm run build
  ```
  *Expected Output:* Prisma client generated and TypeScript compiled to `server/dist/` with 0 errors.

- [ ] **3. Verify Frontend Build**
  ```bash
  cd client && npm run build && cd ..
  ```
  *Expected Output:* Vite bundles `dist/` with 0 errors.

- [ ] **4. Run CORS & Origin Verification Suite**
  ```bash
  node test_cors_security.cjs
  ```
  *Expected Output:* `ALL CORS SECURITY & ORIGIN TESTS PASSED (100%)`

- [ ] **5. Check Git Cleanliness**
  Ensure secrets and local DB files (`.env`, `prisma/dev.db`, `node_modules/`, `server.log`) are in `.gitignore` and not tracked.

---

## Phase 1: Supabase Database Setup

- [ ] **1. Create New Project on Supabase**
  1. Log in to [Supabase Dashboard](https://supabase.com/dashboard).
  2. Click **New Project** and select your organization.
  3. Enter Name (e.g. `terminal-production`) and a strong database password.
  4. Select the region closest to your campus/users (e.g. `ap-south-1 (Mumbai)`).

- [ ] **2. Retrieve Connection Strings**
  1. Navigate to **Project Settings** -> **Database**.
  2. Scroll down to **Connection string**.
  3. Select **Prisma** or **Node.js** tab:
     - Copy the **Transaction Pooler** string (Port 6543 with `?pgbouncer=true`):
       ```text
       postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres?pgbouncer=true
       ```
       *(This will be your `DATABASE_URL`)*
     - Copy the **Direct Connection** string (Port 5432):
       ```text
       postgresql://postgres.[PROJECT-REF]:[YOUR-PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres
       ```
       *(This will be your `DIRECT_URL`)*

- [ ] **3. Push Prisma Schema to Supabase**
  Run this command locally or from your deployment CI with the new credentials:
  ```bash
  # Windows PowerShell
  $env:DATABASE_URL="<your-pooler-url>"
  $env:DIRECT_URL="<your-direct-url>"
  npx prisma db push

  # Or on macOS/Linux:
  DATABASE_URL="<pooler-url>" DIRECT_URL="<direct-url>" npx prisma db push
  ```
  *Expected Output:* `Your database is now in sync with your Prisma schema.`

- [ ] **4. Seed Initial Data (Admin, Clubs & Games)**
  ```bash
  npm run db:seed
  ```
  *Expected Output:* Root administrator account ensured, platform clubs created, starter games registered.

---

## Phase 2: Render Backend Deployment

- [ ] **1. Create Web Service on Render**
  1. Log in to [Render Dashboard](https://dashboard.render.com/).
  2. Click **New +** -> **Web Service**.
  3. Connect your Git repository.

- [ ] **2. Configure Service Settings**
  - **Name:** `terminal-api` (or your preferred handle)
  - **Region:** Match Supabase region if possible
  - **Branch:** `main` (or your production branch)
  - **Root Directory:** `.` *(Keep empty or root so it accesses prisma/schema.prisma)*
  - **Runtime:** `Node`
  - **Build Command:**
    ```bash
    npm install && npm run build
    ```
  - **Start Command:**
    ```bash
    npm start
    ```
  - **Health Check Path:** `/health`

- [ ] **3. Add Environment Variables on Render**
  In the **Environment** tab, add:
  - `NODE_ENV` = `production`
  - `PORT` = `10000` *(or leave default, Render sets `PORT` automatically)*
  - `HOST` = `0.0.0.0`
  - `DATABASE_URL` = `<Your Supabase Transaction Pooler URL>`
  - `DIRECT_URL` = `<Your Supabase Direct Connection URL>`
  - `JWT_SECRET` = `<Generated 64-char random hex string>`
  - `CLIENT_URL` = `https://<YOUR-FRONTEND-APP>.vercel.app` *(Can be updated after Vercel step)*
  - `ADMIN_PASSWORD` = `<Strong custom root admin password>`
  - `ADMIN_USERNAME` = `root`

- [ ] **4. Deploy and Verify Backend Startup**
  1. Click **Create Web Service**.
  2. Wait for build to complete.
  3. Inspect logs for:
     ```text
     🚀 TERMINAL server running on http://0.0.0.0:10000
     📡 Socket.IO initialized
     🗄️ Database connection verified successfully.
     🛡️ Initialized singleton Root Administrator account (username: root)
     ```
  4. Copy public Render URL (e.g. `https://terminal-api.onrender.com`).

---

## Phase 3: Vercel Frontend Deployment

- [ ] **1. Import Project on Vercel**
  1. Log in to [Vercel Dashboard](https://vercel.com/new).
  2. Select and import your Git repository.

- [ ] **2. Configure Project Build Settings**
  - **Framework Preset:** `Vite`
  - **Root Directory:** `client` *(Click 'Edit' and select `client`)*
  - **Build Command:** `npm run build`
  - **Output Directory:** `dist`

- [ ] **3. Set Environment Variables on Vercel**
  In **Environment Variables**, add:
  - `VITE_API_URL` = `https://<YOUR-RENDER-BACKEND-URL>.onrender.com`
  - `VITE_SOCKET_URL` = `https://<YOUR-RENDER-BACKEND-URL>.onrender.com`
  *(Do not add trailing slashes or /api suffixes; the client normalizes them)*

- [ ] **4. Deploy**
  Click **Deploy**. Once built, note the production domain (e.g. `https://terminal-game.vercel.app`).

- [ ] **5. Sync CORS on Render**
  1. Return to **Render** -> `terminal-api` -> **Environment**.
  2. Update `CLIENT_URL` to the exact Vercel domain:
     `https://terminal-game.vercel.app`
  3. Save changes (Render will automatically redeploy the service).

---

## Phase 4: Post-Deployment Smoke Verification

- [ ] **1. Run Smoke Test Suite**
  Run the automated smoke test script against your live URLs:
  ```bash
  node scripts/deployment_smoke_test.cjs https://<YOUR-RENDER-BACKEND>.onrender.com https://<YOUR-VERCEL-FRONTEND>.vercel.app
  ```
  *Expected Output:*
  - `[PASS] GET /health liveness probe`
  - `[PASS] GET /api/health database connectivity`
  - `[PASS] CORS headers match target origin`
  - `[PASS] GET /api/clubs public catalog`
  - `[PASS] Socket.IO transport & CORS handshake passed`

- [ ] **2. Manual In-Browser Check**
  - [ ] Visit Vercel URL -> Page loads cleanly with cyber-dark theme and audio toggle.
  - [ ] Log in as Student (`student@campus.edu` / registered user) -> Shell loads without 401 redirect loop.
  - [ ] Log in as Root Admin (`/login` -> root / configured password) -> Admin dashboard displays active sessions and metrics.
  - [ ] Create a Live Session -> Session code generated (e.g. `ABC12`).
  - [ ] Open Presenter View in another tab (`/presenter/ABC12`) -> Connects to room via Socket.IO.
  - [ ] Join session from Student Terminal -> Presenter player counter increments in real time.
  - [ ] Submit answer -> Server scores, updates real-time leaderboard.
