/**
 * test_playwright_bug_hunt.cjs
 *
 * Real Browser End-to-End Playwright QA Suite for DEAD CODE: THE BUG HUNT.
 *
 * SAFETY INVARIANTS:
 *   - Strictly verifies connected database is "terminal_test".
 *   - Zero writes to primary development or production database.
 *   - Real Chromium browser via playwright-core.
 *   - Tests complete student journey + live stage synchronization.
 *   - Captures verification screenshots in docs/screenshots_bug_hunt/.
 */

'use strict';

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const axios = require('axios');
const { chromium } = require('playwright-core');
const { PrismaClient } = require('@prisma/client');

// Safety guard
process.env.ALLOW_TEST_WRITES = 'true';
const { assertSafeTestEnvironment } = require('../helpers/testGuard.cjs');
assertSafeTestEnvironment('Playwright BUG_HUNT E2E Suite');

const PROJECT_ROOT = path.resolve(__dirname, '../../');
const API_PORT = 3001;
const CLIENT_PORT = 5173;
const API = `http://localhost:${API_PORT}/api`;
const SOCKET_URL = `http://localhost:${API_PORT}`;
const BASE_URL = `http://localhost:${CLIENT_PORT}`;
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SHOTS_DIR = path.join(PROJECT_ROOT, 'docs', 'screenshots_bug_hunt');

