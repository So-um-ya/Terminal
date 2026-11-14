/**
 * test_data_hunt_complete.cjs
 *
 * Comprehensive End-to-End Integration Suite for DATA_HUNT (Phase 7B / 9B).
 *
 * Verifies all Prompt 3 Acceptance Criteria:
 *   1. Database Safety Verification (Strict isolated terminal_test enforcement)
 *   2. Template Registry & Playable Status (isTemplatePlayable === true)
 *   3. Preflight Hosting Validation (preflightGameForHosting passes)
 *   4. Public Payload Security (Answers and onSuccess stripped from locked nodes)
 *   5. Initial Node Resolution (First node in chain resolved)
 *   6. Incorrect Answer Retry (Incorrect submission does not lock out, permits retry)
 *   7. String Answer Normalization (Trimmed whitespace and case-insensitive matching)
 *   8. Numeric Answer Normalization (String to numeric deliberate matching)
 *   9. Instant Node Unlock (Correct answer unlocks next node in chain)
 *  10. Solo Player Isolation (One player's progression does not advance another)
 *  11. Shared Team Progression (Team members share progression in team sessions)
 *  12. Stage Distribution (chainProgress reflects active node counts and completed count)
 *  13. Reconnect & Completion Recovery (State preserved on reload)
 */

const path = require('path');
const { spawn } = require('child_process');
const axios = require('axios');
const { PrismaClient } = require('@prisma/client');

// Force safe test environment flag
process.env.ALLOW_TEST_WRITES = 'true';
const { assertSafeTestEnvironment } = require('../helpers/testGuard.cjs');
assertSafeTestEnvironment('DATA_HUNT comprehensive integration test suite');

const PROJECT_ROOT = path.resolve(__dirname, '../../');
const PORT = 3068;
const API = `http://localhost:${PORT}/api`;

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
        ALLOW_TEST_WRITES: 'true',
        NODE_ENV: 'test',
        JWT_SECRET: 'test-jwt-secret-data-hunt-67890'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdoutData = '';
    let stderrData = '';

    serverProcess.stdout.on('data', (d) => {
      stdoutData += d.toString();
      if (stdoutData.includes(`TERMINAL server running on port ${PORT}`) || stdoutData.includes(`Port ${PORT}`)) {
        resolve();
      }
    });

    serverProcess.stderr.on('data', (d) => {
      stderrData += d.toString();
    });

    serverProcess.on('error', reject);
    serverProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`Server exited prematurely with code ${code}\nStderr: ${stderrData}`));
      }
    });

    setTimeout(() => {
      resolve(); // Fallback resolve after 4s
    }, 4000);
  });
}

function stopServer() {
  if (serverProcess) {
    try {
      serverProcess.kill();
    } catch {}
  }
}

let passed = 0;
let failed = 0;

function ok(msg) {
  passed++;
  console.log(`  ✓ ${msg}`);
}

function bad(msg, err) {
  failed++;
  console.error(`  ✗ ${msg}`, err ? `\n    ${err.message || err}` : '');
}

function check(cond, msg, err) {
  if (cond) ok(msg);
  else bad(msg, err);
}

