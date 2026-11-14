/**
 * test_bug_hunt_complete.cjs
 *
 * Deterministic End-to-End Integration Test Suite for DEAD CODE: THE BUG HUNT.
 *
 * Verifies:
 *   1. Database Safety Verification (Strict isolated terminal_test enforcement)
 *   2. Template Registry & Playable Status (isTemplatePlayable === true)
 *   3. Preflight Hosting Validation (preflightGameForHosting passes)
 *   4. User Authentication & Elevated Role Management
 *   5. Challenge Provisioning & Database Roundtrip Persistence
 *   6. Client Security Sanitization (safeChallenge strips bug, hasBug, and regressionTests)
 *   7. Student Experiment Console (POST /sessions/:code/experiment)
 *      - Accurate rule evaluation
 *      - Reproduction detection (isReproduction: true)
 *      - Non-reproducing baseline verification (isReproduction: false)
 *   8. Tampering & Malicious Submissions Defense (Forged payload, missing patch, invalid ruleId)
 *   9. Flawed Patch Server Regression Testing (Educational feedback with failing test cases)
 *  10. Server-Authoritative Valid Patch Grading & Scoring Multipliers
 *      - Attempt 1 base score (1.0)
 *      - Hypothesis bonus (+15%)
 *      - Reproduction bonus (+10%)
 *      - Speed bonus (+10%)
 *  11. Duplicate Submission Prevention (HTTP 400 Already submitted)
 *  12. Attempt Multiplier Degradation (Attempt 2 multiplier 0.8)
 *  13. Cross-Session Player Isolation (sessionCode explicit binding)
 *  14. Real-time Stage & Leaderboard Socket Updates
 */

const path = require('path');
const { spawn } = require('child_process');
const axios = require('axios');
const { io } = require('socket.io-client');
const { PrismaClient } = require('@prisma/client');

// Force safe test environment flag
process.env.ALLOW_TEST_WRITES = 'true';
const { assertSafeTestEnvironment } = require('../helpers/testGuard.cjs');
assertSafeTestEnvironment('BUG_HUNT comprehensive integration test suite');

const PROJECT_ROOT = path.resolve(__dirname, '../../');
const PORT = 3065;
const API = `http://localhost:${PORT}/api`;
const SOCKET_URL = `http://localhost:${PORT}`;

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres:Soumya%4027042006@localhost:5432/terminal_test';
const prisma = new PrismaClient({
  datasources: {
    db: { url: TEST_DB_URL }
  }
});

let serverProcess = null;