if (!fs.existsSync(SHOTS_DIR)) fs.mkdirSync(SHOTS_DIR, { recursive: true });

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres:Soumya%4027042006@localhost:5432/terminal_test';
const prisma = new PrismaClient({
  datasources: { db: { url: TEST_DB_URL } },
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
    console.error(`  ✗ ${msg}`, extra ? JSON.stringify(extra) : '');
    resultsLog.push({ status: 'FAIL', msg, extra });
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function verifyDatabaseIdentity() {
  console.log('[SAFETY] Verifying connected database identity...');
  const res = await prisma.$queryRawUnsafe('SELECT current_database() as db_name;');
  const actualDb = res && res[0] && res[0].db_name;
  console.log(`  Target DB reported: "${actualDb}"`);

  if (actualDb !== 'terminal_test') {
    throw new Error(
      `CRITICAL SAFETY VIOLATION: Connected database is "${actualDb}", but MUST be strictly "terminal_test".\nAborting.`
    );
  }
  console.log('  ✓ Connected database identity verified: EXACT MATCH for "terminal_test".');
}

function startBackend() {
  return new Promise((resolve, reject) => {
    serverProcess = spawn(process.execPath, ['dist/index.js'], {
      cwd: path.join(PROJECT_ROOT, 'server'),
      env: {
        ...process.env,
        PORT: String(API_PORT),
        DATABASE_URL: TEST_DB_URL,
        TEST_DATABASE_URL: TEST_DB_URL,
        CLIENT_URL: BASE_URL,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    serverProcess.stdout.on('data', (d) => {
      const line = d.toString();
      if (line.includes('running on port') || line.includes('Socket.IO')) {
        resolve();
      }
    });

    serverProcess.stderr.on('data', () => {});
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

    viteProcess = spawn(
      process.execPath,
      [viteBin, 'preview', '--port', String(CLIENT_PORT), '--strictPort'],
      {
        cwd: path.join(PROJECT_ROOT, 'client'),
        env: {
          ...process.env,
          VITE_API_URL: `http://localhost:${API_PORT}`,
          VITE_SOCKET_URL: `http://localhost:${API_PORT}`,
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      }
    );

    viteProcess.stdout.on('data', (d) => {
      const line = d.toString();
      if (line.includes('Local:') || line.includes('http')) {
        resolve();
      }
    });

    viteProcess.stderr.on('data', () => {});
    viteProcess.on('error', reject);
    setTimeout(resolve, 4000);
  });
}

async function seedAuth(page, token, user) {
  await page.goto(`${BASE_URL}/login`);
  await page.evaluate(
    ({ t, u }) => {
      localStorage.setItem('terminal_token', t);
      localStorage.setItem('token', t);
      localStorage.setItem('terminal_user', JSON.stringify(u));
    },
    { t: token, u: user }
  );
}

async function run() {
  console.log('\n==================================================================');
  console.log('🎭 PLAYWRIGHT REAL BROWSER E2E: DEAD CODE — THE BUG HUNT');
  console.log('==================================================================\n');

  try {
    // ─── 1. SAFETY VERIFICATION ───
    await verifyDatabaseIdentity();

    // ─── 2. LAUNCH SERVERS ───
    console.log('\n[SERVER] Starting backend on port ' + API_PORT + '...');
    await startBackend();

    let backendReady = false;
    for (let i = 0; i < 20; i++) {
      try {
        const res = await axios.get(`${API}/health`);
        if (res.status === 200) {
          backendReady = true;
          break;
        }
      } catch {
        await sleep(300);
      }
    }
    if (!backendReady) throw new Error('Backend failed to respond on /api/health');
    console.log('  ✓ Backend healthy.');

    console.log('[CLIENT] Starting Vite preview server on port ' + CLIENT_PORT + '...');
    await startVitePreview();

    let clientReady = false;
    for (let i = 0; i < 20; i++) {
      try {
        const res = await axios.get(`${BASE_URL}`);
        if (res.status === 200) {
          clientReady = true;
          break;
        }
      } catch {
        await sleep(300);
      }
    }
    if (!clientReady) throw new Error('Vite client failed to respond on port ' + CLIENT_PORT);
    console.log('  ✓ Client healthy.');

    // ─── 3. SEED GAME & SESSION FIXTURES ───
    console.log('\n[SEED] Provisioning Case 17 Live Session...');
    const { CASE_17_SCHOLARSHIP } = require('../../server/dist/fixtures/bugHuntFixtures');

    const gmEmail = `gm_e2e_bh_${Date.now()}@terminal.test`;
    await axios.post(`${API}/auth/register`, {
      email: gmEmail,
      username: `GM_BH_${Date.now().toString().slice(-4)}`,
      password: 'password123',
      role: 'HOST',
    });
    const gmAuth = await axios.post(`${API}/auth/login`, { email: gmEmail, password: 'password123' });
    const gmToken = gmAuth.data.token;
    await prisma.user.update({ where: { id: gmAuth.data.user.id }, data: { role: 'SUPER_ADMIN' } });

    const studentEmail = `student_sam_${Date.now()}@terminal.test`;
    await axios.post(`${API}/auth/register`, {
      email: studentEmail,
      username: `SamDeveloper_${Date.now().toString().slice(-4)}`,
      password: 'password123',
      role: 'STUDENT',
    });
    const studentAuth = await axios.post(`${API}/auth/login`, { email: studentEmail, password: 'password123' });
    const studentToken = studentAuth.data.token;
    const studentUser = studentAuth.data.user;

    const gameRes = await axios.post(
      `${API}/games`,
      {
        name: 'Dead Code: Case Files',
        description: 'Forensic inspection of malfunctioning rules.',
        template: 'BUG_HUNT',
      },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    const gameId = gameRes.data.game.id;

    const chalRes = await axios.post(
      `${API}/games/${gameId}/challenges`,
      {
        type: 'DECISION',
        prompt: CASE_17_SCHOLARSHIP.narrative,
        points: 100,
        timeLimit: 180,
        config: CASE_17_SCHOLARSHIP,
      },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    const challengeId = chalRes.data.challenge.id;

    const eventRes = await axios.post(
      `${API}/events`,
      { name: 'Terminal Championship', mode: 'SEQUENCE' },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    const eventId = eventRes.data.id || eventRes.data.event?.id;

    await axios.post(
      `${API}/events/${eventId}/games`,
      { gameId, position: 0 },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    await axios.put(
      `${API}/events/${eventId}`,
      { status: 'PUBLISHED' },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );

    const sessionRes = await axios.post(
      `${API}/sessions`,
      { eventId },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    const roomCode = sessionRes.data.session?.roomCode;
    const sessionId = sessionRes.data.session?.id;

    // Join Student Sam
    await axios.post(
      `${API}/sessions/join`,
      { roomCode },
      { headers: { Authorization: `Bearer ${studentToken}` } }
    );

    // Host transitions session to active question
    await prisma.session.update({
      where: { id: sessionId },
      data: {
        status: 'QUESTION_ACTIVE',
        currentGameId: gameId,
        currentChallengeId: challengeId,
        challengeStartTime: new Date(),
        questionEndsAt: new Date(Date.now() + 180000),
      },
    });

    console.log(`  ✓ Session ready: Room Code [${roomCode}]`);

    // ─── 4. LAUNCH PLAYWRIGHT BROWSER ───
    console.log('\n[BROWSER] Launching Chrome via Playwright...');
    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--window-size=1280,800'],
    });

    // ─── 5. STAGE CONTEXT & SCREENSHOT 1 ───
    console.log('\n[STAGE] Opening Stage Monitor View...');
    const stageContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const stagePage = await stageContext.newPage();
    await stagePage.goto(`${BASE_URL}/stage/${roomCode}`, { waitUntil: 'networkidle' });
    await sleep(1500);

    const stageIncidentText = await stagePage.textContent('body');
    check(
      stageIncidentText.includes('SYSTEM INVESTIGATION UNIT') || stageIncidentText.includes('ACTIVE INCIDENT') || stageIncidentText.includes('CASE #17'),
      'Stage renders Cybercore incident file and title'
    );
    check(stageIncidentText.includes('FAULT INPUT'), 'Stage displays Fault Input telemetry');
    check(stageIncidentText.includes('EXPECTED OUTPUT'), 'Stage displays Expected Output');

    await stagePage.screenshot({ path: path.join(SHOTS_DIR, '01_stage_active_incident.png'), fullPage: true });
    console.log('  📸 Captured: 01_stage_active_incident.png');

    // ─── 6. STUDENT CONTEXT & WORKSTATION ───
    console.log('\n[STUDENT] Opening Student Workstation View...');
    const studentContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const studentPage = await studentContext.newPage();
    await seedAuth(studentPage, studentToken, studentUser);

    await studentPage.goto(`${BASE_URL}/play/${roomCode}`, { waitUntil: 'networkidle' });
    await sleep(2000);

    const studentBody = await studentPage.textContent('body');
    check(
      studentBody.includes('INCIDENT FILE') || studentBody.includes('CASE #17') || studentBody.includes('MISSING SCHOLARSHIP'),
      'Student UI renders BUG_HUNT Case Header'
    );
    check(studentBody.includes('TEST CONSOLE & REPRODUCE'), 'Student UI renders Workstation Navigation Tabs');

    await studentPage.screenshot({ path: path.join(SHOTS_DIR, '02_student_console_view.png'), fullPage: true });
    console.log('  📸 Captured: 02_student_console_view.png');

    // ─── 7. TEST CONSOLE: REPRODUCE BUG ───
    console.log('\n[REPRODUCE] Running Test Console with Fault Input (72)...');
    // Input is already preset to 72 by initial state or we fill it explicitly
    const inputLocator = studentPage.locator('input[placeholder="e.g. 72"]');
    await inputLocator.fill('72');
    const runBtn = studentPage.locator('button:has-text("RUN TEST")');
    await runBtn.click();
    await sleep(1000);

    const afterReproText = await studentPage.textContent('body');
    check(
      afterReproText.includes('BUG REPRODUCED') || afterReproText.includes('REPRODUCED ✓'),
      'Bug reproduction confirmed and bonus badge displayed'
    );

    await studentPage.screenshot({ path: path.join(SHOTS_DIR, '03_bug_reproduced_bonus.png'), fullPage: true });
    console.log('  📸 Captured: 03_bug_reproduced_bonus.png');

    // ─── 8. INSPECT SYSTEM RULES ───
    console.log('\n[RULES] Navigating to System Specification Tab...');
    const rulesTabBtn = studentPage.locator('button:has-text("2. INVESTIGATE SYSTEM RULES")');
    await rulesTabBtn.click();
    await sleep(600);

    const rulesTabText = await studentPage.textContent('body');
    check(rulesTabText.includes('RULE A') && rulesTabText.includes('RULE B') && rulesTabText.includes('RULE C'), 'System specification displays all decision rules');

    await studentPage.screenshot({ path: path.join(SHOTS_DIR, '04_system_rules_inspection.png'), fullPage: true });
    console.log('  📸 Captured: 04_system_rules_inspection.png');

    // ─── 9. PATCH WORKBENCH CONFIGURATION ───
    console.log('\n[PATCH] Navigating to Patch Workbench...');
    const patchTabBtn = studentPage.locator('button:has-text("3. PATCH WORKBENCH")');
    await patchTabBtn.click();
    await sleep(600);

    // Select RULE B in select
    const ruleSelect = studentPage.locator('select').first();
    await ruleSelect.selectOption('rule_b');
    await sleep(300);

    // Set threshold to 75
    const thresholdInput = studentPage.locator('input[placeholder="75"]');
    await thresholdInput.fill('75');
    await sleep(300);

    // Set operator to >=
    const operatorSelect = studentPage.locator('select').nth(1);
    await operatorSelect.selectOption('>=');
    await sleep(300);

    // Select hypothesis on rule_b if available on page
    const hypothesisRadio = studentPage.locator('input[type="radio"][value="rule_b"]');
    if ((await hypothesisRadio.count()) > 0) {
      await hypothesisRadio.check();
    }

    await studentPage.screenshot({ path: path.join(SHOTS_DIR, '05_patch_workbench_configured.png'), fullPage: true });
    console.log('  📸 Captured: 05_patch_workbench_configured.png');

    // ─── 10. APPLY PATCH & RUN REGRESSION TESTS ───
    console.log('\n[SUBMIT] Applying Patch and Executing Server Regression Tests...');
    const applyBtn = studentPage.locator('button:has-text("APPLY PATCH")');
    await applyBtn.click();
    await sleep(2000);

    const verifyTabText = await studentPage.textContent('body');
    check(
      verifyTabText.includes('SYSTEM RESTORED') || verifyTabText.includes('PASSED') || verifyTabText.includes('REGRESSION'),
      'Verification Suite displays passing regression test results'
    );

    await studentPage.screenshot({ path: path.join(SHOTS_DIR, '06_verification_suite_passed.png'), fullPage: true });
    console.log('  📸 Captured: 06_verification_suite_passed.png');

    // ─── 11. STAGE LEADERBOARD SYNCHRONIZATION ───
    console.log('\n[STAGE SYNC] Checking Real-time Stage Synchronization...');
    await stagePage.bringToFront();
    await sleep(1500);

    const stageFinalText = await stagePage.textContent('body');
    check(
      stageFinalText.includes('PATCHES TESTED') && !stageFinalText.includes('PATCHES TESTED 0'),
      'Stage updates Patches Tested telemetry counter'
    );
    check(
      stageFinalText.includes('SamDeveloper') || stageFinalText.includes('pts') || stageFinalText.includes('POINTS'),
      'Stage Leaderboard displays student score'
    );

    await stagePage.screenshot({ path: path.join(SHOTS_DIR, '07_stage_restored_leaderboard.png'), fullPage: true });
    console.log('  📸 Captured: 07_stage_restored_leaderboard.png');

    console.log('\n==================================================================');
    console.log(`🎉 PLAYWRIGHT E2E QA SUITE COMPLETED: ${passed} passed, ${failed} failed`);
    console.log('==================================================================\n');

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('\n❌ PLAYWRIGHT TEST SUITE FAILED:', err.message);
    process.exit(1);
  } finally {
    if (browser) await browser.close();
    if (viteProcess) {
      viteProcess.kill('SIGTERM');
      viteProcess.kill('SIGKILL');
    }
    if (serverProcess) {
      serverProcess.kill('SIGTERM');
      serverProcess.kill('SIGKILL');
    }
    await prisma.$disconnect();
  }
}

run();

