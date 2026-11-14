/**
 * scripts/qa/audit_phase_g.cjs
 * Comprehensive Phase G Independent Product Acceptance Audit Script
 * 
 * STRICT READ-ONLY & CREDENTIAL-SAFE SPECIFICATION:
 * - Zero database writes (no create, update, upsert, delete, raw SQL mutations)
 * - Enforces canonical testGuard.cjs (strictly terminal_test on local loopback)
 * - Complete redaction of credentials, connection strings, and JWT signatures
 * - Deterministic cross-platform process tree supervision with 120s watchdog
 * - Unique timestamped run directories (previous screenshots preserved intact)
 * - Fixture-aware authorization (marks missing/unauthorized fixtures as BLOCKED)
 */

'use strict';

const path = require('path');
const fs = require('fs');
const http = require('http');
const { spawn, execSync } = require('child_process');
const { chromium } = require('playwright-core');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
const { PrismaClient } = require('@prisma/client');

const {
  getValidatedTestDatabaseUrl,
  verifyCurrentDatabase,
  isLoopbackHost
} = require('../../tests/helpers/testGuard.cjs');

// ─────────────────────────────────────────────────────────────
// 1. ISOLATED ENVIRONMENT & FAIL-CLOSED DATABASE RESOLUTION
// ─────────────────────────────────────────────────────────────

const ROOT_DIR = path.resolve(__dirname, '../../');
const rootEnv = dotenv.config({ path: path.join(ROOT_DIR, '.env') }).parsed || {};
const serverEnv = dotenv.config({ path: path.join(ROOT_DIR, 'server/.env') }).parsed || {};

// Resolve base URL without accepting dangerous fallbacks
let candidateUrl = process.env.TEST_DATABASE_URL || serverEnv.TEST_DATABASE_URL || rootEnv.TEST_DATABASE_URL;

if (!candidateUrl) {
  const baseDbUrl = process.env.DATABASE_URL || serverEnv.DATABASE_URL || rootEnv.DATABASE_URL;
  if (!baseDbUrl) {
    throw new Error('[CRITICAL TEST GUARD] No DATABASE_URL or TEST_DATABASE_URL found in environment. Aborting.');
  }

  let parsed;
  try {
    parsed = new URL(baseDbUrl);
  } catch {
    throw new Error('[CRITICAL TEST GUARD] Base DATABASE_URL is malformed. Aborting.');
  }

  if (!isLoopbackHost(parsed.hostname)) {
    throw new Error(`[CRITICAL TEST GUARD] Database host "${parsed.hostname}" is not a local loopback address. Remote targets forbidden.`);
  }

  // Derive isolated test database target
  parsed.pathname = '/terminal_test';
  candidateUrl = parsed.toString();
}

// Enforce canonical guard: strictly terminal_test on local loopback
process.env.TEST_DATABASE_URL = candidateUrl;
process.env.DATABASE_URL = candidateUrl;
const TEST_DB_URL = getValidatedTestDatabaseUrl('terminal_test', { requireLoopback: true });

// Read-only configuration: NEVER allow writes
delete process.env.ALLOW_TEST_WRITES;
delete process.env.TERMINAL_QA_READ_ONLY_MODE; // Scoped strictly to child backend process
process.env.PORT = '3001';
process.env.NODE_ENV = 'test';
process.env.CLIENT_URL = 'http://localhost:5173';

const JWT_SECRET = serverEnv.JWT_SECRET || rootEnv.JWT_SECRET || 'test_jwt_secret_terminal';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

// Helper: redact sensitive credentials for display
function redactUrl(raw) {
  try {
    const u = new URL(raw);
    const authPart = u.username ? `${u.username}:****@` : '';
    return `${u.protocol}//${authPart}${u.host}${u.pathname}`;
  } catch {
    return '[REDACTED_URL]';
  }
}

// ─────────────────────────────────────────────────────────────
// 2. RUNTIME DIRECTORY & SCREENSHOT SAFETY
// ─────────────────────────────────────────────────────────────

// Each authorized run creates a distinct timestamped directory.
// Existing runs (including the initial 38 screenshots) are NEVER overwritten.
const RUN_TIMESTAMP = new Date().toISOString().replace(/[:.]/g, '-');
const AUDIT_BASE_DIR = path.join(ROOT_DIR, 'docs', 'audit_phase_g');
const RUN_DIR = path.join(AUDIT_BASE_DIR, `run_${RUN_TIMESTAMP}`);
const SHOTS_DIR = path.join(RUN_DIR, 'screenshots');

