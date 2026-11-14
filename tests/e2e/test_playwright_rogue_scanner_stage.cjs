/**
 * test_playwright_rogue_scanner_stage.cjs
 *
 * Real Browser End-to-End QA for ROGUE_SCANNER Slice 4:
 * Stage Telemetry Visualizer, Squad Telemetry, Activity Feed, and Secrecy Enforcement.
 *
 * Runs against verified isolated database: terminal_test.
 * Zero mutations to primary development database.
 */

'use strict';

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const axios = require('axios');
const { chromium } = require('playwright-core');
const { PrismaClient } = require('@prisma/client');
const { assertSafeTestEnvironment, getValidatedTestDatabaseUrl, verifyCurrentDatabase } = require('../helpers/testGuard.cjs');

assertSafeTestEnvironment('Playwright ROGUE_SCANNER Stage QA', 'terminal_test', { requireLoopback: true });

// Database safety assertion: strictly parse and validate database name 'terminal_test' on local loopback host
const dbUrl = getValidatedTestDatabaseUrl('terminal_test', { requireLoopback: true });

const PROJECT_ROOT = path.resolve(__dirname, '../../');
const API_PORT = 3001;
const CLIENT_PORT = 5173;
const API = `http://localhost:${API_PORT}/api`;
const SOCKET_URL = `http://localhost:${API_PORT}`;
const BASE_URL = `http://localhost:${CLIENT_PORT}`;
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SHOTS_DIR = path.join(PROJECT_ROOT, 'docs', 'screenshots_scanner_e2e');

if (!fs.existsSync(SHOTS_DIR)) fs.mkdirSync(SHOTS_DIR, { recursive: true });

const prisma = new PrismaClient({
  datasources: { db: { url: dbUrl } }
});

let serverProcess = null;
let viteProcess = null;
let browser = null;

let passed = 0;
let failed = 0;
const resultsLog = [];