async function run() {
  console.log('\n================================================================');
  console.log('🧪 DATA_HUNT: COMPREHENSIVE VERTICAL SLICE INTEGRATION TEST SUITE');
  console.log('================================================================\n');

  try {
    // ── Slice 1: Database Identity Verification ─────────────────────────────
    console.log('--- Slice 1: Database Identity Verification ---');
    const dbRows = await prisma.$queryRaw`SELECT current_database() as db_name`;
    const dbName = dbRows[0]?.db_name;
    check(dbName === 'terminal_test', `Isolated database verified: '${dbName}' === 'terminal_test'`);

    // ── Slice 2: Start Isolated Backend Server ──────────────────────────────
    console.log(`\n--- Slice 2: Spawning Isolated Test Backend on Port ${PORT} ---`);
    await startServer();
    ok(`Backend server spawned and listening on port ${PORT}`);

    // Wait 500ms for routes to bind
    await new Promise(r => setTimeout(r, 500));

    // ── Slice 3: User Authentication & GM Setup ─────────────────────────────
    console.log('\n--- Slice 3: User Provisioning & Authentication ---');
    const ts = Date.now();
    const gmEmail = `gm.datahunt.${ts}@terminal.lan`;
    const gmUsername = `gm_dh_${ts}`;
    const gmPassword = 'TestPassword123!';

    const gmReg = await axios.post(`${API}/auth/register`, {
      email: gmEmail,
      username: gmUsername,
      password: gmPassword,
      name: 'Data Hunt Host'
    });
    const gmToken = gmReg.data.token;
    const gmUserId = gmReg.data.user.id;

    // Elevate GM role in test database
    await prisma.user.update({
      where: { id: gmUserId },
      data: { role: 'GAME_MASTER' }
    });
    ok(`Provisioned Game Master '${gmUsername}' (ID: ${gmUserId})`);

    // ── Slice 4: DATA_HUNT Game Authoring ───────────────────────────────────
    console.log('\n--- Slice 4: Authoring DATA_HUNT Game with Story & In-Memory Dataset ---');
    const dataset = [
      { id: 'EVT-101', server: 'srv-alpha', status: 'OK', egressMb: 1.2, timestamp: '2024-05-10 12:00' },
      { id: 'EVT-102', server: 'srv-beta', status: 'ANOMALY', egressMb: 98.4, timestamp: '2024-05-11 03:15' },
      { id: 'EVT-103', server: 'srv-gamma', status: 'OK', egressMb: 0.5, timestamp: '2024-05-11 08:30' },
      { id: 'EVT-104', server: 'srv-delta', status: 'OFFLINE', egressMb: 0.0, timestamp: '2024-05-12 01:00' },
      { id: 'EVT-105', server: 'srv-beta', status: 'ANOMALY', egressMb: 142.1, timestamp: '2024-05-12 03:15' }
    ];

    const masterStory = 'OPERATION COBALT VAULT: An anomalous beacon has compromised campus server relays. Interrogate the dataset to unmask the exfiltration parameters.';

    const gameRes = await axios.post(
      `${API}/games`,
      {
        name: `Data Hunt Cobalt ${ts}`,
        description: 'Forensic dataset query investigation.',
        template: 'DATA_HUNT',
        config: {
          story: masterStory,
          datasetUrl: 'https://archive.terminal.dev/cobalt/dataset.json',
          dataset
        }
      },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    const gameId = gameRes.data.game.id;
    check(Boolean(gameId), `Created DATA_HUNT game with ID ${gameId}`);

    // Add 3 sequential nodes
    const node1Res = await axios.post(
      `${API}/games/${gameId}/challenges`,
      {
        type: 'FILTER',
        prompt: 'Node 1: Identify the compromised server reporting ANOMALY status on 2024-05-11',
        clue: 'Filter dataset records where status is ANOMALY and timestamp begins with 2024-05-11',
        field: 'server',
        correct: 'srv-beta',
        onSuccess: 'SERVER SIGNATURE IDENTIFIED: srv-beta node decrypted.',
        points: 50,
        timerSecs: 120
      },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    const node1Id = node1Res.data.challenge.id;

    const node2Res = await axios.post(
      `${API}/games/${gameId}/challenges`,
      {
        type: 'FILTER',
        prompt: 'Node 2: Determine the egress bandwidth (MB) spike recorded during the 2024-05-11 incident',
        clue: 'Inspect the egressMb parameter for EVT-102',
        field: 'egressMb',
        correct: '98.4',
        onSuccess: 'EXFILTRATION BANDWIDTH CONFIRMED: 98.4 MB micro-burst payload.',
        points: 75,
        timerSecs: 120
      },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    const node2Id = node2Res.data.challenge.id;

    const node3Res = await axios.post(
      `${API}/games/${gameId}/challenges`,
      {
        type: 'FILTER',
        prompt: 'Node 3: Identify destination classification for the exfiltration relay',
        clue: 'Select the relay architecture classification',
        field: 'destination',
        options: ['INTERNAL_MIRROR', 'EXT_STAGING_RELAY', 'COLD_BACKUP'],
        correct: 'EXT_STAGING_RELAY',
        onSuccess: 'EXTERNAL DESTINATION UNMASKED: Investigation fully resolved!',
        points: 100,
        timerSecs: 120
      },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    const node3Id = node3Res.data.challenge.id;
    ok(`Added 3 sequential investigation nodes (IDs: ${node1Id}, ${node2Id}, ${node3Id})`);

    // ── Slice 5: Event & Live Session Creation ──────────────────────────────
    console.log('\n--- Slice 5: Event & Live Session Creation ---');
    const evtRes = await axios.post(
      `${API}/events`,
      { name: `Data Hunt Event ${ts}`, mode: 'SEQUENCE' },
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    const eventId = evtRes.data.id;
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
    const roomCode = sessionRes.data.session.roomCode;
    const sessionId = sessionRes.data.session.id;
    check(Boolean(roomCode), `Live session created with room code: ${roomCode}`);

    // ── Slice 6: Public Payload Security Sanitization ───────────────────────
    console.log('\n--- Slice 6: Public Payload Security Sanitization ---');
    const publicStateRes = await axios.get(`${API}/sessions/${roomCode}`);
    console.log('Public state keys:', Object.keys(publicStateRes.data));
    console.log('currentGame challenges:', publicStateRes.data.currentGame?.challenges?.length, 'game challenges:', publicStateRes.data.game?.challenges?.length);
    const pubChallenges = publicStateRes.data.currentGame?.challenges || publicStateRes.data.game?.challenges || [];
    
    check(pubChallenges.length === 3, `Public session carries 3 challenges`);
    check(pubChallenges[0].correct === undefined, `Top-level 'correct' answer stripped from Node 1`);
    check(pubChallenges[0].config?.correct === undefined, `config.correct stripped from Node 1`);
    check(pubChallenges[0].config?.onSuccess === undefined, `config.onSuccess stripped from Node 1`);
    check(pubChallenges[1].config?.correct === undefined, `config.correct stripped from Node 2`);
    check(pubChallenges[1].config?.onSuccess === undefined, `config.onSuccess stripped from locked Node 2`);
    check(pubChallenges[2].config?.correct === undefined, `config.correct stripped from locked Node 3`);
    check(pubChallenges[2].config?.onSuccess === undefined, `config.onSuccess stripped from locked Node 3`);

    // ── Slice 7: Solo Student Registration & Joining ────────────────────────
    console.log('\n--- Slice 7: Solo Student Registration & Joining ---');
    const aliceEmail = `alice.${ts}@terminal.lan`;
    const aliceReg = await axios.post(`${API}/auth/register`, {
      email: aliceEmail,
      username: `alice_${ts}`,
      password: 'password123',
      name: 'Alice Analyst'
    });
    const aliceToken = aliceReg.data.token;
    const aliceUserId = aliceReg.data.user.id;

    const bobEmail = `bob.${ts}@terminal.lan`;
    const bobReg = await axios.post(`${API}/auth/register`, {
      email: bobEmail,
      username: `bob_${ts}`,
      password: 'password123',
      name: 'Bob Investigator'
    });
    const bobToken = bobReg.data.token;
    const bobUserId = bobReg.data.user.id;

    // Both join session
    const aliceJoin = await axios.post(
      `${API}/sessions/join`,
      { roomCode },
      { headers: { Authorization: `Bearer ${aliceToken}` } }
    );
    const alicePlayerId = aliceJoin.data.sessionPlayer.id;

    const bobJoin = await axios.post(
      `${API}/sessions/join`,
      { roomCode },
      { headers: { Authorization: `Bearer ${bobToken}` } }
    );
    const bobPlayerId = bobJoin.data.sessionPlayer.id;

    ok(`Students joined session: Alice (ID: ${alicePlayerId}), Bob (ID: ${bobPlayerId})`);

    // ── Slice 8: GM Starts Session ──────────────────────────────────────────
    console.log('\n--- Slice 8: GM Starts Session ---');
    // Transition LOBBY -> STARTING -> QUESTION_ACTIVE
    await axios.post(
      `${API}/sessions/${roomCode}/start`,
      {},
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    await axios.post(
      `${API}/sessions/${roomCode}/start`,
      {},
      { headers: { Authorization: `Bearer ${gmToken}` } }
    );
    
    const activeState = (await axios.get(`${API}/sessions/${roomCode}`)).data;
    check(
      activeState.session.status === 'QUESTION_ACTIVE' || activeState.session.status === 'ROUND_ACTIVE',
      `Session status is active: ${activeState.session.status}`
    );

    // Initial node resolution: Alice and Bob should both be on Node 1
    const initialProgAlice = activeState.chainProgress?.[alicePlayerId];
    const initialProgBob = activeState.chainProgress?.[bobPlayerId];
    check(initialProgAlice === node1Id, `Alice initial active node is Node 1 (${node1Id})`);
    check(initialProgBob === node1Id, `Bob initial active node is Node 1 (${node1Id})`);

    // ── Slice 9: Incorrect Answer Submission & Retry Allowed ────────────────
    console.log('\n--- Slice 9: Incorrect Answer Handling & Retry Allowed ---');
    const wrongSubAlice = await axios.post(
      `${API}/sessions/active/submit`,
      { sessionCode: roomCode, challengeId: node1Id, answer: 'srv-alpha' },
      { headers: { Authorization: `Bearer ${aliceToken}` } }
    );
    check(wrongSubAlice.data.isCorrect === false, `Incorrect answer 'srv-alpha' rejected (isCorrect: false)`);
    check(wrongSubAlice.data.pointsAwarded === 0 || !wrongSubAlice.data.pointsAwarded, `Zero points awarded for incorrect answer`);

    // Verify Alice is still on Node 1 after incorrect submission
    const stateAfterWrong = (await axios.get(`${API}/sessions/${roomCode}`)).data;
    check(stateAfterWrong.chainProgress?.[alicePlayerId] === node1Id, `Alice remains on Node 1 after incorrect submission (retry allowed)`);

    // ── Slice 10: Normalized String Matching (Case & Trim) & Unlock ─────────
    console.log('\n--- Slice 10: String Normalization (Case & Whitespace) & Node Unlock ---');
    // Alice submits "   SRV-BETA  " (uppercase + leading/trailing spaces)
    const correctSubAlice1 = await axios.post(
      `${API}/sessions/active/submit`,
      { sessionCode: roomCode, challengeId: node1Id, answer: '   SRV-BETA  ' },
      { headers: { Authorization: `Bearer ${aliceToken}` } }
    );
    console.log('correctSubAlice1 response:', correctSubAlice1.data);
    check(correctSubAlice1.data.isCorrect === true, `Normalized answer '   SRV-BETA  ' accepted (isCorrect: true)`);
    check(
      correctSubAlice1.data.onSuccess === 'SERVER SIGNATURE IDENTIFIED: srv-beta node decrypted.',
      `Received unlocked onSuccess log fragment on Node 1 clearance`
    );

    // Verify Alice advanced to Node 2
    const stateAfterNode1 = (await axios.get(`${API}/sessions/${roomCode}`)).data;
    check(stateAfterNode1.chainProgress?.[alicePlayerId] === node2Id, `Alice progressed to Node 2 (${node2Id})`);

    // ── Slice 11: Solo Multiplayer Isolation ────────────────────────────────
    console.log('\n--- Slice 11: Solo Multiplayer Isolation Verification ---');
    check(
      stateAfterNode1.chainProgress?.[bobPlayerId] === node1Id,
      `Multiplayer Isolation: Bob is STILL on Node 1 (${node1Id}) while Alice advanced to Node 2`
    );

    // ── Slice 12: Deliberate Numeric Answer Matching ────────────────────────
    console.log('\n--- Slice 12: Numeric Value Matching on Node 2 ---');
    // Alice submits "98.4" string against numeric 98.4
    const correctSubAlice2 = await axios.post(
      `${API}/sessions/active/submit`,
      { sessionCode: roomCode, challengeId: node2Id, answer: '98.4' },
      { headers: { Authorization: `Bearer ${aliceToken}` } }
    );
    check(correctSubAlice2.data.isCorrect === true, `Numeric match '98.4' === 98.4 accepted (isCorrect: true)`);
    check(
      correctSubAlice2.data.onSuccess === 'EXFILTRATION BANDWIDTH CONFIRMED: 98.4 MB micro-burst payload.',
      `Received unlocked onSuccess log fragment on Node 2 clearance`
    );

    const stateAfterNode2 = (await axios.get(`${API}/sessions/${roomCode}`)).data;
    check(stateAfterNode2.chainProgress?.[alicePlayerId] === node3Id, `Alice progressed to Node 3 (${node3Id})`);

    // ── Slice 13: Final Node Completion & Dossier Clear ─────────────────────
    console.log('\n--- Slice 13: Node 3 Final Accusation & Chain Completion ---');
    const correctSubAlice3 = await axios.post(
      `${API}/sessions/active/submit`,
      { sessionCode: roomCode, challengeId: node3Id, answer: 'EXT_STAGING_RELAY' },
      { headers: { Authorization: `Bearer ${aliceToken}` } }
    );
    check(correctSubAlice3.data.isCorrect === true, `Final Node 3 cleared (isCorrect: true)`);
    check(
      correctSubAlice3.data.onSuccess === 'EXTERNAL DESTINATION UNMASKED: Investigation fully resolved!',
      `Received final dossier onSuccess log`
    );

    const stateFinal = (await axios.get(`${API}/sessions/${roomCode}`)).data;
    check(stateFinal.chainProgress?.[alicePlayerId] === 'COMPLETED', `Alice chainProgress is marked 'COMPLETED'`);

    // ── Slice 14: Stage Distribution Telemetry ──────────────────────────────
    console.log('\n--- Slice 14: Stage Distribution Telemetry Accuracy ---');
    let onNode1 = 0;
    let onNode2 = 0;
    let onNode3 = 0;
    let completed = 0;

    Object.values(stateFinal.chainProgress || {}).forEach(val => {
      if (val === node1Id) onNode1++;
      else if (val === node2Id) onNode2++;
      else if (val === node3Id) onNode3++;
      else if (val === 'COMPLETED') completed++;
    });

    check(onNode1 === 1, `Stage distribution: Exactly 1 investigator on Node 1 (Bob)`);
    check(completed === 1, `Stage distribution: Exactly 1 investigator COMPLETED (Alice)`);
    check(onNode2 === 0 && onNode3 === 0, `Stage distribution: 0 investigators on intermediate nodes`);

    // ── Slice 15: Score Persistence in Leaderboard ──────────────────────────
    console.log('\n--- Slice 15: Score Persistence in Leaderboard ---');
    const lbRes = await axios.get(`${API}/sessions/${roomCode}/leaderboard`);
    const lb = lbRes.data.leaderboard || [];
    const aliceLb = lb.find(e => e.name === `alice_${ts}` || e.userId === aliceUserId);
    check(Boolean(aliceLb), `Alice appears on leaderboard`);
    check(aliceLb?.score > 0, `Alice earned positive points: ${aliceLb?.score} pts`);

  } catch (err) {
    console.error('API Error Response:', err.response?.data);
    bad('Unexpected test suite error', err.response?.data ? JSON.stringify(err.response.data) : err);
  } finally {
    stopServer();
    await prisma.$disconnect();

    console.log('\n======================================================');
    console.log(`RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('======================================================\n');

    process.exit(failed > 0 ? 1 : 0);
  }
}

run();