if (fs.existsSync(RUN_DIR)) {
  throw new Error(`[SAFETY GUARD] Run directory already exists: ${RUN_DIR}. Refusing to overwrite.`);
}

fs.mkdirSync(SHOTS_DIR, { recursive: true });

const prisma = new PrismaClient({ datasources: { db: { url: TEST_DB_URL } } });

// ─────────────────────────────────────────────────────────────
// 3. PROCESS SUPERVISION & DETERMINISTIC TEARDOWN
// ─────────────────────────────────────────────────────────────

let serverProcess = null;
let clientProcess = null;
let browserInstance = null;
let isCleaningUp = false;

function killProcessTree(proc, label = 'Process') {
  if (!proc || !proc.pid) return;
  const pid = proc.pid;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /pid ${pid} /T /F`, { stdio: 'ignore' });
    } else {
      process.kill(-pid, 'SIGKILL');
    }
    console.log(`  ✓ Terminated ${label} tree (PID: ${pid})`);
  } catch {
    try {
      proc.kill('SIGKILL');
    } catch {}
  }
}

async function cleanupAndTeardown(exitCode = 0) {
  if (isCleaningUp) return;
  isCleaningUp = true;
  console.log('\n[TEARDOWN] Initiating deterministic process cleanup...');

  if (browserInstance) {
    try {
      await browserInstance.close();
      console.log('  ✓ Browser closed');
    } catch {}
  }

  if (serverProcess) {
    killProcessTree(serverProcess, 'Backend Test Server');
    serverProcess = null;
  }

  if (clientProcess) {
    killProcessTree(clientProcess, 'Vite Preview Server');
    clientProcess = null;
  }

  try {
    await prisma.$disconnect();
    console.log('  ✓ Disconnected test database client');
  } catch {}

  console.log('[TEARDOWN] Complete.');
  if (typeof exitCode === 'number') {
    process.exit(exitCode);
  }
}

// Global 120-second watchdog timer
const WATCHDOG_TIMEOUT_MS = 120000;
const watchdogTimer = setTimeout(() => {
  console.error(`\n🚨 [WATCHDOG EXPIRED] Audit exceeded ${WATCHDOG_TIMEOUT_MS / 1000}s limit. Forcing safe teardown.`);
  cleanupAndTeardown(1);
}, WATCHDOG_TIMEOUT_MS);
watchdogTimer.unref();

process.on('SIGINT', () => cleanupAndTeardown(130));
process.on('SIGTERM', () => cleanupAndTeardown(143));
process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION]', err.message);
  cleanupAndTeardown(1);
});

// ─────────────────────────────────────────────────────────────
// 4. UTILITIES
// ─────────────────────────────────────────────────────────────

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function waitForHttp(url, timeoutMs = 20000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    function probe() {
      http.get(url, (res) => {
        if (res.statusCode && res.statusCode < 500) {
          resolve(true);
        } else {
          retry();
        }
      }).on('error', retry);
    }
    function retry() {
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`Timeout waiting for HTTP response at ${url}`));
      } else {
        setTimeout(probe, 400);
      }
    }
    probe();
  });
}

// ─────────────────────────────────────────────────────────────
// 5. AUDIT SUITE EXECUTION
// ─────────────────────────────────────────────────────────────

async function main() {
  console.log('================================================================');
  console.log('   TERMINAL — PHASE G INDEPENDENT PRODUCT ACCEPTANCE AUDIT      ');
  console.log('   Strict Read-Only Mode & Canonical Safety Guard Active        ');
  console.log('================================================================');
  console.log('Target Database:', redactUrl(TEST_DB_URL));
  console.log('Output Directory:', RUN_DIR);

  // 1. Verify live connected database is strictly terminal_test
  await prisma.$connect();
  const confirmedDb = await verifyCurrentDatabase(prisma, 'terminal_test');
  console.log(`✓ Confirmed live database invariant: "${confirmedDb}"`);

  // 2. Query test users (Read-Only)
  const gmUser = await prisma.user.findFirst({
    where: { role: 'GAME_MASTER', approvalStatus: 'APPROVED' },
    select: { id: true, email: true, role: true, approvalStatus: true }
  });
  const playerUser = await prisma.user.findFirst({
    where: { role: 'PLAYER', approvalStatus: 'APPROVED' },
    select: { id: true, email: true, role: true, approvalStatus: true }
  });
  const adminUser = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN', approvalStatus: 'APPROVED' },
    select: { id: true, email: true, role: true, approvalStatus: true }
  });

  if (!gmUser || !playerUser || !adminUser) {
    throw new Error('[FIXTURE ERROR] Missing required test accounts in terminal_test. Refusing to manufacture records.');
  }

  // Mint in-memory test tokens (NEVER logged or saved to disk)
  const gmToken = jwt.sign({ userId: gmUser.id, role: gmUser.role, approvalStatus: gmUser.approvalStatus }, JWT_SECRET, { expiresIn: '1h' });
  const playerToken = jwt.sign({ userId: playerUser.id, role: playerUser.role, approvalStatus: playerUser.approvalStatus }, JWT_SECRET, { expiresIn: '1h' });
  const adminToken = jwt.sign({ userId: adminUser.id, role: adminUser.role, approvalStatus: adminUser.approvalStatus }, JWT_SECRET, { expiresIn: '1h' });

  console.log('✓ In-memory JWT credentials prepared (redacted from logs).');

  // 3. Inspect existing fixtures (Read-Only)
  // Check for GM-owned QUIZ game
  const gmQuizGame = await prisma.game.findFirst({
    where: { template: 'QUIZ', designerId: gmUser.id },
    select: { id: true, name: true, template: true }
  });

  // Check for published built-in game instances
  const publishedWitness = await prisma.game.findFirst({
    where: { template: 'THE_WITNESS', status: 'PUBLISHED' },
    select: { id: true, name: true, template: true }
  });
  const publishedRogue = await prisma.game.findFirst({
    where: { template: 'ROGUE_SCANNER', status: 'PUBLISHED' },
    select: { id: true, name: true, template: true }
  });
  const publishedDataHunt = await prisma.game.findFirst({
    where: { template: 'DATA_HUNT', status: 'PUBLISHED' },
    select: { id: true, name: true, template: true }
  });

  // Check for active club
  const activeClub = await prisma.club.findFirst({
    where: { status: 'ACTIVE' },
    select: { id: true, name: true, slug: true }
  });

  // Check for existing live session (STRICTLY READ-ONLY — ZERO SESSIONS CREATED)
  const liveSession = await prisma.session.findFirst({
    where: { status: { in: ['LOBBY', 'STARTING', 'ROUND_ACTIVE', 'ROUND_LOCKED', 'RESULTS'] } },
    select: { id: true, roomCode: true, status: true, stageMode: true }
  });

  console.log('✓ Fixture survey complete (Strict Read-Only).');

  // 4. Spawn backend test server directly using node
  console.log('\n[LAUNCH] Starting backend test server (port 3001)...');
  const serverDist = path.join(ROOT_DIR, 'server', 'dist', 'index.js');
  serverProcess = spawn(process.execPath, [serverDist], {
    cwd: path.join(ROOT_DIR, 'server'),
    env: {
      ...process.env,
      PORT: '3001',
      DATABASE_URL: TEST_DB_URL,
      TEST_DATABASE_URL: TEST_DB_URL,
      NODE_ENV: 'test',
      CLIENT_URL: 'http://localhost:5173',
      TERMINAL_QA_READ_ONLY_MODE: 'true' // Dedicated QA read-only mode scoped strictly to child backend
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  serverProcess.stdout.on('data', (d) => {
    const s = d.toString();
    if (s.includes('running on port') || s.includes('READY')) {
      console.log('  [Server]', s.trim());
    }
  });

  // 5. Spawn Vite preview server directly using node
  console.log('[LAUNCH] Starting client preview server (port 5173)...');
  const viteBin = path.join(ROOT_DIR, 'client', 'node_modules', 'vite', 'bin', 'vite.js');
  clientProcess = spawn(process.execPath, [viteBin, 'preview', '--port', '5173'], {
    cwd: path.join(ROOT_DIR, 'client'),
    stdio: ['ignore', 'pipe', 'pipe']
  });

  // Wait for servers to be healthy
  await waitForHttp('http://localhost:3001/health', 15000);
  console.log('✓ Backend test server healthy on port 3001');
  await waitForHttp('http://localhost:5173', 15000);
  console.log('✓ Client preview server healthy on port 5173');

  // 6. Launch Headless Chromium via Playwright
  console.log('\n[LAUNCH] Launching Headless Chromium...');
  browserInstance = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu']
  });

  const auditLog = {
    runId: `run_${RUN_TIMESTAMP}`,
    timestamp: new Date().toISOString(),
    viewportsTested: ['1920x1080', '1366x768', '390x844'],
    databaseTarget: redactUrl(TEST_DB_URL),
    routes: {},
    authoringInspection: {},
    stageInspection: {},
    consoleErrors: []
  };

  const VIEWPORTS = [
    { name: '1920x1080', width: 1920, height: 1080, isMobile: false },
    { name: '1366x768', width: 1366, height: 768, isMobile: false },
    { name: '390x844', width: 390, height: 844, isMobile: true }
  ];

  for (const vp of VIEWPORTS) {
    console.log(`\n------------------------------------------------------------`);
    console.log(` AUDITING VIEWPORT: ${vp.name} (${vp.width}x${vp.height})`);
    console.log(`------------------------------------------------------------`);

    const context = await browserInstance.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.isMobile
    });

    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!text.includes('websocket') && !text.includes('favicon')) {
          auditLog.consoleErrors.push({ viewport: vp.name, url: page.url(), text });
        }
      }
    });

    async function setAuth(token, userObj) {
      await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
      await page.evaluate(({ t, u }) => {
        localStorage.setItem('terminal_token', t);
        localStorage.setItem('token', t);
        if (u) localStorage.setItem('terminal_user', JSON.stringify(u));
        sessionStorage.setItem('terminal_token', t);
      }, { t: token, u: userObj });
      await sleep(200);
    }

    async function capture(screenKey, routeUrl) {
      const filename = `${vp.name}_${screenKey}.png`;
      const fullPath = path.join(SHOTS_DIR, filename);

      let responseStatus = 200;
      let loadError = null;

      try {
        const res = await page.goto(routeUrl, { waitUntil: 'networkidle', timeout: 10000 });
        if (res) responseStatus = res.status();
      } catch (err) {
        loadError = err.message;
      }

      await sleep(600);
      await page.screenshot({ path: fullPath, fullPage: false });

      // Check whether page loaded an error/forbidden condition
      const isForbidden = responseStatus === 403 || await page.evaluate(() => document.body.innerText.includes('Forbidden') || document.body.innerText.includes('Access Denied'));
      const isNotFound = responseStatus === 404 || await page.evaluate(() => document.body.innerText.includes('404') || document.body.innerText.includes('Not Found'));

      let status = 'VERIFIED_RENDER';
      if (loadError) status = `FAILED_TIMEOUT: ${loadError}`;
      else if (isForbidden) status = 'FAILED_HTTP_403_FORBIDDEN';
      else if (isNotFound) status = 'FAILED_HTTP_404_NOT_FOUND';
      else if (responseStatus >= 400) status = `FAILED_HTTP_${responseStatus}`;

      console.log(`  📸 [${status}] ${filename}`);

      if (!auditLog.routes[screenKey]) {
        auditLog.routes[screenKey] = {};
      }
      auditLog.routes[screenKey][vp.name] = {
        route: routeUrl,
        status,
        screenshot: filename,
        httpStatus: responseStatus
      };

      return { filename, status };
    }

    // 1. Audit /login
    await capture('01_login', 'http://localhost:5173/login');

    // 2. Audit /gm (Game Master Workspace Overview)
    await setAuth(gmToken, gmUser);
    await capture('02_gm_overview', 'http://localhost:5173/gm');

    // 3. Audit /gm?tab=games (Games Library Grid)
    await capture('03_gm_games_library', 'http://localhost:5173/gm?tab=games');

    // 4. Audit Game Authoring
    // QUIZ Editor: Must only be audited with an authorized GM-owned game fixture
    if (gmQuizGame) {
      await capture('04_editor_quiz', `http://localhost:5173/games/${gmQuizGame.id}/edit`);
      if (vp.name === '1920x1080') {
        auditLog.authoringInspection.QUIZ = {
          gameId: gmQuizGame.id,
          status: 'VERIFIED_ACCESSIBLE'
        };
      }
    } else {
      console.log('  ⚠️ QUIZ editor audit skipped: BLOCKED_FIXTURE_UNAVAILABLE (No GM-owned quiz fixture)');
      if (vp.name === '1920x1080') {
        auditLog.authoringInspection.QUIZ = {
          status: 'BLOCKED_FIXTURE_UNAVAILABLE',
          reason: 'No QUIZ game exists in terminal_test with designerId matching authenticated GM'
        };
      }
    }

    // Built-in Game Inspection (Built-in games are not customizable)
    if (publishedRogue) {
      await capture('05_builtin_rogue_scanner', `http://localhost:5173/games/${publishedRogue.id}/edit`);
    }

    // 5. Audit Student Terminal (/terminal)
    await setAuth(playerToken, playerUser);
    await capture('06_student_terminal', 'http://localhost:5173/terminal');

    // 6. Audit Stage and Presenter Views (Strictly Read-Only)
    if (liveSession) {
      await capture('07_stage_view', `http://localhost:5173/stage/${liveSession.roomCode}`);
      await capture('08_presenter_view', `http://localhost:5173/presenter/${liveSession.roomCode}`);

      // DO NOT navigate to student gameplay cockpit (/play/:code) in read-only audit
      // Real-time student socket connection initiates sessionPlayer.upsert and disconnect update mutations.
      if (!auditLog.routes['09_student_cockpit']) {
        auditLog.routes['09_student_cockpit'] = {};
      }
      auditLog.routes['09_student_cockpit'][vp.name] = {
        route: `/play/${liveSession.roomCode}`,
        status: 'BLOCKED_MUTATING_ROUTE',
        reason: 'Student gameplay cockpit (/play/:code) establishes real-time player socket connections that trigger sessionPlayer.upsert and disconnect update mutations. Navigations to this route are omitted during strict read-only audit to guarantee zero database mutations.',
        isBlocked: true
      };
      console.log(`  🚫 [BLOCKED_MUTATING_ROUTE] 09_student_cockpit (/play/${liveSession.roomCode}) — Socket lifecycle mutation route omitted`);

      if (vp.name === '1920x1080') {
        auditLog.stageInspection = {
          sessionCode: liveSession.roomCode,
          stageAndPresenterStatus: 'VERIFIED_SESSION_PRESENT',
          studentCockpitStatus: 'BLOCKED_MUTATING_ROUTE',
          studentCockpitReason: 'Player socket lifecycle triggers sessionPlayer.upsert/update mutations. Omitted in read-only audit.'
        };
      }
    } else {
      console.log('  ⚠️ Stage & Presenter audit skipped: BLOCKED_FIXTURE_UNAVAILABLE (No active session exists)');
      if (vp.name === '1920x1080') {
        auditLog.stageInspection = {
          status: 'BLOCKED_FIXTURE_UNAVAILABLE',
          reason: 'No active session found in terminal_test. Auditing in strict read-only mode.'
        };
      }
    }

    // 7. Audit Root Admin (/admin)
    await setAuth(adminToken, adminUser);
    await capture('10_root_admin', 'http://localhost:5173/admin');

    // 8. Audit Club Dashboard
    if (activeClub) {
      await setAuth(gmToken, gmUser);
      await capture('11_club_dashboard', `http://localhost:5173/clubs/${activeClub.id}`);
    } else {
      console.log('  ⚠️ Club audit skipped: BLOCKED_FIXTURE_UNAVAILABLE (No active club fixture)');
    }

    await context.close();
  }

  // Save audit data log in run directory
  const logPath = path.join(RUN_DIR, 'audit_results.json');
  fs.writeFileSync(logPath, JSON.stringify(auditLog, null, 2));
  console.log(`\n✓ Saved run audit log: ${logPath}`);
  console.log(`✓ Saved run screenshots in: ${SHOTS_DIR}`);

  await cleanupAndTeardown(0);
}

// Execute main with error trapping
if (require.main === module) {
  main().catch((err) => {
    console.error('Fatal Audit Runner Failure:', err);
    cleanupAndTeardown(1);
  });
}

module.exports = { main, cleanupAndTeardown };