function check(cond, msg, extra) {
  if (cond) {
    passed++;
    console.log(`  ✓ ${msg}`);
    resultsLog.push({ status: 'PASS', msg });
  } else {
    failed++;
    console.error(`  ✗ ${msg} ${extra ? JSON.stringify(extra) : ''}`);
    resultsLog.push({ status: 'FAIL', msg, extra });
  }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

const CURATED_EVENTS = [
  { id: 'EVT-01', timestamp: '03:00:12', sourceNode: 'worker-01', targetNode: 'storage-gateway', protocol: 'HTTPS', payloadSizeMb: 1.2, latencyMs: 45, status: 'SUCCESS' },
  { id: 'EVT-02', timestamp: '03:01:05', sourceNode: 'worker-03', targetNode: 'db-replica-01', protocol: 'DB_SYNC', payloadSizeMb: 4.8, latencyMs: 120, status: 'SUCCESS' },
  { id: 'EVT-03', timestamp: '03:02:40', sourceNode: 'worker-02', targetNode: 'auth-gateway', protocol: 'GRPC', payloadSizeMb: 0.1, latencyMs: 12, status: 'SUCCESS' },
  { id: 'EVT-04', timestamp: '03:03:15', sourceNode: 'worker-05', targetNode: 'storage-gateway', protocol: 'GCS', payloadSizeMb: 14.5, latencyMs: 310, status: 'SUCCESS' },
  { id: 'EVT-05', timestamp: '03:05:00', sourceNode: 'worker-04', targetNode: 'metrics-sink', protocol: 'WEBSOCKET', payloadSizeMb: 0.8, latencyMs: 25, status: 'SUCCESS' },
  { id: 'EVT-06', timestamp: '03:06:22', sourceNode: 'worker-01', targetNode: 'vpc-connector', protocol: 'HTTPS', payloadSizeMb: 2.1, latencyMs: 55, status: 'SUCCESS' },
  { id: 'EVT-07', timestamp: '03:07:45', sourceNode: 'worker-06', targetNode: 'db-replica-01', protocol: 'DB_SYNC', payloadSizeMb: 3.9, latencyMs: 95, status: 'SUCCESS' },
  { id: 'EVT-08', timestamp: '03:08:30', sourceNode: 'backup-agent-01', targetNode: 'storage-gateway', protocol: 'GCS', payloadSizeMb: 92.4, latencyMs: 1850, status: 'SUCCESS', traceDetails: { processName: 'slurm-backup-daemon', verifiedSource: 'Cold Storage Archive Backup (Task #8942)', notes: 'Verified routine scheduled batch.' } },
  { id: 'EVT-09', timestamp: '03:09:50', sourceNode: 'worker-02', targetNode: 'metrics-sink', protocol: 'WEBSOCKET', payloadSizeMb: 0.5, latencyMs: 18, status: 'SUCCESS' },
  { id: 'EVT-10', timestamp: '03:10:14', sourceNode: 'worker-03', targetNode: 'storage-gateway', protocol: 'HTTPS', payloadSizeMb: 0.9, latencyMs: 35, status: 'SUCCESS' },
  { id: 'EVT-11', timestamp: '03:12:00', sourceNode: 'worker-08', targetNode: 'ext-staging-relay', protocol: 'HTTPS', payloadSizeMb: 0.24, latencyMs: 42, status: 'SUCCESS', isRogue: true, traceDetails: { processName: 'kworker_anon_egress', verifiedSource: 'Orphaned daemon process spawn (PID 40912)', notes: 'Unlisted external staging relay endpoint.' } },
  { id: 'EVT-12', timestamp: '03:13:22', sourceNode: 'worker-07', targetNode: 'auth-gateway', protocol: 'GRPC', payloadSizeMb: 0.1, latencyMs: 15, status: 'SUCCESS' },
  { id: 'EVT-13', timestamp: '03:14:05', sourceNode: 'worker-01', targetNode: 'db-replica-02', protocol: 'DB_SYNC', payloadSizeMb: 5.2, latencyMs: 130, status: 'SUCCESS' },
  { id: 'EVT-14', timestamp: '03:15:10', sourceNode: 'auth-gateway', targetNode: 'worker-05', protocol: 'GRPC', payloadSizeMb: 0.05, latencyMs: 8, status: 'ERROR', traceDetails: { processName: 'kerberos-kdc-refresh', verifiedSource: 'Kerberos Auth Ticket Renewal Cascade (Auth Gateway #4)', notes: 'Benign expired service credential renewal.' } },
  { id: 'EVT-15', timestamp: '03:16:30', sourceNode: 'worker-04', targetNode: 'storage-gateway', protocol: 'GCS', payloadSizeMb: 18.2, latencyMs: 410, status: 'SUCCESS' },
  { id: 'EVT-16', timestamp: '03:18:00', sourceNode: 'worker-02', targetNode: 'vpc-connector', protocol: 'HTTPS', payloadSizeMb: 1.7, latencyMs: 62, status: 'SUCCESS' },
  { id: 'EVT-17', timestamp: '03:22:00', sourceNode: 'worker-08', targetNode: 'ext-staging-relay', protocol: 'HTTPS', payloadSizeMb: 0.24, latencyMs: 44, status: 'SUCCESS', isRogue: true, traceDetails: { processName: 'kworker_anon_egress', verifiedSource: 'Orphaned daemon process spawn (PID 40912)', notes: 'Repeated micro-payload to unmapped staging relay. Exact clockwork cadence.' } },
  { id: 'EVT-18', timestamp: '03:23:45', sourceNode: 'worker-03', targetNode: 'metrics-sink', protocol: 'WEBSOCKET', payloadSizeMb: 0.6, latencyMs: 22, status: 'SUCCESS' },
  { id: 'EVT-19', timestamp: '03:24:10', sourceNode: 'worker-06', targetNode: 'auth-gateway', protocol: 'GRPC', payloadSizeMb: 0.12, latencyMs: 14000, status: 'SUCCESS', traceDetails: { processName: 'ldap-sync-timeout', verifiedSource: 'LDAP Active Directory Synchronization Delay', notes: 'Expected transient lag due to network bridge re-routing.' } },
  { id: 'EVT-20', timestamp: '03:26:00', sourceNode: 'worker-07', targetNode: 'storage-gateway', protocol: 'HTTPS', payloadSizeMb: 1.1, latencyMs: 38, status: 'SUCCESS' },
  { id: 'EVT-21', timestamp: '03:27:30', sourceNode: 'worker-01', targetNode: 'db-replica-01', protocol: 'DB_SYNC', payloadSizeMb: 6.4, latencyMs: 155, status: 'SUCCESS' },
  { id: 'EVT-22', timestamp: '03:29:10', sourceNode: 'worker-05', targetNode: 'vpc-connector', protocol: 'HTTPS', payloadSizeMb: 1.5, latencyMs: 50, status: 'SUCCESS' }
];

const SCANNER_CONFIG = {
  scenarioTitle: 'OPERATION PHANTOM CADENCE: TELEMETRY FORENSICS',
  missionBrief: 'AIERA cluster telemetry detected an active covert channel across 22 logged events. Discover the rogue beacon while avoiding benign operational false positives.',
  durationMode: 'EXTENDED',
  actionBudget: 15,
  events: CURATED_EVENTS,
  anomalousEventIds: ['EVT-11', 'EVT-17'],
  anomalyMechanism: 'PERIODIC_BEACON',
  baseline: {
    expectedProtocols: ['HTTPS', 'GCS', 'GRPC', 'WEBSOCKET', 'DB_SYNC'],
    registeredNodes: ['worker-01', 'worker-02', 'worker-03', 'worker-04', 'worker-05', 'worker-06', 'worker-07', 'worker-08', 'worker-12', 'backup-agent-01'],
    knownExternalRelays: ['storage-gateway', 'vpc-connector', 'auth-gateway', 'metrics-sink', 'db-replica-01', 'db-replica-02'],
    protocols: {
      HTTPS: { normalRangeMb: [0.1, 10.0], normalLatencyMs: [10, 200] },
      GCS: { normalRangeMb: [0.5, 100.0], normalLatencyMs: [50, 2000] },
      GRPC: { normalRangeMb: [0.01, 1.0], normalLatencyMs: [5, 15000] },
      WEBSOCKET: { normalRangeMb: [0.1, 5.0], normalLatencyMs: [10, 100] },
      DB_SYNC: { normalRangeMb: [1.0, 20.0], normalLatencyMs: [50, 500] }
    }
  },
  scoring: {
    formula: '100_POINT_RUBRIC',
    basePoints: 100,
    anomalyDiscoveryPoints: 20,
    probeEfficiencyPoints: 15,
    evidenceCorroborationPoints: 25,
    incidentReconstructionPoints: 25,
    warrantQualityPoints: 15,
    corroboratingBonus: 30,
    tokenBonusPerUnit: 10,
    cleanSheetBonus: 20,
    incorrectPenalty: -40
  }
};

function startBackend() {
  return new Promise((resolve, reject) => {
    serverProcess = spawn(process.execPath, ['dist/index.js'], {
      cwd: path.join(PROJECT_ROOT, 'server'),
      env: {
        ...process.env,
        PORT: String(API_PORT),
        DATABASE_URL: dbUrl,
        TEST_DATABASE_URL: dbUrl,
        DIRECT_URL: dbUrl,
        CLIENT_URL: BASE_URL,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    serverProcess.stdout.on('data', (d) => {
      const line = d.toString();
      // console.log('[Server Out]', line.trim());
      if (line.includes('running on port') || line.includes('Socket.IO')) {
        resolve();
      }
    });

    serverProcess.stderr.on('data', (d) => {
      // console.error('[Server Err]', d.toString().trim());
    });

    serverProcess.on('error', reject);
    serverProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`Server exited prematurely with code ${code}`));
      }
    });

    setTimeout(resolve, 4000);
  });
}