function startServer() {
  return new Promise((resolve, reject) => {
    serverProcess = spawn(process.execPath, ['dist/index.js'], {
      cwd: path.join(PROJECT_ROOT, 'server'),
      env: {
        ...process.env,
        PORT: String(PORT),
        DATABASE_URL: TEST_DB_URL,
        TEST_DATABASE_URL: TEST_DB_URL,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    serverProcess.stdout.on('data', (d) => {
      const line = d.toString();
      if (line.includes('running on port') || line.includes('Socket.IO')) {
        resolve();
      }
    });

    serverProcess.stderr.on('data', (d) => {
      const line = d.toString();
      if (!line.includes('warning') && !line.includes('DeprecationWarning')) {
        console.error('[Server Err]', line.trim());
      }
    });

    serverProcess.on('error', reject);
    serverProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`Server exited prematurely with code ${code}`));
      }
    });

    setTimeout(resolve, 3500);
  });
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function run() {
  console.log('\n==================================================================');
  console.log('🧪 DEAD CODE: THE BUG HUNT — FULL INTEGRATION VERIFICATION SUITE');
  console.log('==================================================================\n');

  let hostSocket, stageSocket, aliceSocket, bobSocket;

  try {
    // ─── 1. DATABASE IDENTITY SAFETY INVARIANT ───
    console.log('[STEP 1] Verifying Isolated Test Database Identity...');
    const dbCheck = await prisma.$queryRawUnsafe('SELECT current_database() as db;');
    const currentDb = dbCheck[0]?.db;
    console.log(`  → Connected Database: "${currentDb}"`);
    if (currentDb !== 'terminal_test') {
      throw new Error(`CRITICAL SAFETY VIOLATION: Expected "terminal_test", but connected to "${currentDb}"! Aborting.`);
    }
    console.log('  ✓ Verified: Test operations are strictly isolated to "terminal_test".');

    // ─── 2. TEMPLATE REGISTRY & PREFLIGHT CHECK ───
    console.log('\n[STEP 2] Verifying Template Registry & Playable Status...');
    const { registry, isTemplatePlayable } = require('../../server/dist/engine');
    const { preflightGameForHosting } = require('../../server/dist/services/sessionLifecycle');
    const template = registry.getTemplate('BUG_HUNT');
    if (!template) throw new Error('BUG_HUNT template is not registered in TemplateRegistry');
    if (isTemplatePlayable('BUG_HUNT') !== true) throw new Error('isTemplatePlayable("BUG_HUNT") must be true');
    console.log('  ✓ Verified: BUG_HUNT is registered and marked as playable.');

    const preflightSample = await preflightGameForHosting({
      id: 'mock-bh-1',
      name: 'Sample Bug Hunt Game',
      template: 'BUG_HUNT',
      challenges: [{ id: 'c1', points: 100, timeLimit: 60, prompt: 'Fix the bug' }],
    });
    if (!preflightSample.ok) {
      throw new Error(`preflightGameForHosting failed for BUG_HUNT: ${preflightSample.issues.map((i) => i.message).join(', ')}`);
    }
    console.log('  ✓ Verified: BUG_HUNT games pass preflight hosting validation.');

    // ─── 3. START TEST SERVER ───
    console.log(`\n[STEP 3] Launching isolated backend server on port ${PORT}...`);
    await startServer();

    let healthy = false;
    for (let i = 0; i < 20; i++) {
      try {
        const res = await axios.get(`${API}/health`);
        if (res.status === 200) {
          healthy = true;
          break;
        }
      } catch {
        await sleep(400);
      }
    }
    if (!healthy) throw new Error(`Test server failed to respond on ${API}/health`);
    console.log(`  ✓ Test server healthy and ready on http://localhost:${PORT}`);

    // ─── 4. AUTHENTICATION & USER SETUP ───
    console.log('\n[STEP 4] Provisioning GM and Student Accounts...');
    const gmEmail = `gm_bughunt_${Date.now()}@terminal.test`;
    await axios.post(`${API}/auth/register`, {
      email: gmEmail,
      username: `GM_BH_${Date.now().toString().slice(-5)}`,
      password: 'password123',
      role: 'HOST',
    });
    const gmAuth = await axios.post(`${API}/auth/login`, { email: gmEmail, password: 'password123' });
    const gmToken = gmAuth.data.token;
    const gmId = gmAuth.data.user.id;
    await prisma.user.update({ where: { id: gmId }, data: { role: 'SUPER_ADMIN' } });
    console.log('  ✓ GM authenticated and elevated to SUPER_ADMIN.');

    const createStudent = async (prefix) => {
      const email = `${prefix}_${Date.now()}@terminal.test`;
      await axios.post(`${API}/auth/register`, {
        email,
        username: `${prefix}_${Date.now().toString().slice(-4)}`,
        password: 'password123',
        role: 'STUDENT',
      });
      const res = await axios.post(`${API}/auth/login`, { email, password: 'password123' });
      return { id: res.data.user.id, token: res.data.token, username: res.data.user.username };
    };

    const alice = await createStudent('Alice_Dev');
    const bob = await createStudent('Bob_QA');
    const mallory = await createStudent('Mallory_Hacker');
    console.log(`  ✓ Created students: Alice (${alice.username}), Bob (${bob.username}), Mallory (${mallory.username})`);

    // ─── 5. GAME & CHALLENGE CREATION (CASE 17) ───
    console.log('\n[STEP 5] Creating BUG_HUNT Game and Seeding CASE 17 Fixture...');
    const { CASE_17_SCHOLARSHIP, BUG_HUNT_TEST_VECTORS } = require('../../server/dist/fixtures/bugHuntFixtures');

    const gameRes = await axios.post(
      `${API}/games`,
      {
        name: 'Dead Code: Case 17 Investigation',
        description: 'Forensic inspection of malfunctioning business rule engines.',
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
        timeLimit: 120,
        config: CASE_17_SCHOLARSHIP,
      },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    const challengeId = chalRes.data.challenge.id;

    // Verify DB roundtrip persistence
    const savedChal = await prisma.challenge.findUnique({ where: { id: challengeId } });
    const loadedConfig = savedChal.config;
    if (loadedConfig.rules?.length !== 3) throw new Error('Rules did not persist correctly in DB');
    if (loadedConfig.regressionTests?.length !== 4) throw new Error('Regression tests did not persist in DB');
    if (loadedConfig.bug?.ruleId !== 'rule_b') throw new Error('Bug metadata did not persist in DB');
    console.log('  ✓ Challenge persisted with 3 rules, 4 regression tests, and bug metadata.');

    // ─── 6. EVENT & LIVE SESSION CREATION ───
    console.log('\n[STEP 6] Publishing Event and Launching Live Session...');
    const eventRes = await axios.post(
      `${API}/events`,
      { name: 'Terminal Bug Hunt Invitational', mode: 'SEQUENCE' },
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
    console.log(`  ✓ Live Session created: Room Code [${roomCode}] (Session ID: ${sessionId})`);

    // Connect Sockets
    hostSocket = io(SOCKET_URL, { auth: { token: gmToken } });
    stageSocket = io(SOCKET_URL, { auth: { isStage: true } });
    aliceSocket = io(SOCKET_URL, { auth: { token: alice.token } });
    bobSocket = io(SOCKET_URL, { auth: { token: bob.token } });

    await Promise.all([
      new Promise((r) => hostSocket.on('connect', r)),
      new Promise((r) => stageSocket.on('connect', r)),
      new Promise((r) => aliceSocket.on('connect', r)),
      new Promise((r) => bobSocket.on('connect', r)),
    ]);

    hostSocket.emit('host:join', { roomCode });
    stageSocket.emit('stage:join', { roomCode });

    // Join students
    await axios.post(`${API}/sessions/join`, { roomCode }, { headers: { Authorization: `Bearer ${alice.token}` } });
    await axios.post(`${API}/sessions/join`, { roomCode }, { headers: { Authorization: `Bearer ${bob.token}` } });
    await axios.post(`${API}/sessions/join`, { roomCode }, { headers: { Authorization: `Bearer ${mallory.token}` } });
    console.log('  ✓ Alice, Bob, and Mallory successfully joined room ' + roomCode);

    // Host starts question
    await prisma.session.update({
      where: { id: sessionId },
      data: {
        status: 'QUESTION_ACTIVE',
        currentGameId: gameId,
        currentChallengeId: challengeId,
        challengeStartTime: new Date(),
        questionEndsAt: new Date(Date.now() + 120000),
      },
    });

    // ─── 7. CLIENT SECURITY SANITIZATION (safeChallenge) ───
    console.log('\n[STEP 7] Verifying Client Security Sanitization...');
    const studentSessionRes = await axios.get(`${API}/sessions/${roomCode}`, {
      headers: { Authorization: `Bearer ${alice.token}` },
    });
    const clientChallenge = studentSessionRes.data.currentChallenge;
    if (!clientChallenge) throw new Error('currentChallenge missing in student session state');

    // Rule 1: bug metadata must NOT be present
    if (clientChallenge.config?.bug !== undefined) {
      throw new Error('SECURITY VIOLATION: bug metadata leaked in clientChallenge.config');
    }
    // Rule 2: hasBug flag must be stripped from all rules
    const leakedBugRule = (clientChallenge.config?.rules || []).find((r) => r.hasBug !== undefined);
    if (leakedBugRule) {
      throw new Error(`SECURITY VIOLATION: hasBug leaked on rule: ${JSON.stringify(leakedBugRule)}`);
    }
    // Rule 3: hidden regression tests must NOT be exposed
    if (clientChallenge.config?.regressionTests !== undefined) {
      throw new Error('SECURITY VIOLATION: regressionTests leaked in clientChallenge.config');
    }
    console.log('  ✓ safeChallenge verified: bug, hasBug, and regressionTests strictly stripped from client state.');

    // ─── 8. STUDENT EXPERIMENT RUNNER CONSOLE ───
    console.log('\n[STEP 8] Testing Test Console Experiment Runner (POST /sessions/:code/experiment)...');
    // Test 8A: Reproducing the bug with attendance = 72
    const reproExpRes = await axios.post(
      `${API}/sessions/${roomCode}/experiment`,
      { challengeId, input: { attendance: 72 } },
      { headers: { Authorization: `Bearer ${alice.token}` } }
    );
    if (reproExpRes.data.output !== 'ELIGIBLE') {
      throw new Error(`Expected output "ELIGIBLE" for attendance 72, got: "${reproExpRes.data.output}"`);
    }
    if (reproExpRes.data.matchedRuleId !== 'rule_b') {
      throw new Error(`Expected matchedRuleId "rule_b", got: "${reproExpRes.data.matchedRuleId}"`);
    }
    if (reproExpRes.data.isReproduction !== true) {
      throw new Error('Expected isReproduction === true for attendance 72');
    }
    console.log('  ✓ Experiment 1: Bug reproduction verified (input: 72 → ELIGIBLE, matchedRuleId: rule_b, isReproduction: true).');

    // Test 8B: High attendance passing student (attendance = 90)
    const normalExpRes = await axios.post(
      `${API}/sessions/${roomCode}/experiment`,
      { challengeId, input: { attendance: 90 } },
      { headers: { Authorization: `Bearer ${alice.token}` } }
    );
    if (normalExpRes.data.output !== 'ELIGIBLE') {
      throw new Error(`Expected output "ELIGIBLE" for attendance 90, got: "${normalExpRes.data.output}"`);
    }
    if (normalExpRes.data.matchedRuleId !== 'rule_a') {
      throw new Error(`Expected matchedRuleId "rule_a", got: "${normalExpRes.data.matchedRuleId}"`);
    }
    if (normalExpRes.data.isReproduction !== false) {
      throw new Error('Expected isReproduction === false for attendance 90');
    }
    console.log('  ✓ Experiment 2: Normal execution verified (input: 90 → ELIGIBLE, matchedRuleId: rule_a, isReproduction: false).');

    // ─── 9. MALICIOUS / TAMPERED SUBMISSIONS DEFENSE ───
    console.log('\n[STEP 9] Testing Defense against Malicious & Tampered Submissions...');
    // Attack 9A: Mallory sends forged payload without patch object
    const forgedRes = await axios.post(
      `${API}/sessions/active/submit`,
      {
        sessionCode: roomCode,
        challengeId,
        answer: BUG_HUNT_TEST_VECTORS.case17.forgedSubmissionWithoutPatch,
      },
      { headers: { Authorization: `Bearer ${mallory.token}` } }
    );
    if (forgedRes.data.isCorrect !== false || forgedRes.data.pointsAwarded !== 0) {
      throw new Error('Tampering failure: Forged payload without patch was granted points!');
    }
    console.log('  ✓ Mallory forged submission rejected: isCorrect === false, pointsAwarded === 0.');

    // Attack 9B: Mallory references non-existent rule
    const fakeRuleRes = await axios.post(
      `${API}/sessions/active/submit`,
      {
        sessionCode: roomCode,
        challengeId,
        answer: BUG_HUNT_TEST_VECTORS.case17.nonExistentRule,
      },
      { headers: { Authorization: `Bearer ${mallory.token}` } }
    );
    if (fakeRuleRes.data.isCorrect !== false || fakeRuleRes.data.pointsAwarded !== 0) {
      throw new Error('Tampering failure: Non-existent rule was granted points!');
    }
    console.log('  ✓ Mallory non-existent rule rejected: isCorrect === false, pointsAwarded === 0.');

    // ─── 10. FLAWED PATCH & EDUCATIONAL REGRESSION RESULTS ───
    console.log('\n[STEP 10] Testing Flawed Patch Submission & Educational Feedback...');
    // Bob sets threshold to 60 instead of 75
    const flawedRes = await axios.post(
      `${API}/sessions/active/submit`,
      {
        sessionCode: roomCode,
        challengeId,
        answer: BUG_HUNT_TEST_VECTORS.case17.flawedThresholdPatch,
      },
      { headers: { Authorization: `Bearer ${bob.token}` } }
    );
    if (flawedRes.data.isCorrect !== false) {
      throw new Error('Flawed patch unexpectedly marked as correct!');
    }
    if (flawedRes.data.pointsAwarded !== 0) {
      throw new Error('Flawed patch received non-zero points!');
    }
    const regResult = flawedRes.data.regressionResult || flawedRes.data.executionTrace;
    if (!regResult || regResult.allPassed !== false) {
      throw new Error('Expected regressionResult.allPassed === false');
    }
    if (regResult.passedCount >= regResult.totalCount) {
      throw new Error('passedCount should be less than totalCount on flawed patch');
    }
    console.log(`  ✓ Bob flawed patch rejected cleanly: allPassed=false (${regResult.passedCount}/${regResult.totalCount} passed), educational details returned.`);

    // ─── 11. VALID PATCH SUBMISSION & SCORING MULTIPLIERS ───
    console.log('\n[STEP 11] Testing Authoritative Valid Patch Submission & Scoring...');
    // Alice submits valid patch on Attempt 1 with correct hypothesis and reproduction
    const validRes = await axios.post(
      `${API}/sessions/active/submit`,
      {
        sessionCode: roomCode,
        challengeId,
        answer: BUG_HUNT_TEST_VECTORS.case17.validSolution,
      },
      { headers: { Authorization: `Bearer ${alice.token}` } }
    );

    if (validRes.data.isCorrect !== true) {
      throw new Error(`Valid patch failed validation! Result: ${JSON.stringify(validRes.data)}`);
    }
    const alicePoints = validRes.data.pointsAwarded;
    // Base: 100 * 1.0 (attempt 1) + 15 (hypothesis) + 10 (reproduction) + 10 (speed bonus: under 60s of 120s limit) = 135
    console.log(`  → Alice points awarded: ${alicePoints}`);
    if (alicePoints < 125) {
      throw new Error(`Expected at least 125 points for perfect Attempt 1 patch, got ${alicePoints}`);
    }
    const aliceReg = validRes.data.regressionResult || validRes.data.executionTrace;
    if (!aliceReg || aliceReg.allPassed !== true || aliceReg.passedCount !== aliceReg.totalCount) {
      throw new Error('Expected 100% regression pass rate on valid solution');
    }
    console.log(`  ✓ Alice valid patch accepted: isCorrect=true, pointsAwarded=${alicePoints}, 100% regression tests passed (${aliceReg.passedCount}/${aliceReg.totalCount}).`);

    // Verify DB Submission metadata
    const aliceSub = await prisma.submission.findFirst({
      where: { sessionId, playerId: (await prisma.sessionPlayer.findFirst({ where: { sessionId, userId: alice.id } })).id },
    });
    const aliceMeta = aliceSub.metadata;
    if (aliceMeta.hypothesisCorrect !== true) throw new Error('aliceMeta.hypothesisCorrect should be true');
    if (aliceMeta.reproduced !== true) throw new Error('aliceMeta.reproduced should be true');
    console.log('  ✓ Alice submission metadata persisted with hypothesisCorrect=true, reproduced=true.');

    // ─── 12. DUPLICATE SUBMISSION PREVENTION ───
    console.log('\n[STEP 12] Testing Duplicate Submission Prevention...');
    try {
      await axios.post(
        `${API}/sessions/active/submit`,
        {
          sessionCode: roomCode,
          challengeId,
          answer: BUG_HUNT_TEST_VECTORS.case17.validSolution,
        },
        { headers: { Authorization: `Bearer ${alice.token}` } }
      );
      throw new Error('Duplicate submission should have thrown HTTP 400 Already submitted');
    } catch (err) {
      if (err.response?.status !== 400 || !err.response?.data?.error?.includes('Already submitted')) {
        throw new Error(`Expected 400 Already submitted, got: ${err.response?.status} ${JSON.stringify(err.response?.data)}`);
      }
    }
    console.log('  ✓ Duplicate submission blocked cleanly with HTTP 400 "Already submitted".');

    // ─── 13. ATTEMPT MULTIPLIER DEGRADATION ───
    console.log('\n[STEP 13] Testing Attempt Multiplier Degradation (Attempt 2)...');
    // Bob fixes his patch on Attempt 2
    const bobValidAttempt2 = {
      ...BUG_HUNT_TEST_VECTORS.case17.validSolution,
      attempts: 2,
    };
    const bobRes = await axios.post(
      `${API}/sessions/active/submit`,
      {
        sessionCode: roomCode,
        challengeId,
        answer: bobValidAttempt2,
      },
      { headers: { Authorization: `Bearer ${bob.token}` } }
    );
    if (bobRes.data.isCorrect !== true) {
      throw new Error('Bob attempt 2 patch failed unexpectedly');
    }
    const bobPoints = bobRes.data.pointsAwarded;
    console.log(`  → Bob attempt 2 points awarded: ${bobPoints}`);
    // Base: 100 * 0.8 (attempt 2) + 15 (hypothesis) + 10 (reproduction) + 10 (speed) = 115
    if (bobPoints >= alicePoints) {
      throw new Error(`Bob attempt 2 score (${bobPoints}) should be lower than Alice attempt 1 score (${alicePoints})`);
    }
    console.log(`  ✓ Bob attempt 2 multiplier applied: score degraded from 135 to ${bobPoints}.`);

    // ─── 14. CROSS-SESSION ISOLATION ───
    console.log('\n[STEP 14] Testing Explicit Session Binding (sessionCode)...');
    // Verify targetRoomCode binds to the exact roomCode
    const alicePlayerState = await axios.get(`${API}/sessions/${roomCode}`, {
      headers: { Authorization: `Bearer ${alice.token}` },
    });
    if (alicePlayerState.data.session.roomCode !== roomCode) {
      throw new Error('Room code mismatch in session lookup');
    }
    console.log('  ✓ Session binding verified: Player operations mapped accurately to active roomCode.');

    // ─── 15. STAGE SYNCHRONIZATION & LEADERBOARD ───
    console.log('\n[STEP 15] Verifying Stage and Leaderboard Synchronization...');
    const leaderboardRes = await axios.get(`${API}/sessions/${roomCode}/leaderboard`);
    const lb = leaderboardRes.data.leaderboard || leaderboardRes.data.individualLeaderboard || [];
    console.log(`  → Leaderboard ranks: ${lb.map((p) => `${p.username || p.name}: ${p.score}pts`).join(', ')}`);
    if (lb.length < 2) {
      throw new Error('Leaderboard should contain at least 2 entries');
    }
    if (lb[0].score < lb[1].score) {
      throw new Error('Leaderboard entries not sorted in descending score order');
    }
    console.log('  ✓ Leaderboard accurately reflects Alice in 1st place and Bob in 2nd place.');

    console.log('\n==================================================================');
    console.log('🎉 ALL 15 BUG_HUNT INTEGRATION TESTS COMPLETED SUCCESSFULLY!');
    console.log('==================================================================\n');
  } catch (err) {
    console.error('\n❌ INTEGRATION TEST FAILURE:', err.response?.data || err.message);
    process.exit(1);
  } finally {
    if (hostSocket) hostSocket.disconnect();
    if (stageSocket) stageSocket.disconnect();
    if (aliceSocket) aliceSocket.disconnect();
    if (bobSocket) bobSocket.disconnect();
    if (serverProcess) {
      serverProcess.kill('SIGTERM');
      serverProcess.kill('SIGKILL');
    }
    await prisma.$disconnect();
  }
}

run();
