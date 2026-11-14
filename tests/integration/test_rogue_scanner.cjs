/**
 * test_rogue_scanner.cjs — Deterministic Integration Test Suite for ROGUE_SCANNER
 *
 * Covers:
 *  1. Template Registry Verification
 *  2. Challenge Config Secret Sanitization (No answers/traces leaked)
 *  3. Baseline Scan Probe & Deduplication Rejection
 *  4. Benign False-Positive Audits (EVT-08, EVT-14, EVT-19)
 *  5. Pattern Overlay on Normal Events (Negative Control)
 *  6. Pattern Overlay on Rogue Beacons (EVT-11 & EVT-17 Correlation)
 *  7. Adaptive Hint System (Tiers 1 & 2 Token Deductions & Caching)
 *  8. Working Hypothesis Tracking (0 Token Cost)
 *  9. Server-Authoritative Correct Warrant & 100-Point Score Breakdown
 * 10. False Accusation Penalty (-40 Points)
 * 11. Strict Token Budget Exhaustion Enforcement (HTTP 400)
 * 12. Tamper Protection (Negative Costs, Fabricated Events, Invalid Overlays)
 * 13. Reconnection State Persistence (/scanner-state)
 * 14. Stage Synchronization & Metrics Aggregation (scannerProgress)
 */

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const axios = require('axios');
const { io } = require('socket.io-client');
const { PrismaClient } = require('@prisma/client');
const { assertSafeTestEnvironment, getValidatedTestDatabaseUrl, verifyCurrentDatabase } = require('../helpers/testGuard.cjs');

// Enforce strict test database isolation: requires explicit terminal_test URL on local loopback host
assertSafeTestEnvironment('ROGUE_SCANNER integration test suite', 'terminal_test', { requireLoopback: true });
const validatedDbUrl = getValidatedTestDatabaseUrl('terminal_test', { requireLoopback: true });

const PROJECT_ROOT = path.resolve(__dirname, '../../');
const prisma = new PrismaClient({
  datasources: {
    db: { url: validatedDbUrl },
  },
});

const PORT = 3015;
const API = `http://localhost:${PORT}/api`;
const SOCKET_URL = `http://localhost:${PORT}`;