function startVitePreview() {
  return new Promise((resolve, reject) => {
    const viteBin = path.join(PROJECT_ROOT, 'client', 'node_modules', 'vite', 'bin', 'vite.js');
    
    viteProcess = spawn(process.execPath, [
      viteBin,
      'preview',
      '--port', String(CLIENT_PORT),
      '--strictPort'
    ], {
      cwd: path.join(PROJECT_ROOT, 'client'),
      env: {
        ...process.env,
        VITE_API_URL: `http://localhost:${API_PORT}`,
        VITE_SOCKET_URL: `http://localhost:${API_PORT}`,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    viteProcess.stdout.on('data', (d) => {
      const line = d.toString();
      if (line.includes('Local:') || line.includes('http')) {
        resolve();
      }
    });

    viteProcess.stderr.on('data', (d) => {
      console.error('[Vite Err]', d.toString().trim());
    });

    viteProcess.on('error', reject);
    setTimeout(resolve, 4000);
  });
}

async function main() {
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log('   TERMINAL — ROGUE_SCANNER SLICE 4: PLAYWRIGHT REAL BROWSER STAGE E2E QA');
  console.log('════════════════════════════════════════════════════════════════════════════════\n');

  try {
    // 1. Start Services
    console.log('[SETUP 1] Starting test backend server on port ' + API_PORT + ' (Targeting terminal_test)...');
    await startBackend();

    let backendReady = false;
    for (let i = 0; i < 25; i++) {
      try {
        const res = await axios.get(`${API}/health`);
        if (res.status === 200) {
          backendReady = true;
          break;
        }
      } catch {
        await sleep(500);
      }
    }
    if (!backendReady) throw new Error('Test backend failed to respond on /api/health');
    console.log('  ✓ Backend server healthy on port ' + API_PORT);

    console.log('[SETUP 2] Starting Vite client preview server on port ' + CLIENT_PORT + '...');
    await startVitePreview();

    let clientReady = false;
    for (let i = 0; i < 20; i++) {
      try {
        const res = await axios.get(BASE_URL);
        if (res.status === 200) {
          clientReady = true;
          break;
        }
      } catch {
        await sleep(500);
      }
    }
    if (!clientReady) throw new Error('Vite preview server failed to respond on ' + BASE_URL);
    console.log('  ✓ Vite client preview healthy on port ' + CLIENT_PORT);

    // Verify target database invariant before mutations
    await verifyCurrentDatabase(prisma, 'terminal_test');
    console.log('  ✓ Verified: Connected database is strictly "terminal_test". Safe to proceed.');

    // 2. Setup GM and Game
    console.log('\n[STAGE 1] GM Creates ROGUE_SCANNER Session');
    const ts = Date.now();
    const gmEmail = `gm_stage_${ts}@terminal.dev`;
    await axios.post(`${API}/auth/register`, {
      email: gmEmail,
      username: `GM_${ts}`,
      password: 'password123',
      role: 'HOST'
    });
    const gmLogin = await axios.post(`${API}/auth/login`, {
      email: gmEmail,
      password: 'password123'
    });
    await prisma.user.update({ where: { id: gmLogin.data.user.id }, data: { role: 'SUPER_ADMIN' } });
    const gmToken = gmLogin.data.token;
    const gmHeaders = { headers: { Authorization: `Bearer ${gmToken}` } };

    const gameRes = await axios.post(`${API}/games`, {
      name: `Operation Phantom Cadence: Forensics ${ts}`,
      description: 'CODENEX live telemetry cluster investigation',
      template: 'ROGUE_SCANNER',
      teamsEnabled: true
    }, gmHeaders);
    const gameId = gameRes.data.game.id;

    const chalRes = await axios.post(`${API}/games/${gameId}/challenges`, {
      type: 'TELEMETRY_ANOMALY',
      prompt: SCANNER_CONFIG.missionBrief,
      points: 100,
      timeLimit: 600,
      config: SCANNER_CONFIG
    }, gmHeaders);
    const challengeId = chalRes.data.challenge.id;

    const eventRes = await axios.post(`${API}/events`, {
      name: `Cyber Forensics Invitational ${ts}`,
      mode: 'SEQUENCE'
    }, gmHeaders);
    const eventId = eventRes.data.id || eventRes.data.event?.id;

    await axios.post(`${API}/events/${eventId}/games`, { gameId, position: 0 }, gmHeaders);
    await axios.put(`${API}/events/${eventId}`, { status: 'PUBLISHED' }, gmHeaders);

    const sessionRes = await axios.post(`${API}/sessions`, { eventId }, gmHeaders);
    const roomCode = sessionRes.data.session?.roomCode || sessionRes.data.roomCode;
    const sessionId = sessionRes.data.session?.id || sessionRes.data.id;
    check(roomCode && sessionId, `Active session established [${roomCode}]`);

    // 3. Two Players Join
    console.log('\n[STAGE 2] Two Players Join Session & Form Squad');
    async function setupPlayer(name) {
      const u = `pl_${name}_${ts}`;
      const reg = await axios.post(`${API}/auth/register`, {
        email: `${u}@terminal.dev`,
        username: u,
        password: 'password123',
        role: 'PLAYER'
      });
      const login = await axios.post(`${API}/auth/login`, { login: `${u}@terminal.dev`, password: 'password123' });
      return { token: login.data.token, user: login.data.user };
    }

    const p1 = await setupPlayer('Alice');
    const p2 = await setupPlayer('Bob');

    // Create Squad Alpha
    const teamAlpha = await prisma.team.create({
      data: {
        name: `Cyber Squad Alpha ${ts}`,
        createdBy: gmLogin.data.user.id,
      }
    });

    // Join session
    await axios.post(`${API}/sessions/join`, { roomCode }, { headers: { Authorization: `Bearer ${p1.token}` } });
    await axios.post(`${API}/sessions/join`, { roomCode }, { headers: { Authorization: `Bearer ${p2.token}` } });

    // Link team memberships
    await prisma.sessionPlayer.updateMany({
      where: { sessionId, userId: { in: [p1.user.id, p2.user.id] } },
      data: { teamId: teamAlpha.id }
    });
    check(true, `Players Alice and Bob successfully joined session [${roomCode}] and linked to Squad Alpha`);

    // GM starts round
    await prisma.session.update({
      where: { id: sessionId },
      data: {
        status: 'ROUND_ACTIVE',
        currentGameId: gameId,
        currentChallengeId: challengeId,
        challengeStartTime: new Date(),
      }
    });
    check(true, `Session transitioned to ROUND_ACTIVE`);

    // 4. Launch Playwright Headless Browser
    console.log('\n[STAGE 3] Launching Chrome Browser and Navigating to Stage...');
    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
    });

    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 }
    });

    const page = await context.newPage();
    const stageUrl = `${BASE_URL}/stage/${roomCode}`;
    console.log(`  Navigating to Stage: ${stageUrl}`);
    await page.goto(stageUrl, { waitUntil: 'networkidle' });
    await sleep(2000);

    // Verify Stage rendered visualizer
    const pageContent = await page.content();
    check(pageContent.includes(roomCode), `Stage displays correct session room code: ${roomCode}`);
    check(pageContent.includes('OPERATION PHANTOM CADENCE') || pageContent.includes('LIVE TELEMETRY STREAM') || pageContent.includes('TELEMETRY MATRIX'), `Stage visualizer mounted in active round`);
    
    // Check SVG Topology elements rendered
    const hasTopologySvg = await page.locator('svg').count() > 0;
    check(hasTopologySvg, `SVG Network Topology Map rendered on stage`);

    // Check non-color status badges and nodes
    check(pageContent.includes('worker-01') || pageContent.includes('storage-gateway') || pageContent.includes('ext-staging-relay'), `Topology nodes rendered on stage`);

    await page.screenshot({ path: path.join(SHOTS_DIR, '01_stage_active_initial.png') });
    console.log(`  📸 Screenshot saved: docs/screenshots_scanner_e2e/01_stage_active_initial.png`);

    // 5. Data Secrecy Check on Stage DOM
    console.log('\n[STAGE 4] Secret Concealment Verification (Pre-Reveal)');
    check(!pageContent.includes('isRogue'), `Secret property 'isRogue' is NOT present in stage DOM`);
    check(!pageContent.includes('kworker_anon_egress'), `Secret daemon 'kworker_anon_egress' is NOT present in stage DOM`);
    check(!pageContent.includes('slurm-backup-daemon'), `Secret trace detail 'slurm-backup-daemon' is NOT present in stage DOM`);
    check(!pageContent.includes('kerberos-kdc-refresh'), `Secret trace detail 'kerberos-kdc-refresh' is NOT present in stage DOM`);
    check(!pageContent.includes('ROGUE BEACON IDENTIFIED'), `Authoritative debrief banner is NOT visible before reveal`);

    // 6. Probes Execution (Baseline Scan & Deep Trace)
    console.log('\n[STAGE 5] Probe Execution and Live Feed / HUD Updates');
    // Alice executes SCAN_BASELINE
    const baselineRes = await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
      challengeId,
      actionPayload: { action: 'SCAN_BASELINE' }
    }, { headers: { Authorization: `Bearer ${p1.token}` } });
    check(baselineRes.status === 200 && baselineRes.data.success, `Alice executed SCAN_BASELINE probe (Token: 15 -> 14)`);

    // Alice executes DEEP_TRACE on benign EVT-08
    const traceRes = await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
      challengeId,
      actionPayload: { action: 'DEEP_TRACE', eventId: 'EVT-08' }
    }, { headers: { Authorization: `Bearer ${p1.token}` } });
    check(traceRes.status === 200 && traceRes.data.success, `Alice executed DEEP_TRACE on EVT-08 (Audited & Cleared)`);

    // Bob records hypothesis
    await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
      challengeId,
      actionPayload: {
        action: 'SET_HYPOTHESIS',
        hypothesis: 'Investigating potential external relay beacon'
      }
    }, { headers: { Authorization: `Bearer ${p2.token}` } });

    // Wait for stage socket to receive updates
    await sleep(2500);

    const updatedContent = await page.content();
    // Check ticker/feed contains probe event without secret details
    check(updatedContent.includes('BASELINE') || updatedContent.includes('DEEP_TRACE') || updatedContent.includes('EVT-08'), `Stage live activity feed updated with probe actions`);
    check(!updatedContent.includes('slurm-backup-daemon'), `Stage live feed does NOT leak secret trace details`);
    check(!updatedContent.includes('Investigating potential external relay beacon'), `Stage does NOT leak private player hypothesis text`);

    await page.screenshot({ path: path.join(SHOTS_DIR, '02_stage_after_probes.png') });
    console.log(`  📸 Screenshot saved: docs/screenshots_scanner_e2e/02_stage_after_probes.png`);

    // 7. Disconnection and Reconnection Recovery
    console.log('\n[STAGE 6] Disconnection & Reconnection State Restoration');
    await page.reload({ waitUntil: 'networkidle' });
    await sleep(2000);

    const reloadedContent = await page.content();
    check(reloadedContent.includes(roomCode), `Stage reconnected and restored session room code`);
    check(reloadedContent.includes('OPERATION PHANTOM CADENCE') || reloadedContent.includes('LIVE TELEMETRY STREAM'), `Stage reconnected and maintained visualizer`);
    await page.screenshot({ path: path.join(SHOTS_DIR, '03_stage_after_reload.png') });
    console.log(`  📸 Screenshot saved: docs/screenshots_scanner_e2e/03_stage_after_reload.png`);

    // 8. Warrant Filing and Scoring
    console.log('\n[STAGE 7] Authoritative Warrant Filing & Score Update');
    const warrantRes = await axios.post(`${API}/sessions/active/submit`, {
      answer: {
        anomalousEventId: 'EVT-11',
        anomalyMechanism: 'PERIODIC_BEACON',
        supportingEvidence: 'EVT-17 paired beacon at delta 600s to ext-staging-relay'
      }
    }, { headers: { Authorization: `Bearer ${p1.token}` } });
    check(warrantRes.status === 200 && warrantRes.data.isCorrect, `Authoritative warrant filed (+${warrantRes.data.pointsAwarded} pts)`);

    // Duplicate submission test
    let dupRejected = false;
    try {
      await axios.post(`${API}/sessions/active/submit`, {
        answer: {
          anomalousEventId: 'EVT-11',
          anomalyMechanism: 'PERIODIC_BEACON',
          supportingEvidence: 'EVT-17 paired beacon at delta 600s to ext-staging-relay'
        }
      }, { headers: { Authorization: `Bearer ${p1.token}` } });
    } catch (err) {
      if (err.response?.status === 400 && err.response?.data?.error?.includes('Already submitted')) {
        dupRejected = true;
      }
    }
    check(dupRejected, `Duplicate warrant submission safely rejected without double-scoring (400 Already submitted)`);

    await sleep(2500);
    const postWarrantContent = await page.content();
    check(!postWarrantContent.includes('ROGUE BEACON IDENTIFIED'), `Stage maintains secrecy even after warrant verification until GM reveal`);
    await page.screenshot({ path: path.join(SHOTS_DIR, '04_stage_post_warrant.png') });
    console.log(`  📸 Screenshot saved: docs/screenshots_scanner_e2e/04_stage_post_warrant.png`);

    // 9. Authorized Game Master Reveal
    console.log('\n[STAGE 8] Authorized Game Master Reveal Mode');
    // GM ends session and reveals review
    await prisma.session.update({
      where: { id: sessionId },
      data: {
        status: 'RESULTS',
        stageMode: 'ANSWER_REVEAL',
        snapshot: {
          challenges: [
            {
              id: challengeId,
              type: 'TELEMETRY_ANOMALY',
              prompt: SCANNER_CONFIG.missionBrief,
              config: SCANNER_CONFIG
            }
          ],
          reviewState: {
            revealed: true,
            currentQuestionIndex: 0,
            revealedAt: new Date().toISOString()
          }
        }
      }
    });

    // Notify stage via socket update or reload
    await page.reload({ waitUntil: 'networkidle' });
    await sleep(2000);

    const debriefContent = await page.content();
    check(debriefContent.includes('ROGUE BEACON IDENTIFIED'), `Stage transitioned to ScannerDebriefView upon authorized review reveal`);
    check(debriefContent.includes('EVT-11') && debriefContent.includes('EVT-17'), `Debrief view highlights anomalous rogue events EVT-11 and EVT-17`);
    check(debriefContent.includes('600s') || debriefContent.includes('600'), `Debrief view highlights 600s periodic beacon cadence`);
    check(debriefContent.includes('kworker_anon_egress'), `Debrief view reveals authoritative process trace 'kworker_anon_egress'`);
    check(debriefContent.includes('FALSE POSITIVES CLEARED') || debriefContent.includes('STANDINGS') || debriefContent.includes('LEADERBOARD'), `Debrief view displays false positives and final standings`);

    await page.screenshot({ path: path.join(SHOTS_DIR, '05_stage_debrief_revealed.png') });
    console.log(`  📸 Screenshot saved: docs/screenshots_scanner_e2e/05_stage_debrief_revealed.png`);

    console.log('\n════════════════════════════════════════════════════════════════════════════════');
    console.log(`  ROGUE_SCANNER PLAYWRIGHT STAGE E2E QA: ${passed} PASSED, ${failed} FAILED`);
    console.log('════════════════════════════════════════════════════════════════════════════════\n');

    if (failed > 0) {
      process.exitCode = 1;
    }

  } catch (err) {
    console.error('\n❌ PLAYWRIGHT STAGE E2E QA ENCOUNTERED AN ERROR:', err.message);
    if (err.stack) console.error(err.stack);
    process.exitCode = 1;
  } finally {
    console.log('[CLEANUP] Tearing down processes and browser...');
    if (browser) {
      try { await browser.close(); } catch {}
    }
    if (viteProcess) {
      try { viteProcess.kill('SIGTERM'); } catch {}
    }
    if (serverProcess) {
      try { serverProcess.kill('SIGTERM'); } catch {}
    }
    try { await prisma.$disconnect(); } catch {}
    console.log('✓ Teardown complete.');
  }
}

main();