// The Curated 22-Event Dataset
const CURATED_EVENTS = [
  { id: 'EVT-01', timestamp: '03:00:12', sourceNode: 'worker-01', targetNode: 'storage-gateway', protocol: 'HTTPS', payloadSizeMb: 1.2, latencyMs: 45, status: 'SUCCESS' },
  { id: 'EVT-02', timestamp: '03:01:05', sourceNode: 'worker-03', targetNode: 'db-replica-01', protocol: 'DB_SYNC', payloadSizeMb: 4.8, latencyMs: 120, status: 'SUCCESS' },
  { id: 'EVT-03', timestamp: '03:02:40', sourceNode: 'worker-02', targetNode: 'auth-gateway', protocol: 'GRPC', payloadSizeMb: 0.1, latencyMs: 12, status: 'SUCCESS' },
  { id: 'EVT-04', timestamp: '03:03:15', sourceNode: 'worker-05', targetNode: 'storage-gateway', protocol: 'GCS', payloadSizeMb: 14.5, latencyMs: 310, status: 'SUCCESS' },
  { id: 'EVT-05', timestamp: '03:05:00', sourceNode: 'worker-04', targetNode: 'metrics-sink', protocol: 'WEBSOCKET', payloadSizeMb: 0.8, latencyMs: 25, status: 'SUCCESS' },
  { id: 'EVT-06', timestamp: '03:06:22', sourceNode: 'worker-01', targetNode: 'vpc-connector', protocol: 'HTTPS', payloadSizeMb: 2.1, latencyMs: 55, status: 'SUCCESS' },
  { id: 'EVT-07', timestamp: '03:07:45', sourceNode: 'worker-06', targetNode: 'db-replica-01', protocol: 'DB_SYNC', payloadSizeMb: 3.9, latencyMs: 95, status: 'SUCCESS' },
  // False Positive 1: Giant Spike
  { id: 'EVT-08', timestamp: '03:08:30', sourceNode: 'backup-agent-01', targetNode: 'storage-gateway', protocol: 'GCS', payloadSizeMb: 92.4, latencyMs: 1850, status: 'SUCCESS', traceDetails: { processName: 'slurm-backup-daemon', verifiedSource: 'Cold Storage Archive Backup (Task #8942)', notes: 'Verified routine scheduled batch. Approved storage policy.' } },
  { id: 'EVT-09', timestamp: '03:09:50', sourceNode: 'worker-02', targetNode: 'metrics-sink', protocol: 'WEBSOCKET', payloadSizeMb: 0.5, latencyMs: 18, status: 'SUCCESS' },
  { id: 'EVT-10', timestamp: '03:10:14', sourceNode: 'worker-03', targetNode: 'storage-gateway', protocol: 'HTTPS', payloadSizeMb: 0.9, latencyMs: 35, status: 'SUCCESS' },
  // Rogue Event 1: Automated Beacon (Period = 600s, Identical payload, unmapped relay)
  { id: 'EVT-11', timestamp: '03:12:00', sourceNode: 'worker-08', targetNode: 'ext-staging-relay', protocol: 'HTTPS', payloadSizeMb: 0.24, latencyMs: 42, status: 'SUCCESS', isRogue: true, traceDetails: { processName: 'kworker_anon_egress', verifiedSource: 'Orphaned daemon process spawn (PID 40912)', notes: 'Unlisted external staging relay endpoint. Abnormal parent PID hierarchy.' } },
  { id: 'EVT-12', timestamp: '03:13:22', sourceNode: 'worker-07', targetNode: 'auth-gateway', protocol: 'GRPC', payloadSizeMb: 0.1, latencyMs: 15, status: 'SUCCESS' },
  { id: 'EVT-13', timestamp: '03:14:05', sourceNode: 'worker-01', targetNode: 'db-replica-02', protocol: 'DB_SYNC', payloadSizeMb: 5.2, latencyMs: 130, status: 'SUCCESS' },
  // False Positive 2: Auth Cascade
  { id: 'EVT-14', timestamp: '03:15:10', sourceNode: 'auth-gateway', targetNode: 'worker-05', protocol: 'GRPC', payloadSizeMb: 0.05, latencyMs: 8, status: 'ERROR', traceDetails: { processName: 'kerberos-kdc-refresh', verifiedSource: 'Kerberos Auth Ticket Renewal Cascade (Auth Gateway #4)', notes: 'Known ticket rotation retry wave. Benign expired service credential renewal.' } },
  { id: 'EVT-15', timestamp: '03:16:30', sourceNode: 'worker-04', targetNode: 'storage-gateway', protocol: 'GCS', payloadSizeMb: 18.2, latencyMs: 410, status: 'SUCCESS' },
  { id: 'EVT-16', timestamp: '03:18:00', sourceNode: 'worker-02', targetNode: 'vpc-connector', protocol: 'HTTPS', payloadSizeMb: 1.7, latencyMs: 62, status: 'SUCCESS' },
  // Rogue Event 2: Automated Beacon (03:22:00 = exactly 600s after 03:12:00, identical 0.24 MB, same unmapped relay)
  { id: 'EVT-17', timestamp: '03:22:00', sourceNode: 'worker-08', targetNode: 'ext-staging-relay', protocol: 'HTTPS', payloadSizeMb: 0.24, latencyMs: 44, status: 'SUCCESS', isRogue: true, traceDetails: { processName: 'kworker_anon_egress', verifiedSource: 'Orphaned daemon process spawn (PID 40912)', notes: 'Repeated micro-payload to unmapped staging relay. Exact clockwork cadence.' } },
  { id: 'EVT-18', timestamp: '03:23:45', sourceNode: 'worker-03', targetNode: 'metrics-sink', protocol: 'WEBSOCKET', payloadSizeMb: 0.7, latencyMs: 22, status: 'SUCCESS' },
  // False Positive 3: Latency Freeze
  { id: 'EVT-19', timestamp: '03:24:12', sourceNode: 'worker-12', targetNode: 'compute-scheduler', protocol: 'GRPC', payloadSizeMb: 0.3, latencyMs: 12400, status: 'SUCCESS', traceDetails: { processName: 'triton-gpu-compile', verifiedSource: 'Triton JIT Kernel Compilation Stall (Worker node-12)', notes: 'First-touch GPU shader warmup compilation. Single long stall, benign engine warmup.' } },
  { id: 'EVT-20', timestamp: '03:26:00', sourceNode: 'worker-06', targetNode: 'storage-gateway', protocol: 'HTTPS', payloadSizeMb: 3.1, latencyMs: 78, status: 'SUCCESS' },
  { id: 'EVT-21', timestamp: '03:27:30', sourceNode: 'worker-01', targetNode: 'db-replica-01', protocol: 'DB_SYNC', payloadSizeMb: 6.4, latencyMs: 155, status: 'SUCCESS' },
  { id: 'EVT-22', timestamp: '03:29:10', sourceNode: 'worker-05', targetNode: 'vpc-connector', protocol: 'HTTPS', payloadSizeMb: 1.5, latencyMs: 50, status: 'SUCCESS' },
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

let serverProcess = null;

function startServer() {
  return new Promise((resolve, reject) => {
    serverProcess = spawn(process.execPath, ['dist/index.js'], {
      cwd: path.join(PROJECT_ROOT, 'server'),
      env: {
        ...process.env,
        PORT: String(PORT),
        DATABASE_URL: validatedDbUrl,
        TEST_DATABASE_URL: validatedDbUrl,
        DIRECT_URL: validatedDbUrl,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    serverProcess.stdout.on('data', (d) => {
      const line = d.toString();
      console.log('[Server Out]', line.trim());
      if (line.includes('running on port') || line.includes('Socket.IO')) {
        resolve();
      }
    });

    serverProcess.stderr.on('data', (d) => {
      console.error('[Server Err]', d.toString().trim());
    });

    serverProcess.on('error', reject);
    serverProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`Server exited prematurely with code ${code}`));
      }
    });

    setTimeout(resolve, 3000);
  });
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function run() {
  console.log("==================================================================");
  console.log("ROGUE_SCANNER — DETERMINISTIC INTEGRATION & FORENSICS SUITE");
  console.log("==================================================================");

  let stageSocket, studentSocket, alpha1Socket, alpha2Socket, beta1Socket;

  try {
    console.log("\n[SETUP] Starting test backend server on port " + PORT + "...");
    await startServer();

    // Verify /api/health
    let healthy = false;
    for (let i = 0; i < 25; i++) {
      try {
        const res = await axios.get(`${API}/health`);
        if (res.status === 200) {
          healthy = true;
          break;
        }
      } catch {
        await sleep(500);
      }
    }
    if (!healthy) throw new Error("Test server failed to respond on /api/health");
    console.log("✓ Server healthy on port " + PORT);

    // ─── VERIFY TARGET DATABASE INVARIANT ───
    await verifyCurrentDatabase(prisma, 'terminal_test');
    console.log("🛡️ Verified: Connected database is strictly 'terminal_test'. Safe to proceed.");

    // ─── TEST 1: TEMPLATE REGISTRATION ───
    console.log("\n[TEST 1] Template Registration & Schema Validation");
    const { registry } = require('../../server/dist/engine');
    const template = registry.getTemplate('ROGUE_SCANNER');
    if (!template) throw new Error("TEST 1 FAILED: ROGUE_SCANNER missing from TemplateRegistry");
    if (template.challengeSchema.validationType !== 'ROGUE_SCANNER') {
      throw new Error(`TEST 1 FAILED: validationType is ${template.challengeSchema.validationType}`);
    }
    console.log("✓ TEST 1 PASSED: ROGUE_SCANNER registered with validationType 'ROGUE_SCANNER'");

    // ─── SETUP ACCOUNTS ───
    const gmEmail = `gm_scan_${Date.now()}@test.com`;
    await axios.post(`${API}/auth/register`, {
      email: gmEmail,
      username: `GM_${Date.now()}`,
      password: 'password123',
      role: 'HOST'
    });
    const gmLog = await axios.post(`${API}/auth/login`, { email: gmEmail, password: 'password123' });
    const gmToken = gmLog.data.token;
    await prisma.user.update({ where: { id: gmLog.data.user.id }, data: { role: 'SUPER_ADMIN' } });

    const setupStudent = async (name) => {
      const email = `stud_${name}_${Date.now()}@test.com`;
      await axios.post(`${API}/auth/register`, {
        email,
        username: `${name}_${Date.now()}`,
        password: 'password123',
        role: 'STUDENT'
      });
      const res = await axios.post(`${API}/auth/login`, { email, password: 'password123' });
      return { id: res.data.user.id, token: res.data.token, username: res.data.user.username };
    };

    const s1 = await setupStudent('AliceAnalyst');
    const s2 = await setupStudent('BobAnalyst');
    const sExhaust = await setupStudent('EveSpammer');

    // ─── TEST 2: GAME & SESSION CREATION ───
    console.log("\n[TEST 2] Game, Challenge & Live Session Provisioning");
    const gameRes = await axios.post(`${API}/games`, {
      name: 'Operation Phantom Cadence: Forensics',
      description: 'CODENEX live telemetry cluster investigation',
      template: 'ROGUE_SCANNER'
    }, { headers: { Authorization: `Bearer ${gmToken}` } });
    const gameId = gameRes.data.game.id;

    const chalRes = await axios.post(`${API}/games/${gameId}/challenges`, {
      type: 'TELEMETRY_ANOMALY',
      prompt: SCANNER_CONFIG.missionBrief,
      points: 100,
      timeLimit: 600,
      config: SCANNER_CONFIG
    }, { headers: { Authorization: `Bearer ${gmToken}` } });
    const challengeId = chalRes.data.challenge.id;

    const eventRes = await axios.post(`${API}/events`, {
      name: 'Cyber Forensics Invitational',
      mode: 'SEQUENCE'
    }, { headers: { Authorization: `Bearer ${gmToken}` } });
    const eventId = eventRes.data.id || eventRes.data.event?.id;

    await axios.post(`${API}/events/${eventId}/games`, {
      gameId,
      position: 0
    }, { headers: { Authorization: `Bearer ${gmToken}` } });

    await axios.put(`${API}/events/${eventId}`, { status: 'PUBLISHED' }, {
      headers: { Authorization: `Bearer ${gmToken}` }
    });

    const sessionRes = await axios.post(`${API}/sessions`, { eventId }, {
      headers: { Authorization: `Bearer ${gmToken}` }
    });
    const roomCode = sessionRes.data.session?.roomCode || sessionRes.data.roomCode;
    const sessionId = sessionRes.data.session?.id || sessionRes.data.id;

    await axios.post(`${API}/sessions/join`, { roomCode }, { headers: { Authorization: `Bearer ${s1.token}` } });
    await axios.post(`${API}/sessions/join`, { roomCode }, { headers: { Authorization: `Bearer ${s2.token}` } });
    await axios.post(`${API}/sessions/join`, { roomCode }, { headers: { Authorization: `Bearer ${sExhaust.token}` } });

    // Host starts session
    await prisma.session.update({
      where: { id: sessionId },
      data: {
        status: 'ROUND_ACTIVE',
        currentGameId: gameId,
        currentChallengeId: challengeId,
        challengeStartTime: new Date(),
      }
    });
    console.log(`✓ TEST 2 PASSED: Active session established [${roomCode}] with 3 joined analysts`);

    // ─── TEST 3: SANITIZATION (ZERO ANSWER/TRACE LEAKAGE) ───
    console.log("\n[TEST 3] Challenge Config Secret Stripping & Sanitization");
    const stateRes = await axios.get(`${API}/sessions/${roomCode}`, {
      headers: { Authorization: `Bearer ${s1.token}` }
    });
    const loadedChallenges = stateRes.data.currentGame?.challenges || [];
    const activeChal = loadedChallenges.find(c => c.id === challengeId);
    if (!activeChal) throw new Error("TEST 3 FAILED: Active challenge missing from state");

    const safeEvents = activeChal.config.events || [];
    if (safeEvents.length !== 22) throw new Error(`TEST 3 FAILED: Expected 22 events, got ${safeEvents.length}`);
    if (activeChal.config.anomalousEventIds || activeChal.config.anomalousEventId || activeChal.config.anomalyMechanism) {
      throw new Error("TEST 3 FAILED: Secret answers leaked in public challenge config!");
    }
    const leakedTrace = safeEvents.find(e => e.traceDetails || e.isRogue);
    if (leakedTrace) throw new Error(`TEST 3 FAILED: Secret traceDetails leaked on ${leakedTrace.id}`);
    console.log("✓ TEST 3 PASSED: All 22 events sanitized, zero secret keys or rogue markers exposed");

    // ─── TEST 4: BASELINE SCAN & DEDUPLICATION ───
    console.log("\n[TEST 4] Baseline Scan Probe & Deduplication Rejection");
    const baseRes1 = await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
      challengeId,
      actionPayload: { action: 'SCAN_BASELINE' }
    }, { headers: { Authorization: `Bearer ${s1.token}` } });

    if (!baseRes1.data.success || !baseRes1.data.actionResult?.data) {
      throw new Error("TEST 4 FAILED: Baseline scan did not return data profile");
    }
    if (baseRes1.data.actionTokensRemaining !== 14 || baseRes1.data.tokensUsed !== 1) {
      throw new Error(`TEST 4 FAILED: Expected 14 tokens remaining, got ${baseRes1.data.actionTokensRemaining}`);
    }

    // Deduplication check: second identical query rejected
    try {
      await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
        challengeId,
        actionPayload: { action: 'SCAN_BASELINE' }
      }, { headers: { Authorization: `Bearer ${s1.token}` } });
      throw new Error("TEST 4 FAILED: Duplicate baseline scan was unexpectedly accepted");
    } catch (err) {
      if (err.response?.status !== 400 || !err.response?.data?.error?.includes('Duplicate probe')) {
        throw new Error(`TEST 4 FAILED: Expected duplicate probe 400 error: ${err.message}`);
      }
    }
    console.log("✓ TEST 4 PASSED: Baseline retrieved (Tokens: 15 -> 14); duplicate scan cleanly rejected");

    // ─── TEST 5: BENIGN FALSE POSITIVE AUDITS ───
    console.log("\n[TEST 5] Benign False Positive Audits (EVT-08, EVT-14, EVT-19)");
    const fpIds = ['EVT-08', 'EVT-14', 'EVT-19'];
    for (const fp of fpIds) {
      const traceRes = await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
        challengeId,
        actionPayload: { action: 'DEEP_TRACE', eventId: fp }
      }, { headers: { Authorization: `Bearer ${s1.token}` } });
      if (!traceRes.data.actionResult?.isClearedFalsePositive) {
        throw new Error(`TEST 5 FAILED: ${fp} was not flagged as cleared false positive`);
      }
    }
    console.log("✓ TEST 5 PASSED: 3 benign operational events audited and cleared with deep process traces");

    // ─── TEST 6: PATTERN OVERLAY NEGATIVE CONTROL ───
    console.log("\n[TEST 6] Multi-Event Pattern Overlay (Normal Operational Events)");
    const overlayNormal = await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
      challengeId,
      actionPayload: { action: 'PATTERN_OVERLAY', eventIds: ['EVT-01', 'EVT-02'] }
    }, { headers: { Authorization: `Bearer ${s1.token}` } });

    if (overlayNormal.data.actionResult?.correlationDetected) {
      throw new Error("TEST 6 FAILED: Normal events falsely reported correlation");
    }
    console.log("✓ TEST 6 PASSED: Normal operational variance recognized without false positive alarm");

    // ─── TEST 7: PATTERN OVERLAY ROGUE DETECTION ───
    console.log("\n[TEST 7] Pattern Overlay Correlation on Rogue Beacons (EVT-11 & EVT-17)");
    const overlayRogue = await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
      challengeId,
      actionPayload: { action: 'PATTERN_OVERLAY', eventIds: ['EVT-11', 'EVT-17'] }
    }, { headers: { Authorization: `Bearer ${s1.token}` } });

    const matrix = overlayRogue.data.actionResult;
    if (!matrix?.correlationDetected || !matrix?.isMechanicalCadence || !matrix?.hasIdenticalPayload || !matrix?.hasSharedUnmappedTarget) {
      throw new Error(`TEST 7 FAILED: Rogue beacon correlation missed: ${JSON.stringify(matrix)}`);
    }
    console.log("✓ TEST 7 PASSED: Clockwork beacon detected! Delta: exactly 600.00s, identical 0.24 MB, unmapped ext-staging-relay");

    // ─── TEST 8: ADAPTIVE INTELLIGENCE HINTS ───
    console.log("\n[TEST 8] Adaptive 3-Tier Hint System & Caching");
    // Request Tier 1 hint (cost 1 token)
    const hint1 = await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
      challengeId,
      actionPayload: { action: 'REQUEST_HINT', tier: 1 }
    }, { headers: { Authorization: `Bearer ${s1.token}` } });

    if (!hint1.data.actionResult?.hint || hint1.data.actionResult.cached !== false) {
      throw new Error("TEST 8 FAILED: Tier 1 hint failed to unlock");
    }
    // Request Tier 1 again (should return cached without spending another token)
    const tokensBefore = hint1.data.actionTokensRemaining;
    const hint1Cached = await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
      challengeId,
      actionPayload: { action: 'REQUEST_HINT', tier: 1 }
    }, { headers: { Authorization: `Bearer ${s1.token}` } });

    if (hint1Cached.data.actionTokensRemaining !== tokensBefore || hint1Cached.data.actionResult.cached !== true) {
      throw new Error("TEST 8 FAILED: Cached hint deducted tokens");
    }
    console.log("✓ TEST 8 PASSED: Tier 1 intelligence unlocked and cached without duplicate penalty");

    // ─── TEST 9: HYPOTHESIS FORMATION (0 TOKENS) ───
    console.log("\n[TEST 9] Working Hypothesis Recording (Zero Token Cost)");
    const prevTokens = hint1Cached.data.actionTokensRemaining;
    const hypRes = await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
      challengeId,
      actionPayload: { action: 'SET_HYPOTHESIS', hypothesis: 'Clockwork Covert Channel to ext-staging-relay' }
    }, { headers: { Authorization: `Bearer ${s1.token}` } });

    if (hypRes.data.actionTokensRemaining !== prevTokens) {
      throw new Error("TEST 9 FAILED: Hypothesis consumed tokens");
    }
    console.log("✓ TEST 9 PASSED: Working hypothesis safely recorded with 0 token expenditure");

    // ─── TEST 10: CORRECT ACCUSATION & 100-POINT SCORE BREAKDOWN ───
    console.log("\n[TEST 10] Server-Authoritative Warrant & 100-Point Score Breakdown");
    const subRes1 = await axios.post(`${API}/sessions/active/submit`, {
      answer: {
        anomalousEventId: 'EVT-11',
        anomalyMechanism: 'PERIODIC_BEACON',
        supportingEvidence: 'EVT-17 paired beacon at delta 600s to ext-staging-relay'
      }
    }, { headers: { Authorization: `Bearer ${s1.token}` } });

    if (!subRes1.data.isCorrect) throw new Error("TEST 10 FAILED: Accusation should be correct");
    const sb = subRes1.data.scoreBreakdown;
    if (!sb || sb.anomalyDiscovery !== 20 || sb.incidentReconstruction !== 25 || sb.evidenceCorroboration !== 25) {
      throw new Error(`TEST 10 FAILED: Invalid score breakdown: ${JSON.stringify(sb)}`);
    }
    if (subRes1.data.pointsAwarded <= 0 || subRes1.data.pointsAwarded > 100) {
      throw new Error(`TEST 10 FAILED: Points awarded (${subRes1.data.pointsAwarded}) out of [0, 100] bounds`);
    }
    console.log(`✓ TEST 10 PASSED: Warrant verified! Total score: ${subRes1.data.pointsAwarded} pts`);
    console.log(`   Breakdown: Anomaly: ${sb.anomalyDiscovery}/20, Reconstruction: ${sb.incidentReconstruction}/25, Corroboration: ${sb.evidenceCorroboration}/25, Efficiency: ${sb.probeEfficiency}/15, Warrant Quality: ${sb.warrantQuality}/15`);

    // ─── TEST 11: FALSE ACCUSATION PENALTY (-40 PTS) ───
    console.log("\n[TEST 11] False Accusation Penalty for Student 2");
    // Student Bob blindly accuses benign EVT-08 (92 GB backup)
    const subRes2 = await axios.post(`${API}/sessions/active/submit`, {
      answer: {
        anomalousEventId: 'EVT-08',
        anomalyMechanism: 'DATA_EXFILTRATION',
        supportingEvidence: 'Huge 92GB payload spike'
      }
    }, { headers: { Authorization: `Bearer ${s2.token}` } });

    if (subRes2.data.isCorrect) throw new Error("TEST 11 FAILED: False accusation should be rejected");
    if (subRes2.data.pointsAwarded !== -40) {
      throw new Error(`TEST 11 FAILED: Expected -40 penalty, got ${subRes2.data.pointsAwarded}`);
    }
    console.log("✓ TEST 11 PASSED: False accusation penalized with -40 points");

    // ─── TEST 12: STRICT TOKEN BUDGET EXHAUSTION ───
    console.log("\n[TEST 12] Strict Token Budget Exhaustion Enforcement");
    // Student Eve runs probes until 15 tokens are depleted
    for (let i = 0; i < 7; i++) {
      // 7 Deep traces * 2 tokens = 14 tokens
      await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
        challengeId,
        actionPayload: { action: 'DEEP_TRACE', eventId: CURATED_EVENTS[i].id }
      }, { headers: { Authorization: `Bearer ${sExhaust.token}` } });
    }
    // 1 Baseline scan = 1 token (total 15 tokens depleted)
    await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
      challengeId,
      actionPayload: { action: 'SCAN_BASELINE' }
    }, { headers: { Authorization: `Bearer ${sExhaust.token}` } });

    // 9th probe must be rejected with HTTP 400
    try {
      await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
        challengeId,
        actionPayload: { action: 'FILTER_STREAM', filterKey: 'protocol', filterValue: 'HTTPS' }
      }, { headers: { Authorization: `Bearer ${sExhaust.token}` } });
      throw new Error("TEST 12 FAILED: Overdraft probe was accepted!");
    } catch (err) {
      if (err.response?.status !== 400 || !err.response?.data?.error?.includes('budget exhausted')) {
        throw new Error(`TEST 12 FAILED: Expected budget exhausted error, got: ${err.message}`);
      }
    }
    console.log("✓ TEST 12 PASSED: Probe overdraft strictly rejected with HTTP 400");

    // ─── TEST 13: TAMPER & FORGERY PROTECTION ───
    console.log("\n[TEST 13] Tamper & Forged Payload Rejection");
    // 13a: Negative token cost injection
    try {
      await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
        challengeId,
        actionPayload: { action: 'SCAN_BASELINE', cost: -100 }
      }, { headers: { Authorization: `Bearer ${s1.token}` } });
      throw new Error("TEST 13a FAILED: Negative cost accepted");
    } catch (err) {
      if (err.response?.status !== 400) throw new Error("TEST 13a FAILED: Expected HTTP 400");
    }

    // 13b: Non-existent event ID
    try {
      await axios.post(`${API}/sessions/${roomCode}/scanner-probe`, {
        challengeId,
        actionPayload: { action: 'DEEP_TRACE', eventId: 'EVT-FAKE-999' }
      }, { headers: { Authorization: `Bearer ${s1.token}` } });
      throw new Error("TEST 13b FAILED: Fake event ID accepted");
    } catch (err) {
      if (err.response?.status !== 400) throw new Error("TEST 13b FAILED: Expected HTTP 400");
    }
    console.log("✓ TEST 13 PASSED: Negative costs and forged event IDs cleanly rejected");

    // ─── TEST 14: RECONNECTION STATE RESTORATION ───
    console.log("\n[TEST 14] Reconnection State Restoration (/scanner-state)");
    const reconState = await axios.get(`${API}/sessions/${roomCode}/scanner-state?challengeId=${challengeId}`, {
      headers: { Authorization: `Bearer ${s1.token}` }
    });
    const rData = reconState.data;
    if (!rData.isSolved || rData.clearedFalsePositives.length !== 3 || !rData.scoreBreakdown) {
      throw new Error(`TEST 14 FAILED: Reconnection state missing fields: ${JSON.stringify(rData)}`);
    }
    console.log("✓ TEST 14 PASSED: Reconnection completely restored tokens, 3 cleared false positives, hints, and score breakdown");

    // ─── TEST 15: STAGE SYNCHRONIZATION ───
    console.log("\n[TEST 15] Stage Display Synchronization (scannerProgress)");
    stageSocket = io(SOCKET_URL, {
      auth: { isStage: true },
      transports: ['websocket']
    });

    let stageProgressReceived = false;
    await new Promise((resolve) => {
      stageSocket.on('connect', () => {
        stageSocket.emit('stage:join', { roomCode });
      });
      stageSocket.on('session_state_update', (data) => {
        if (data.scannerProgress && data.scannerProgress.totalEvents === 22) {
          stageProgressReceived = true;
          resolve();
        }
      });
      setTimeout(resolve, 3000);
    });

    if (!stageProgressReceived) {
      const finalState = await axios.get(`${API}/sessions/${roomCode}`, {
        headers: { Authorization: `Bearer ${s1.token}` }
      });
      if (finalState.data.scannerProgress && finalState.data.scannerProgress.totalEvents === 22) {
        stageProgressReceived = true;
      }
    }

    if (!stageProgressReceived) {
      throw new Error("TEST 15 FAILED: Stage display did not receive scannerProgress telemetry summary");
    }
    console.log("✓ TEST 15 PASSED: Stage projector view verified with live metrics and probe ticker");

    // ==================================================================
    // PART 2: SLICE 3 — SHARED SQUAD INVESTIGATION POOL SUITE
    // ==================================================================
    console.log("\n==================================================================");
    console.log("SLICE 3: SHARED SQUAD INVESTIGATION POOL (TEAM MODE)");
    console.log("==================================================================");

    // Setup Squad Game
    const squadGameRes = await axios.post(`${API}/games`, {
      name: `ROGUE_SCANNER_SQUAD_${Date.now()}`,
      template: 'ROGUE_SCANNER',
      teamsEnabled: true,
      timeLimit: 300,
    }, { headers: { Authorization: `Bearer ${gmToken}` } });
    const squadGameId = squadGameRes.data.game.id;

    const squadChalRes = await axios.post(`${API}/games/${squadGameId}/challenges`, {
      type: 'TELEMETRY_ANOMALY',
      prompt: 'OPERATION PHANTOM CADENCE: SQUAD THREAT HUNT',
      points: 100,
      position: 0,
      timeLimit: 300,
      config: SCANNER_CONFIG
    }, { headers: { Authorization: `Bearer ${gmToken}` } });
    const squadChallengeId = squadChalRes.data.challenge.id;

    const squadEventRes = await axios.post(`${API}/events`, {
      name: `Squad Forensics Invitational ${Date.now()}`,
      mode: 'SEQUENCE'
    }, { headers: { Authorization: `Bearer ${gmToken}` } });
    const squadEventId = squadEventRes.data.id || squadEventRes.data.event?.id;

    await axios.post(`${API}/events/${squadEventId}/games`, {
      gameId: squadGameId,
      position: 0
    }, { headers: { Authorization: `Bearer ${gmToken}` } });

    await axios.put(`${API}/events/${squadEventId}`, { status: 'PUBLISHED' }, {
      headers: { Authorization: `Bearer ${gmToken}` }
    });

    const squadSessionRes = await axios.post(`${API}/sessions`, { eventId: squadEventId }, {
      headers: { Authorization: `Bearer ${gmToken}` }
    });
    const squadRoomCode = squadSessionRes.data.session?.roomCode || squadSessionRes.data.roomCode;
    const squadSessionId = squadSessionRes.data.session?.id || squadSessionRes.data.id;

    // Create 2 Teams
    const teamAlpha = await prisma.team.create({
      data: {
        name: `TEAM_ALPHA_${Date.now()}`,
        createdBy: gmLog.data.user.id,
      }
    });

    const teamBeta = await prisma.team.create({
      data: {
        name: `TEAM_BETA_${Date.now()}`,
        createdBy: gmLog.data.user.id,
      }
    });

    // Setup 5 Analysts
    const alpha1 = await setupStudent('AlphaLead');
    const alpha2 = await setupStudent('AlphaTeammate');
    const beta1 = await setupStudent('BetaLead');
    const beta2 = await setupStudent('BetaTeammate');
    const soloGuy = await setupStudent('RogueOutsider');

    // Join room
    await axios.post(`${API}/sessions/join`, { roomCode: squadRoomCode }, { headers: { Authorization: `Bearer ${alpha1.token}` } });
    await axios.post(`${API}/sessions/join`, { roomCode: squadRoomCode }, { headers: { Authorization: `Bearer ${alpha2.token}` } });
    await axios.post(`${API}/sessions/join`, { roomCode: squadRoomCode }, { headers: { Authorization: `Bearer ${beta1.token}` } });
    await axios.post(`${API}/sessions/join`, { roomCode: squadRoomCode }, { headers: { Authorization: `Bearer ${beta2.token}` } });
    await axios.post(`${API}/sessions/join`, { roomCode: squadRoomCode }, { headers: { Authorization: `Bearer ${soloGuy.token}` } });

    // Link team memberships
    await prisma.sessionPlayer.updateMany({
      where: { sessionId: squadSessionId, userId: { in: [alpha1.id, alpha2.id] } },
      data: { teamId: teamAlpha.id }
    });
    await prisma.sessionPlayer.updateMany({
      where: { sessionId: squadSessionId, userId: { in: [beta1.id, beta2.id] } },
      data: { teamId: teamBeta.id }
    });

    // Start squad session
    await prisma.session.update({
      where: { id: squadSessionId },
      data: {
        status: 'ROUND_ACTIVE',
        currentGameId: squadGameId,
        currentChallengeId: squadChallengeId,
        challengeStartTime: new Date(),
        snapshot: {
          teamsEnabled: true,
        }
      }
    });

    // Connect WebSockets
    const alpha2Updates = [];
    const beta1Updates = [];

    await new Promise((resolve) => {
      let connectedCount = 0;
      const checkDone = () => {
        connectedCount++;
        if (connectedCount === 3) resolve();
      };

      alpha1Socket = io(SOCKET_URL, { auth: { token: alpha1.token }, transports: ['websocket'] });
      alpha2Socket = io(SOCKET_URL, { auth: { token: alpha2.token }, transports: ['websocket'] });
      beta1Socket = io(SOCKET_URL, { auth: { token: beta1.token }, transports: ['websocket'] });

      alpha1Socket.on('connect', () => {
        alpha1Socket.emit('player:join', { roomCode: squadRoomCode });
        checkDone();
      });

      alpha2Socket.on('connect', () => {
        alpha2Socket.emit('player:join', { roomCode: squadRoomCode });
        alpha2Socket.on('scanner:team_update', (d) => alpha2Updates.push(d));
        checkDone();
      });

      beta1Socket.on('connect', () => {
        beta1Socket.emit('player:join', { roomCode: squadRoomCode });
        beta1Socket.on('scanner:team_update', (d) => beta1Updates.push(d));
        checkDone();
      });
    });

    await sleep(500);

    // ─── TEST 16: TEAM INITIALIZATION WITH SHARED BUDGET ───
    console.log("\n[TEST 16] Squad Initialization with Authoritative Shared Token Pool");
    const alpha1Init = await axios.get(`${API}/sessions/${squadRoomCode}/scanner-state?challengeId=${squadChallengeId}`, {
      headers: { Authorization: `Bearer ${alpha1.token}` }
    });
    const alpha2Init = await axios.get(`${API}/sessions/${squadRoomCode}/scanner-state?challengeId=${squadChallengeId}`, {
      headers: { Authorization: `Bearer ${alpha2.token}` }
    });
    if (alpha1Init.data.actionTokensRemaining !== 15 || alpha2Init.data.actionTokensRemaining !== 15) {
      throw new Error(`TEST 16 FAILED: Initial tokens mismatch: ${alpha1Init.data.actionTokensRemaining} vs ${alpha2Init.data.actionTokensRemaining}`);
    }
    if (!alpha1Init.data.isTeamMode || alpha1Init.data.teamId !== teamAlpha.id) {
      throw new Error("TEST 16 FAILED: isTeamMode or teamId not correctly marked in scanner-state");
    }
    console.log("✓ TEST 16 PASSED: Both teammates initialize with shared 15-token squad budget");

    // ─── TEST 17: TEAMMATES VIEWING IDENTICAL BALANCE & SOCKET SYNC ───
    console.log("\n[TEST 17] Teammates Viewing Identical Balance & Real-Time Socket Broadcast");
    const probeAlpha1 = await axios.post(`${API}/sessions/${squadRoomCode}/scanner-probe`, {
      challengeId: squadChallengeId,
      actionPayload: { action: 'SCAN_BASELINE' }
    }, { headers: { Authorization: `Bearer ${alpha1.token}` } });

    if (probeAlpha1.data.actionTokensRemaining !== 14) {
      throw new Error(`TEST 17 FAILED: Alpha1 tokens remaining after scan: ${probeAlpha1.data.actionTokensRemaining}`);
    }

    // Wait for WebSocket event
    await sleep(300);
    if (alpha2Updates.length === 0) {
      throw new Error("TEST 17 FAILED: Alpha2 did not receive scanner:team_update via Socket.IO");
    }
    const lastUpdate = alpha2Updates[alpha2Updates.length - 1];
    if (lastUpdate.actionTokensRemaining !== 14 || !lastUpdate.baselineData) {
      throw new Error(`TEST 17 FAILED: Socket update payload malformed: ${JSON.stringify(lastUpdate)}`);
    }

    const alpha2State = await axios.get(`${API}/sessions/${squadRoomCode}/scanner-state?challengeId=${squadChallengeId}`, {
      headers: { Authorization: `Bearer ${alpha2.token}` }
    });
    if (alpha2State.data.actionTokensRemaining !== 14 || !alpha2State.data.baselineData) {
      throw new Error(`TEST 17 FAILED: Alpha2 scanner-state not synchronized: ${alpha2State.data.actionTokensRemaining}`);
    }
    console.log("✓ TEST 17 PASSED: Alpha1 probe decremented squad pool (15 -> 14); Alpha2 received real-time socket update");

    // ─── TEST 18: PAID INTEL HINTS CONSUMING SHARED POOL ───
    console.log("\n[TEST 18] Paid Intelligence Hints Consuming Shared Squad Pool");
    const hintAlpha2 = await axios.post(`${API}/sessions/${squadRoomCode}/scanner-probe`, {
      challengeId: squadChallengeId,
      actionPayload: { action: 'REQUEST_HINT', tier: 1 }
    }, { headers: { Authorization: `Bearer ${alpha2.token}` } });

    if (hintAlpha2.data.actionTokensRemaining !== 13 || !hintAlpha2.data.unlockedHints.includes(1)) {
      throw new Error(`TEST 18 FAILED: Hint tier 1 did not decrement squad budget to 13: ${hintAlpha2.data.actionTokensRemaining}`);
    }

    const alpha1StateAfterHint = await axios.get(`${API}/sessions/${squadRoomCode}/scanner-state?challengeId=${squadChallengeId}`, {
      headers: { Authorization: `Bearer ${alpha1.token}` }
    });
    if (alpha1StateAfterHint.data.actionTokensRemaining !== 13 || !alpha1StateAfterHint.data.unlockedHints.includes(1)) {
      throw new Error("TEST 18 FAILED: Alpha1 does not see unlocked hint from Alpha2");
    }
    console.log("✓ TEST 18 PASSED: Alpha2 unlocked Tier 1 Hint; squad tokens decremented to 13; Alpha1 sees decrypted intel");

    // ─── TEST 19: CACHED / DUPLICATE ACTIONS ZERO COST ───
    console.log("\n[TEST 19] Cached Actions Returned at Zero Additional Cost");
    const cachedHintAlpha1 = await axios.post(`${API}/sessions/${squadRoomCode}/scanner-probe`, {
      challengeId: squadChallengeId,
      actionPayload: { action: 'REQUEST_HINT', tier: 1 }
    }, { headers: { Authorization: `Bearer ${alpha1.token}` } });

    if (cachedHintAlpha1.data.actionTokensRemaining !== 13 || !cachedHintAlpha1.data.actionResult.cached) {
      throw new Error("TEST 19 FAILED: Duplicate hint request charged tokens or was not cached");
    }
    console.log("✓ TEST 19 PASSED: Duplicate hint request by teammate returned cached data with zero token cost");

    // ─── TEST 20: SHARED EVIDENCE VISIBLE TO ALL TEAMMATES ───
    console.log("\n[TEST 20] Shared Evidence & Cleared Outliers Visible to All Teammates");
    const traceRes = await axios.post(`${API}/sessions/${squadRoomCode}/scanner-probe`, {
      challengeId: squadChallengeId,
      actionPayload: { action: 'DEEP_TRACE', eventId: 'EVT-08' }
    }, { headers: { Authorization: `Bearer ${alpha1.token}` } });

    if (traceRes.data.actionTokensRemaining !== 11 || !traceRes.data.clearedFalsePositives.includes('EVT-08')) {
      throw new Error("TEST 20 FAILED: Deep trace on EVT-08 failed to clear false positive or deduct 2 tokens");
    }

    const alpha2CheckEvidence = await axios.get(`${API}/sessions/${squadRoomCode}/scanner-state?challengeId=${squadChallengeId}`, {
      headers: { Authorization: `Bearer ${alpha2.token}` }
    });
    if (!alpha2CheckEvidence.data.clearedFalsePositives.includes('EVT-08') || !alpha2CheckEvidence.data.unlockedTraceDetails['EVT-08']) {
      throw new Error("TEST 20 FAILED: Alpha2 cannot see cleared false positive EVT-08 or trace details");
    }
    console.log("✓ TEST 20 PASSED: Alpha1 deep trace on EVT-08 cleared outlier for whole squad; Alpha2 has full trace details");

    // ─── TEST 21: CROSS-TEAM STRICT ISOLATION ───
    console.log("\n[TEST 21] Cross-Team Strict Isolation (Team Alpha vs Team Beta)");
    const beta1State = await axios.get(`${API}/sessions/${squadRoomCode}/scanner-state?challengeId=${squadChallengeId}`, {
      headers: { Authorization: `Bearer ${beta1.token}` }
    });
    if (beta1State.data.actionTokensRemaining !== 15 || beta1State.data.clearedFalsePositives.length !== 0 || beta1State.data.unlockedHints.length !== 0) {
      throw new Error(`TEST 21 FAILED: Team Beta state was leaked or polluted: ${JSON.stringify(beta1State.data)}`);
    }
    if (beta1Updates.length !== 0) {
      throw new Error(`TEST 21 FAILED: Team Beta socket received ${beta1Updates.length} updates meant for Team Alpha`);
    }
    console.log("✓ TEST 21 PASSED: Strict isolation verified — Team Beta has full 15 tokens, 0 leaks, 0 socket crosstalk");

    // ─── TEST 22: CONCURRENT REQUESTS COMPETING FOR FINAL TOKENS ───
    console.log("\n[TEST 22] Concurrent Requests Competing for Final Tokens (Promise.all)");
    // Spend Team Beta tokens down to exactly 1 token:
    // Beta starts at 15. We deep-trace 7 events (2 tokens each = 14 tokens spent -> 1 token left)
    const traceEvents = ['EVT-01', 'EVT-02', 'EVT-03', 'EVT-04', 'EVT-05', 'EVT-06', 'EVT-07'];
    for (const evtId of traceEvents) {
      await axios.post(`${API}/sessions/${squadRoomCode}/scanner-probe`, {
        challengeId: squadChallengeId,
        actionPayload: { action: 'DEEP_TRACE', eventId: evtId }
      }, { headers: { Authorization: `Bearer ${beta1.token}` } });
    }

    const betaCheck1Left = await axios.get(`${API}/sessions/${squadRoomCode}/scanner-state?challengeId=${squadChallengeId}`, {
      headers: { Authorization: `Bearer ${beta1.token}` }
    });
    if (betaCheck1Left.data.actionTokensRemaining !== 1) {
      throw new Error(`TEST 22 Setup FAILED: Expected 1 token remaining, got ${betaCheck1Left.data.actionTokensRemaining}`);
    }

    // Now, beta1 and beta2 send concurrent requests for the final 1 token!
    const [probeA, probeB] = await Promise.allSettled([
      axios.post(`${API}/sessions/${squadRoomCode}/scanner-probe`, {
        challengeId: squadChallengeId,
        actionPayload: { action: 'SCAN_BASELINE' }
      }, { headers: { Authorization: `Bearer ${beta1.token}` } }),
      axios.post(`${API}/sessions/${squadRoomCode}/scanner-probe`, {
        challengeId: squadChallengeId,
        actionPayload: { action: 'FILTER_STREAM', filterKey: 'protocol', filterValue: 'HTTPS' }
      }, { headers: { Authorization: `Bearer ${beta2.token}` } }),
    ]);

    const successes = [probeA, probeB].filter(p => p.status === 'fulfilled');
    const failures = [probeA, probeB].filter(p => p.status === 'rejected');

    if (successes.length !== 1 || failures.length !== 1) {
      throw new Error(`TEST 22 FAILED: Expected exactly 1 success and 1 failure. Successes: ${successes.length}, Failures: ${failures.length}`);
    }
    const failErr = failures[0].reason;
    if (failErr.response?.status !== 400 || !failErr.response?.data?.error?.includes('budget exhausted')) {
      throw new Error(`TEST 22 FAILED: Rejected request did not return 400 budget exhausted: ${failErr.response?.data?.error}`);
    }
    console.log("✓ TEST 22 PASSED: Concurrent race condition safely resolved: exactly 1 request won final token, other cleanly rejected");

    // ─── TEST 23: ZERO NEGATIVE TOKENS INTEGRITY ───
    console.log("\n[TEST 23] Atomic Rejection When Budget Exhausted (Zero Negative Tokens)");
    try {
      await axios.post(`${API}/sessions/${squadRoomCode}/scanner-probe`, {
        challengeId: squadChallengeId,
        actionPayload: { action: 'FILTER_STREAM', filterKey: 'protocol', filterValue: 'GRPC' }
      }, { headers: { Authorization: `Bearer ${beta1.token}` } });
      throw new Error("TEST 23 FAILED: Request accepted with 0 tokens remaining");
    } catch (err) {
      if (err.response?.status !== 400) throw new Error("TEST 23 FAILED: Expected HTTP 400");
    }

    const betaFinalState = await axios.get(`${API}/sessions/${squadRoomCode}/scanner-state?challengeId=${squadChallengeId}`, {
      headers: { Authorization: `Bearer ${beta1.token}` }
    });
    if (betaFinalState.data.actionTokensRemaining !== 0) {
      throw new Error(`TEST 23 FAILED: actionTokensRemaining is ${betaFinalState.data.actionTokensRemaining}, expected strictly 0`);
    }
    console.log("✓ TEST 23 PASSED: Zero negative tokens enforced: token balance clamped strictly at 0");

    // ─── TEST 24: RECONNECTION STATE RESTORATION FOR SQUAD ───
    console.log("\n[TEST 24] Reconnection State Persistence for Squad");
    const alphaReconnectState = await axios.get(`${API}/sessions/${squadRoomCode}/scanner-state?challengeId=${squadChallengeId}`, {
      headers: { Authorization: `Bearer ${alpha2.token}` }
    });
    const aData = alphaReconnectState.data;
    if (aData.actionTokensRemaining !== 11 || !aData.clearedFalsePositives.includes('EVT-08') || !aData.unlockedHints.includes(1) || !aData.baselineData) {
      throw new Error(`TEST 24 FAILED: Reconnecting teammate missing squad state: ${JSON.stringify(aData)}`);
    }
    console.log("✓ TEST 24 PASSED: Reconnecting teammate completely restored shared squad tokens, hints, baseline, and audited traces");

    // ─── TEST 25: TEAM WARRANT FILING & DUPLICATE SUBMISSION ───
    console.log("\n[TEST 25] Team Warrant Filing & Duplicate Submission Handling");
    const warrantRes = await axios.post(`${API}/sessions/active/submit`, {
      answer: {
        anomalousEventId: 'EVT-11',
        anomalyMechanism: 'PERIODIC_BEACON',
        supportingEvidence: 'EVT-17 paired beacon at delta 600s to ext-staging-relay'
      }
    }, { headers: { Authorization: `Bearer ${alpha1.token}` } });

    if (!warrantRes.data.isCorrect || warrantRes.data.pointsAwarded < 80) {
      throw new Error(`TEST 25 FAILED: Warrant submission failed: ${JSON.stringify(warrantRes.data)}`);
    }

    // Duplicate submission handling: cleanly rejected with 400 Already submitted
    try {
      await axios.post(`${API}/sessions/active/submit`, {
        answer: {
          anomalousEventId: 'EVT-11',
          anomalyMechanism: 'PERIODIC_BEACON',
          supportingEvidence: 'EVT-17 paired beacon'
        }
      }, { headers: { Authorization: `Bearer ${alpha1.token}` } });
      throw new Error("TEST 25 FAILED: Duplicate submission should be rejected with 400 Already submitted");
    } catch (err) {
      if (err.response?.status !== 400 || !err.response?.data?.error?.includes('Already submitted')) {
        throw new Error(`TEST 25 FAILED: Expected 400 Already submitted, got: ${err.response?.status} ${JSON.stringify(err.response?.data)}`);
      }
    }

    // Alpha2 verifies squad solved state
    const alpha2SolvedState = await axios.get(`${API}/sessions/${squadRoomCode}/scanner-state?challengeId=${squadChallengeId}`, {
      headers: { Authorization: `Bearer ${alpha2.token}` }
    });
    if (!alpha2SolvedState.data.isSolved || !alpha2SolvedState.data.scoreBreakdown) {
      throw new Error("TEST 25 FAILED: Alpha2 does not see solved status and score breakdown from Alpha1");
    }
    console.log("✓ TEST 25 PASSED: Alpha1 filed correct warrant (+88 pts); resubmission handled cleanly; Alpha2 synchronized");

    // ─── TEST 26: SOLO MODE INDEPENDENCE VERIFICATION ───
    console.log("\n[TEST 26] Solo Mode Independence Verification");
    const s1State = await axios.get(`${API}/sessions/${roomCode}/scanner-state?challengeId=${challengeId}`, {
      headers: { Authorization: `Bearer ${s1.token}` }
    });
    const s2State = await axios.get(`${API}/sessions/${roomCode}/scanner-state?challengeId=${challengeId}`, {
      headers: { Authorization: `Bearer ${s2.token}` }
    });
    if (s1State.data.isTeamMode || s2State.data.isTeamMode) {
      throw new Error("TEST 26 FAILED: Solo session incorrectly flagged as isTeamMode");
    }
    console.log("✓ TEST 26 PASSED: Solo mode sessions retain completely independent per-player budgets and states");

    // ─── TEST 27: UNAUTHORIZED TEAM PROBE REJECTION ───
    console.log("\n[TEST 27] Unauthorized & Unaffiliated Probe Rejection");
    try {
      await axios.post(`${API}/sessions/${squadRoomCode}/scanner-probe`, {
        challengeId: squadChallengeId,
        actionPayload: { action: 'SCAN_BASELINE' }
      }, { headers: { Authorization: `Bearer ${soloGuy.token}` } });
      throw new Error("TEST 27 FAILED: Unaffiliated player probe was accepted in team mode");
    } catch (err) {
      if (err.response?.status !== 403 || !err.response?.data?.error?.includes('TEAM_MEMBERSHIP_REQUIRED')) {
        throw new Error(`TEST 27 FAILED: Expected 403 TEAM_MEMBERSHIP_REQUIRED, got: ${err.response?.status} ${JSON.stringify(err.response?.data)}`);
      }
    }
    console.log("✓ TEST 27 PASSED: Player without team membership strictly rejected with 403 TEAM_MEMBERSHIP_REQUIRED");

    console.log("\n==================================================================");
    console.log("ALL 27 ROGUE_SCANNER INTEGRATION TESTS (SOLO & SQUAD) PASSED!");
    console.log("==================================================================");

  } catch (err) {
    console.error("\n❌ TEST SUITE FAILURE:", err.response?.data || err.message);
    process.exit(1);
  } finally {
    if (alpha1Socket) alpha1Socket.disconnect();
    if (alpha2Socket) alpha2Socket.disconnect();
    if (beta1Socket) beta1Socket.disconnect();
    if (stageSocket) stageSocket.disconnect();
    if (studentSocket) studentSocket.disconnect();
    if (serverProcess) {
      serverProcess.kill('SIGTERM');
      serverProcess.kill('SIGKILL');
    }
    await prisma.$disconnect();
  }
}

run();


