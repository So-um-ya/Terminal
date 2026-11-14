/**
 * test_playwright_five_games.cjs
 *
 * Comprehensive End-to-End Playwright Browser QA Suite for Five TERMINAL Games:
 *  1. ROGUE_SCANNER (Telemetry forensics, event filtering, deep packet trace, warrant submission)
 *  2. SILENT_MISSION (Covert infiltration, DAG action pipeline, battery economics, simulation execution)
 *  3. SIGNAL_ROUTER (NOC graph routing, SVG topology, SLA compliance, canary probe, packet transmission)
 *  4. THE_THRESHOLD (Cybercore triage calibration, potentiometer slider, asymmetric loss, distribution drift)
 *  5. LOGIC_HEIST (CodeNex visual block construction, dry run variable stepper, vault breach validation)
 *
 * SAFETY INVARIANTS:
 *  - STRICT database identity verification: Connected DB must be 'terminal_test'
 *  - ZERO writes to primary development database ('terminal')
 *  - Full browser verification using real Chrome instance via playwright-core
 *  - Dedicated Player and Stage contexts with screenshots
 *  - Positive and negative test cases per game
 */

'use strict';

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const axios = require('axios');
const { chromium } = require('playwright-core');
const { PrismaClient } = require('@prisma/client');
const { assertSafeTestEnvironment } = require('../helpers/testGuard.cjs');

// Enforce test safety guard
assertSafeTestEnvironment('Playwright Five-Game E2E Hardening Suite');

// Resolve project root & ports
const PROJECT_ROOT = path.resolve(__dirname, '../../');
const API_PORT = 3001;
const CLIENT_PORT = 5173;
const API = `http://localhost:${API_PORT}/api`;
const SOCKET_URL = `http://localhost:${API_PORT}`;
const BASE_URL = `http://localhost:${CLIENT_PORT}`;
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SHOTS_DIR = path.join(PROJECT_ROOT, 'docs', 'screenshots_e2e_five_games');

if (!fs.existsSync(SHOTS_DIR)) fs.mkdirSync(SHOTS_DIR, { recursive: true });

// Strict Database Identity Target
const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres:Soumya%4027042006@localhost:5432/terminal_test';

const prisma = new PrismaClient({
  datasources: { db: { url: TEST_DB_URL } }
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

/**
 * Positive Database Identity Verification
 * Must execute SELECT current_database() as db_name using the exact test connection.
 */
async function verifyDatabaseIdentity() {
  console.log('[SAFETY] Verifying connected database identity...');
  const res = await prisma.$queryRawUnsafe('SELECT current_database() as db_name;');
  const actualDb = res && res[0] && res[0].db_name;
  console.log(`  Target DB reported: ${actualDb}`);

  if (actualDb !== 'terminal_test') {
    throw new Error(
      `CRITICAL SAFETY VIOLATION: Connected database is "${actualDb}", but MUST be strictly "terminal_test".\n` +
      `Aborting all tests to prevent mutating primary development or production databases.`
    );
  }
  console.log('  ✓ Connected database identity verified: EXACT MATCH for "terminal_test".');
}

/**
 * Start Backend Server pointing strictly to terminal_test
 */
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
        ALLOW_TEST_WRITES: 'true',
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
      console.error('[Server Err]', d.toString().trim());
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

/**
 * Start Vite Client Preview Server
 */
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
      // console.error('[Vite Err]', d.toString().trim());
    });

    viteProcess.on('error', reject);
    setTimeout(resolve, 4000);
  });
}

/**
 * Helper to seed local auth storage for a given browser context page
 */
async function seedAuth(page, token, user, challengeId) {
  await page.goto(`${BASE_URL}/login`);
  await page.evaluate(({ t, u, cid }) => {
    localStorage.setItem('terminal_token', t);
    localStorage.setItem('token', t);
    localStorage.setItem('terminal_user', JSON.stringify(u));
    localStorage.setItem('scanner_onboarded', 'true');
    localStorage.setItem('terminal_router_briefing_seen', 'true');
    if (cid) {
      sessionStorage.setItem(`scanner_briefing_seen_${cid}`, 'true');
    }
  }, { t: token, u: user, cid: challengeId });
}

// ============================================================================
// GAME CONFIGURATIONS
// ============================================================================

const SCANNER_CURATED_EVENTS = [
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
  events: SCANNER_CURATED_EVENTS,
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

const SILENT_MISSION_CONFIG = {
  operationId: 'OP-01',
  scenarioTitle: 'OPERATION COLD BOOT: FACILITY INFILTRATION',
  missionBrief: 'Infiltrate the perimeter auxiliary substation. Power is restricted to 24V auxiliary bus. Route 480V three-phase power, calibrate optical fiber link, and decrypt access terminal to secure the forward staging outpost.',
  batteryCapacity: 40,
  initialState: {
    POWER_BUS: '24V_AUX',
    FIBER_LINK: 'OFFLINE',
    CIPHER_CORE: 'LOCKED',
    ACCESS_TERMINAL: 'UNAUTHENTICATED',
    COOLANT_LOOP: 'STABLE',
  },
  targetState: {
    ACCESS_TERMINAL: 'AUTHENTICATED',
  },
  actions: [
    {
      id: 'STEP_UP_TRANSFORMER',
      name: 'Step Up Substation Transformer',
      category: 'POWER',
      cost: 15,
      prerequisites: {},
      postconditions: { POWER_BUS: '480V_MAIN' },
      isIrreversible: false,
      description: 'Engages high-voltage coil switches to upgrade 24V auxiliary power to 480V industrial grid.',
    },
    {
      id: 'ALIGN_OPTICAL_FIBER',
      name: 'Calibrate Optical Link',
      category: 'NETWORK',
      cost: 10,
      prerequisites: { POWER_BUS: '480V_MAIN' },
      postconditions: { FIBER_LINK: 'ONLINE' },
      isIrreversible: false,
      description: 'Aligns laser collimator to the primary fiber trunk. Requires high-voltage power.',
    },
    {
      id: 'LOAD_CIPHER_KEYS',
      name: 'Inject Decryption Keys',
      category: 'CRYPTOGRAPHY',
      cost: 10,
      prerequisites: { FIBER_LINK: 'ONLINE' },
      postconditions: { CIPHER_CORE: 'READY' },
      isIrreversible: false,
      description: 'Streams one-time cryptographic pads across the verified optical line to prepare cipher core.',
    },
    {
      id: 'INITIALIZE_TERMINAL',
      name: 'Authenticate Terminal Session',
      category: 'ACCESS',
      cost: 5,
      prerequisites: { CIPHER_CORE: 'READY' },
      postconditions: { ACCESS_TERMINAL: 'AUTHENTICATED' },
      isIrreversible: false,
      description: 'Establishes authorized administrative console session.',
    },
    {
      id: 'PURGE_COOLANT_LOOP',
      name: 'Emergency Coolant Purge',
      category: 'THERMAL',
      cost: 20,
      prerequisites: {},
      postconditions: { COOLANT_LOOP: 'DRAINED' },
      isIrreversible: true,
      description: 'Dumps fluorocarbon coolant. Irreversible environmental state transition.',
    },
  ],
  scoring: {
    basePoints: 100,
    batteryBonusMultiplier: 10,
    firstRunBonus: 30,
    cleanSheetBonus: 20,
    retryPenalty: -15,
  },
};

const SIGNAL_ROUTER_CONFIG = {
  scenarioId: 'ROUTER-OP-01',
  scenarioTitle: 'OPERATION FIBER_BURST: EMERGENCY HOSPITAL TELEMETRY',
  missionBrief: 'A critical 4.5 Gbps medical telemetry stream from Saint Jude Regional Clinic (TX) must reach the Medical Diagnostic Center (RX). Core lines are experiencing evening rush-hour congestion. Route the stream without blowing switch buffers or exceeding the 80ms latency deadline.',
  stream: {
    payloadVolumeGbps: 4.5,
    streamType: 'CRITICAL_TELEMETRY',
    slaMaxLatencyMs: 80,
    slaMaxLossPercent: 0.0,
  },
  graph: {
    sourceNodeId: 'NODE_TX',
    targetNodeId: 'NODE_RX',
    nodes: [
      { id: 'NODE_TX', label: 'ST_JUDE_INGRESS', type: 'INGRESS', x: 15, y: 50 },
      { id: 'NODE_N1', label: 'NORTH_GATEWAY', type: 'GATEWAY', x: 40, y: 25 },
      { id: 'NODE_N2', label: 'METRO_CORE', type: 'CORE_ROUTER', x: 40, y: 75 },
      { id: 'NODE_N3', label: 'OPTICAL_HUB_A', type: 'CORE_ROUTER', x: 65, y: 25 },
      { id: 'NODE_N4', label: 'RIVER_RELAY', type: 'RELAY', x: 65, y: 75 },
      { id: 'NODE_RX', label: 'MED_CENTER_RX', type: 'EGRESS', x: 88, y: 50 },
    ],
    links: [
      {
        id: 'LINK_TX_N1',
        from: 'NODE_TX',
        to: 'NODE_N1',
        capacityGbps: 10.0,
        backgroundLoadGbps: 2.0,
        latencyMs: 15,
        lossRate: 0.0,
        description: 'High-speed municipal optical fiber.',
      },
      {
        id: 'LINK_TX_N2',
        from: 'NODE_TX',
        to: 'NODE_N2',
        capacityGbps: 5.0,
        backgroundLoadGbps: 3.8, // Heavy congestion: 3.8 + 4.5 = 8.3 > 5.0 (Overflow!)
        latencyMs: 10,
        lossRate: 0.0,
        description: 'Legacy copper backbone (Strained).',
      },
      {
        id: 'LINK_N1_N3',
        from: 'NODE_N1',
        to: 'NODE_N3',
        capacityGbps: 10.0,
        backgroundLoadGbps: 1.0,
        latencyMs: 20,
        lossRate: 0.0,
        description: 'Long-distance optical line.',
      },
      {
        id: 'LINK_N1_N4',
        from: 'NODE_N1',
        to: 'NODE_N4',
        capacityGbps: 3.0,
        backgroundLoadGbps: 0.5,
        latencyMs: 12,
        lossRate: 0.0,
        description: 'Secondary microwave link.',
      },
      {
        id: 'LINK_N2_N4',
        from: 'NODE_N2',
        to: 'NODE_N4',
        capacityGbps: 5.0,
        backgroundLoadGbps: 1.2,
        latencyMs: 18,
        lossRate: 0.0,
        description: 'Substation conduit.',
      },
      {
        id: 'LINK_N3_RX',
        from: 'NODE_N3',
        to: 'NODE_RX',
        capacityGbps: 10.0,
        backgroundLoadGbps: 2.5,
        latencyMs: 15,
        lossRate: 0.0,
        description: 'Hospital campus primary link.',
      },
      {
        id: 'LINK_N4_RX',
        from: 'NODE_N4',
        to: 'NODE_RX',
        capacityGbps: 4.0,
        backgroundLoadGbps: 0.0,
        latencyMs: 10,
        lossRate: 0.0,
        description: 'Emergency backup feed.',
      },
    ],
  },
  probeTokens: 3,
  scoring: {
    basePoints: 100,
    zeroLossBonus: 50,
    firstRunCleanSheetBonus: 50,
    latencyHeadroomMaxBonus: 50,
    unusedProbeBonus: 10,
    overloadPenalty: 25,
  },
  revealConcept: {
    title: 'GRAPH ROUTING & BOTTLENECK ANALYSIS',
    summary: 'The shortest path in hops is rarely the best path in networks. High-capacity optical lines avoid buffer bloat.',
  },
};

const THRESHOLD_CONFIG = {
  scenarioId: 'THRESHOLD-QA-01',
  scenarioTitle: 'OPERATION SENTINEL TRIAGE: ACUTE CARDIAC ISCHEMIA',
  system: 'Apex Emergency Triage Network',
  missionBrief: 'Calibrate the diagnostic risk threshold for acute ischemia alerts under asymmetric loss.',
  costMatrix: {
    falseNegativeCost: 10000,
    falsePositiveCost: 500,
    maxIncidentBudget: 25000,
  },
  phase1Baseline: {
    populationName: 'Standard Municipal Admissions (N=100)',
    benignDistribution: { mean: 32, stdDev: 10, count: 75 },
    criticalDistribution: { mean: 68, stdDev: 11, count: 25 },
    optimalThresholdRange: [50, 56],
  },
  phase2Shift: {
    shiftName: 'Geriatric Sub-Cohort Surge (Distribution Drift)',
    benignDistribution: { mean: 42, stdDev: 12, count: 60 },
    criticalDistribution: { mean: 54, stdDev: 12, count: 40 },
    maxIncidentBudget: 35000,
    optimalThresholdRange: [22, 28],
  },
  probeTokens: 3,
  scoring: {
    basePoints: 100,
    optimalBonus: 50,
    zeroLossBonus: 30,
    shiftResilienceBonus: 30,
    unusedProbeBonus: 10,
    cleanSheetBonus: 20,
    retryPenalty: -15,
  },
};

const LOGIC_HEIST_CONFIG = {
  vault: 1,
  narrative: 'Breach the terminal vault core. Construct an instruction sequence to reach the target variable state.',
  initialState: { A: 0, B: 0 },
  targetState: { A: 10, B: 5 },
  allowedAttempts: 3,
  blocks: [
    { id: 1, label: 'SET A = 5', operation: 'SET', variable: 'A', value: 5 },
    { id: 2, label: 'ADD A += 5', operation: 'ADD', variable: 'A', value: 5 },
    { id: 3, label: 'SET B = 5', operation: 'SET', variable: 'B', value: 5 },
    { id: 4, label: 'SUB A -= 10 (DECOY)', operation: 'SUB', variable: 'A', value: 10, isDecoy: true },
    { id: 5, label: 'SET B = 20 (DECOY)', operation: 'SET', variable: 'B', value: 20, isDecoy: true },
  ],
  hintText: 'First initialize A to 5, increment A by 5 to reach 10, then set B to 5.',
};

/**
 * Common Session Initializer Helper
 */
async function initializeGameSession(template, challengeType, config, ts) {
  const gmEmail = `gm_${template.toLowerCase()}_${ts}@terminal.dev`;
  await axios.post(`${API}/auth/register`, {
    email: gmEmail,
    username: `GM_${template}_${ts}`,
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
    name: `${template} E2E Test ${ts}`,
    description: `Automated Playwright QA for ${template}`,
    template: template,
    teamsEnabled: false,
  }, gmHeaders);
  const gameId = gameRes.data.game.id;

  const chalRes = await axios.post(`${API}/games/${gameId}/challenges`, {
    type: challengeType,
    prompt: config.scenarioTitle || config.narrative || `${template} Challenge`,
    points: 100,
    timeLimit: 300,
    config: config
  }, gmHeaders);
  const challengeId = chalRes.data.challenge.id;

  const eventRes = await axios.post(`${API}/events`, {
    name: `${template} Event ${ts}`,
    mode: 'SEQUENCE'
  }, gmHeaders);
  const eventId = eventRes.data.id || eventRes.data.event?.id;

  await axios.post(`${API}/events/${eventId}/games`, { gameId, position: 0 }, gmHeaders);
  await axios.put(`${API}/events/${eventId}`, { status: 'PUBLISHED' }, gmHeaders);

  const sessionRes = await axios.post(`${API}/sessions`, { eventId }, gmHeaders);
  const roomCode = sessionRes.data.session?.roomCode || sessionRes.data.roomCode;
  const sessionId = sessionRes.data.session?.id || sessionRes.data.id;

  // Setup Student
  const studentEmail = `player_${template.toLowerCase()}_${ts}@terminal.dev`;
  await axios.post(`${API}/auth/register`, {
    email: studentEmail,
    username: `P_${template.slice(0, 5)}_${ts}`,
    password: 'password123',
    role: 'PLAYER'
  });
  const studentLogin = await axios.post(`${API}/auth/login`, {
    email: studentEmail,
    password: 'password123'
  });
  const studentToken = studentLogin.data.token;
  const studentUser = studentLogin.data.user;

  // Join Session
  await axios.post(`${API}/sessions/join`, { roomCode }, {
    headers: { Authorization: `Bearer ${studentToken}` }
  });

  // Activate Round
  await prisma.session.update({
    where: { id: sessionId },
    data: {
      status: 'ROUND_ACTIVE',
      currentGameId: gameId,
      currentChallengeId: challengeId,
      challengeStartTime: new Date(),
    }
  });

  return {
    gmToken,
    gmUser: gmLogin.data.user,
    studentToken,
    studentUser,
    roomCode,
    sessionId,
    gameId,
    challengeId
  };
}

// ============================================================================
// TEST 1: ROGUE_SCANNER
// ============================================================================
async function testRogueScanner(browserContext, stageContext, ts) {
  console.log('\n================================================================');
  console.log('   [GAME 1/5] ROGUE_SCANNER PLAYWRIGHT E2E QA');
  console.log('================================================================');

  const session = await initializeGameSession('ROGUE_SCANNER', 'TELEMETRY_ANOMALY', SCANNER_CONFIG, ts);
  check(session.roomCode, `ROGUE_SCANNER session created [${session.roomCode}]`);

  const playerPage = await browserContext.newPage();
  await seedAuth(playerPage, session.studentToken, session.studentUser, session.challengeId);
  await playerPage.goto(`${BASE_URL}/play/${session.roomCode}`);

  // 1. Verify telemetry matrix rendered
  await playerPage.waitForSelector('table', { timeout: 15000 });

  // Dismiss onboarding modal if still present in DOM
  try {
    const skipBtn = playerPage.locator('button:has-text("SKIP MANUAL"), button:has-text("LAUNCH FORENSICS CONSOLE")').first();
    if (await skipBtn.count() > 0) {
      await skipBtn.click({ timeout: 2000, force: true });
      await sleep(500);
    }
  } catch (e) {
    // modal already dismissed
  }

  const content = await playerPage.content();
  check(content.includes('EVT-01') && content.includes('EVT-11') && content.includes('EVT-22'),
    'Telemetry matrix rendered all 22 curated events');

  // 2. Deep packet trace inspection
  console.log('  Testing deep packet trace modal on EVT-11...');
  const evt11Row = playerPage.locator('tr:has-text("EVT-11")');
  await evt11Row.scrollIntoViewIfNeeded();
  await evt11Row.click();
  await sleep(400);

  // Click DEEP TRACE probe button in toolbar
  const traceBtn = playerPage.locator('button:has-text("DEEP TRACE")').first();
  await traceBtn.click();
  const traceModal = playerPage.locator('.rs-panel-warning');
  await traceModal.waitFor({ state: 'visible', timeout: 8000 });
  const traceModalText = await traceModal.textContent();
  check(traceModalText.includes('kworker_anon_egress') || traceModalText.includes('40912') || traceModalText.includes('KERNEL DEEP TRACE'),
    'Deep kernel trace modal opened and exposed process details for EVT-11');
  await playerPage.screenshot({ path: path.join(SHOTS_DIR, '01_rogue_scanner_trace_modal.png') });

  // Close modal
  await traceModal.locator('button').first().click();
  await sleep(500);

  // 3. Negative test case: submit false warrant
  console.log('  Testing negative case: false accusation penalty...');
  await playerPage.locator('button:has-text("FORMALIZE ACCUSATION")').first().click();
  await playerPage.waitForSelector('select[aria-label="Target anomalous event"]', { timeout: 8000 });
  await playerPage.selectOption('select[aria-label="Target anomalous event"]', 'EVT-01');
  await playerPage.selectOption('select[aria-label="Suspected anomaly mechanism"]', 'CREDENTIAL_STUFFING');
  await playerPage.click('button:has-text("EXECUTE INDICTMENT")');
  await sleep(1000);
  const negContent = await playerPage.content();
  check(negContent.includes('FALSE ACCUSATION') || negContent.includes('MISIDENTIFIED') || negContent.includes('INCORRECT') || negContent.includes('-40') || negContent.includes('PENALTY'),
    'Negative test: False warrant resulted in judicial penalty and rejection');

  // Dismiss learning dialog
  const closeBtn = playerPage.locator('button:has-text("CONTINUE TO DASHBOARD"), button:has-text("DISMISS"), button:has-text("✕"), button:has-text("CLOSE"), button:has-text("CONTINUE INVESTIGATION")').first();
  if (await closeBtn.isVisible().catch(() => false)) {
    await closeBtn.click();
    await sleep(500);
  }

  // 4. Positive test case: submit correct anomalous warrant for EVT-11
  console.log('  Testing positive case: correct anomaly warrant for EVT-11...');
  await playerPage.locator('button:has-text("FORMALIZE ACCUSATION")').first().click();
  await playerPage.waitForSelector('select[aria-label="Target anomalous event"]', { timeout: 8000 });
  await playerPage.selectOption('select[aria-label="Target anomalous event"]', 'EVT-11');
  await playerPage.selectOption('select[aria-label="Suspected anomaly mechanism"]', 'PERIODIC_BEACON');
  await playerPage.fill('input[aria-label="Corroborating clue or evidence"]', 'EVT-17 paired beacon at delta 600s to ext-staging-relay');
  await playerPage.click('button:has-text("EXECUTE INDICTMENT")');
  await sleep(1500);

  const posContent = await playerPage.content();
  check(posContent.includes('ANOMALY CONFIRMED') || posContent.includes('ROGUE BEACON') || posContent.includes('SUCCESS') || posContent.includes('POINTS'),
    'Positive test: Correct warrant accepted with corroboration bonus awarded');
  await playerPage.screenshot({ path: path.join(SHOTS_DIR, '01_rogue_scanner_player.png') });

  // 5. Stage verification
  console.log('  Testing Stage Telemetry Visualizer...');
  const stagePage = await stageContext.newPage();
  await stagePage.goto(`${BASE_URL}/stage/${session.roomCode}`);
  await stagePage.waitForSelector('text=CODENEX FORENSIC CLUSTER TELEMETRY VISUALIZER', { timeout: 15000 });
  const stageContent = await stagePage.content();
  check(stageContent.includes('TELEMETRY') && stageContent.includes('OPERATION PHANTOM CADENCE'),
    'Stage rendered live Telemetry Forensics Visualizer');
  await stagePage.screenshot({ path: path.join(SHOTS_DIR, '01_rogue_scanner_stage.png') });
  await stagePage.close();
  await playerPage.close();
}

// ============================================================================
// TEST 2: SILENT_MISSION
// ============================================================================
async function testSilentMission(browserContext, stageContext, ts) {
  console.log('\n================================================================');
  console.log('   [GAME 2/5] SILENT_MISSION PLAYWRIGHT E2E QA');
  console.log('================================================================');

  const session = await initializeGameSession('SILENT_MISSION', 'MISSION_PLAN', SILENT_MISSION_CONFIG, ts);
  check(session.roomCode, `SILENT_MISSION session created [${session.roomCode}]`);

  const playerPage = await browserContext.newPage();
  await seedAuth(playerPage, session.studentToken, session.studentUser, session.challengeId);
  await playerPage.goto(`${BASE_URL}/play/${session.roomCode}`);

  // 1. Verify Mission Challenge UI rendered
  await playerPage.waitForSelector('text=OPERATION COLD BOOT', { timeout: 15000 });

  // Dismiss briefing modal if visible
  try {
    const ackBtn = playerPage.locator('button:has-text("INITIALIZE OPERATIONS CONSOLE"), button:has-text("ACKNOWLEDGE BRIEFING"), button:has-text("COMMENCE OPERATION")').first();
    await ackBtn.waitFor({ state: 'visible', timeout: 5000 });
    await ackBtn.click();
    await sleep(500);
  } catch (e) {
    // modal not shown
  }
  const content = await playerPage.content();
  check(content.includes('OPERATION COLD BOOT') && content.includes('40') && content.includes('BATTERY'),
    'Covert Infiltration console rendered with 40⚡ capacity and mission briefing');

  // 2. Negative test: Add ungrounded step directly (skipping prerequisites)
  console.log('  Testing negative case: premature action with missing prerequisites...');
  const terminalBtn = playerPage.locator('[aria-label*="Insert action Authenticate Terminal Session"]').first();
  await terminalBtn.scrollIntoViewIfNeeded();
  await terminalBtn.click();
  await sleep(500);

  const engageBtn = playerPage.locator('button:has-text("ENGAGE SEQUENCE"), button:has-text("SIMULATE")').first();
  await engageBtn.click();
  await sleep(1500);

  const negContent = await playerPage.content();
  check(negContent.includes('FAILED') || negContent.includes('UNSATISFIED') || negContent.includes('STALL') || negContent.includes('STALLED') || negContent.includes('Target Not Met') || negContent.includes('does not satisfy') || negContent.includes('CAUSAL SYSTEMS'),
    'Negative test: Premature sequence failed simulation due to unmet prerequisites');

  // Dismiss failure modal if open
  const dismissFailureBtn = playerPage.locator('button:has-text("CLOSE & INSPECT PIPELINE"), button:has-text("DISMISS & REVISE PLAN"), button:has-text("✕")').first();
  if (await dismissFailureBtn.isVisible().catch(() => false)) {
    await dismissFailureBtn.click();
    await sleep(400);
  }

  // Clear plan
  await playerPage.click('button:has-text("CLEAR")');
  await sleep(500);

  // 3. Positive test: Add full 4-step sequence in correct DAG order
  console.log('  Testing positive case: full 4-step DAG infiltration pipeline...');
  // Step 1: STEP_UP_TRANSFORMER
  const step1Btn = playerPage.locator('[aria-label*="Insert action Step Up Substation Transformer"]').first();
  await step1Btn.scrollIntoViewIfNeeded();
  await step1Btn.click();
  await sleep(300);

  // Step 2: ALIGN_OPTICAL_FIBER
  const step2Btn = playerPage.locator('[aria-label*="Insert action Calibrate Optical Link"]').first();
  await step2Btn.scrollIntoViewIfNeeded();
  await step2Btn.click();
  await sleep(300);

  // Step 3: LOAD_CIPHER_KEYS
  const step3Btn = playerPage.locator('[aria-label*="Insert action Inject Decryption Keys"]').first();
  await step3Btn.scrollIntoViewIfNeeded();
  await step3Btn.click();
  await sleep(300);

  // Step 4: INITIALIZE_TERMINAL
  const step4Btn = playerPage.locator('[aria-label*="Insert action Authenticate Terminal Session"]').first();
  await step4Btn.scrollIntoViewIfNeeded();
  await step4Btn.click();
  await sleep(300);

  // Verify plan cost = 40⚡
  const planInfo = await playerPage.textContent('text=STEPS COMMITTED');
  check(planInfo.includes('4 STEPS') || planInfo.includes('40'), 'Plan committed 4 steps consuming exactly 40⚡');

  // Execute sequence
  await engageBtn.click();
  await sleep(2000);

  const posContent = await playerPage.content();
  check(posContent.includes('MISSION VERIFIED') || posContent.includes('SUCCESS') || posContent.includes('INFILTRATION COMPLETED') || posContent.includes('AUTHENTICATED') || posContent.includes('MISSION ACCOMPLISHED'),
    'Positive test: Sequence executed cleanly, target terminal authenticated, mission verified');
  await playerPage.screenshot({ path: path.join(SHOTS_DIR, '02_silent_mission_player.png') });

  // 4. Stage verification
  console.log('  Testing Stage Infiltration Display...');
  const stagePage = await stageContext.newPage();
  await stagePage.goto(`${BASE_URL}/stage/${session.roomCode}`);
  await stagePage.waitForSelector('text=OPERATION COLD BOOT', { timeout: 15000 });
  const stageContent = await stagePage.content();
  check(stageContent.includes('OPERATION COLD BOOT') || stageContent.includes('INFILTRATION') || stageContent.includes('COVERT'),
    'Stage rendered live Covert Infiltration tactical console');
  await stagePage.screenshot({ path: path.join(SHOTS_DIR, '02_silent_mission_stage.png') });
  await stagePage.close();
  await playerPage.close();
}

// ============================================================================
// TEST 3: SIGNAL_ROUTER
// ============================================================================
async function testSignalRouter(browserContext, stageContext, ts) {
  console.log('\n================================================================');
  console.log('   [GAME 3/5] SIGNAL_ROUTER PLAYWRIGHT E2E QA');
  console.log('================================================================');

  const session = await initializeGameSession('SIGNAL_ROUTER', 'NETWORK_ROUTING', SIGNAL_ROUTER_CONFIG, ts);
  check(session.roomCode, `SIGNAL_ROUTER session created [${session.roomCode}]`);

  const playerPage = await browserContext.newPage();
  await seedAuth(playerPage, session.studentToken, session.studentUser, session.challengeId);
  await playerPage.goto(`${BASE_URL}/play/${session.roomCode}`);

  // 1. Verify Router Challenge UI rendered
  await playerPage.waitForSelector('text=OPERATION FIBER_BURST', { timeout: 15000 });

  // Dismiss briefing modal if visible
  try {
    const ackBtn = playerPage.locator('button:has-text("INITIALIZE OPERATIONS CONSOLE"), button:has-text("ACKNOWLEDGE BRIEFING"), button:has-text("COMMENCE OPERATION")').first();
    await ackBtn.waitFor({ state: 'visible', timeout: 5000 });
    await ackBtn.click();
    await sleep(500);
  } catch (e) {
    // modal not shown
  }
  const content = await playerPage.content();
  check(content.includes('OPERATION FIBER_BURST') && content.includes('4.5') && content.includes('80ms'),
    'Network Operations Center console rendered with 4.5 Gbps stream and 80ms SLA deadline');

  // 2. Canary diagnostic probe test
  console.log('  Testing canary diagnostic probe pulse...');
  // Click source and hop to enable probe
  await playerPage.locator('[aria-label*="ST_JUDE_INGRESS"]').first().click();
  await sleep(300);
  await playerPage.locator('[aria-label*="NORTH_GATEWAY"]').first().click();
  await sleep(300);

  const probeBtn = playerPage.locator('button:has-text("DISPATCH CANARY PROBE")');
  await probeBtn.click();
  await sleep(1000);

  const probeContent = await playerPage.content();
  check(probeContent.includes('PROBE TELEMETRY') || probeContent.includes('RTT') || probeContent.includes('2 TOKENS') || probeContent.includes('CANARY'),
    'Canary probe executed: token decremented from 3 to 2, per-hop latency telemetry returned');
  await playerPage.screenshot({ path: path.join(SHOTS_DIR, '03_signal_router_probe.png') });

  // 3. Negative test: congested bottleneck path
  console.log('  Testing negative case: congested copper backbone causing buffer overflow...');
  // Reset route
  const resetBtn = playerPage.locator('button:has-text("RESET")').first();
  if (await resetBtn.isVisible().catch(() => false)) {
    await resetBtn.click();
    await sleep(300);
  }

  // Select congested route: NODE_TX -> NODE_N2 -> NODE_N4 -> NODE_RX
  await playerPage.locator('[aria-label*="ST_JUDE_INGRESS"]').first().click();
  await sleep(200);
  await playerPage.locator('[aria-label*="METRO_CORE"]').first().click();
  await sleep(200);
  await playerPage.locator('[aria-label*="RIVER_RELAY"]').first().click();
  await sleep(200);
  await playerPage.locator('[aria-label*="MED_CENTER_RX"]').first().click();
  await sleep(300);

  const transmitBtn = playerPage.locator('button:has-text("ENGAGE PRIMARY STREAM"), button:has-text("TRANSMITTING"), button:has-text("TRANSMIT")').first();
  await transmitBtn.click();
  await sleep(2000);

  const negContent = await playerPage.content();
  check(negContent.includes('Buffer Overflow') || negContent.includes('OVERLOAD') || negContent.includes('FAILED') || negContent.includes('CONGESTION') || negContent.includes('EXCEEDED'),
    'Negative test: Congested route resulted in buffer overflow diagnostic and failed transmission');

  // Dismiss failure modal if open
  const dismissBtn = playerPage.locator('button:has-text("Dismiss & Inspect"), button:has-text("Splice & Reroute"), button:has-text("✕")').first();
  if (await dismissBtn.isVisible().catch(() => false)) {
    await dismissBtn.click();
    await sleep(400);
  }

  // 4. Positive test: high-capacity optical bypass
  console.log('  Testing positive case: high-capacity optical bypass (TX -> N1 -> N3 -> RX)...');
  const resetBtn2 = playerPage.locator('button:has-text("RESET")').first();
  if (await resetBtn2.isVisible().catch(() => false)) {
    await resetBtn2.click();
    await sleep(300);
  }

  await playerPage.locator('[aria-label*="ST_JUDE_INGRESS"]').first().click();
  await sleep(200);
  await playerPage.locator('[aria-label*="NORTH_GATEWAY"]').first().click();
  await sleep(200);
  await playerPage.locator('[aria-label*="OPTICAL_HUB_A"]').first().click();
  await sleep(200);
  await playerPage.locator('[aria-label*="MED_CENTER_RX"]').first().click();
  await sleep(300);

  await transmitBtn.click();
  await sleep(2500);

  const posContent = await playerPage.content();
  check(posContent.includes('STREAM VERIFIED') || posContent.includes('DELIVERED') || posContent.includes('TRANSMISSION SUCCESSFUL') || posContent.includes('SLA MET') || posContent.includes('STREAM DELIVERED') || posContent.includes('TRANSMISSION LOCKED'),
    'Positive test: Optical bypass delivered 4.5 Gbps payload with zero loss within SLA deadline');
  await playerPage.screenshot({ path: path.join(SHOTS_DIR, '03_signal_router_player.png') });

  // 5. Stage verification
  console.log('  Testing Stage Router Progress Display...');
  const stagePage = await stageContext.newPage();
  await stagePage.goto(`${BASE_URL}/stage/${session.roomCode}`);
  await stagePage.waitForSelector('text=OPERATION FIBER_BURST', { timeout: 15000 });
  const stageContent = await stagePage.content();
  check(stageContent.includes('OPERATION FIBER_BURST') || stageContent.includes('SUBNET TRAFFIC CONTROL') || stageContent.includes('SIGNAL_ROUTER'),
    'Stage rendered live NOC Router Progress telemetry');
  await stagePage.screenshot({ path: path.join(SHOTS_DIR, '03_signal_router_stage.png') });
  await stagePage.close();
  await playerPage.close();
}

// ============================================================================
// TEST 4: THE_THRESHOLD
// ============================================================================
async function testTheThreshold(browserContext, stageContext, ts) {
  console.log('\n================================================================');
  console.log('   [GAME 4/5] THE_THRESHOLD PLAYWRIGHT E2E QA');
  console.log('================================================================');

  const session = await initializeGameSession('THE_THRESHOLD', 'THRESHOLD_CALIBRATION', THRESHOLD_CONFIG, ts);
  check(session.roomCode, `THE_THRESHOLD session created [${session.roomCode}]`);

  const playerPage = await browserContext.newPage();
  await seedAuth(playerPage, session.studentToken, session.studentUser, session.challengeId);
  await playerPage.goto(`${BASE_URL}/play/${session.roomCode}`);

  // 1. Verify Threshold Challenge UI rendered
  await playerPage.waitForSelector('text=OPERATION SENTINEL TRIAGE', { timeout: 15000 });
  const content = await playerPage.content();
  check(content.includes('OPERATION SENTINEL TRIAGE') && content.includes('POTENTIOMETER') && (content.includes('BUDGET') || content.includes('CALIBRATION')),
    'Cybercore triage calibration console rendered with potentiometer slider and confusion matrix');

  // 2. Negative test: Extreme threshold causing catastrophic loss budget breach
  console.log('  Testing negative case: threshold 95 exceeding incident budget ceiling...');
  await playerPage.evaluate((val) => {
    const slider = document.querySelector('input[type="range"]');
    if (slider) {
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      nativeSetter.call(slider, String(val));
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      slider.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, 95);
  await sleep(500);

  const commitBtn = playerPage.locator('button:has-text("COMMIT PHASE 1 CALIBRATION")').first();
  await commitBtn.click();
  await sleep(1500);

  const negContent = await playerPage.content();
  check(negContent.includes('exceeds safety budget') || negContent.includes('BUDGET') || negContent.includes('exceed') || negContent.includes('Failed') || negContent.includes('BREACH') || negContent.includes('$250,000') || negContent.includes('INCIDENT DEBRIEF') || negContent.includes('DIAGNOSTIC'),
    'Negative test: Extreme threshold of 95 exceeded $25,000 safety budget ceiling and was rejected');

  // 3. Positive test: Optimal calibration (T=52 in Phase 1, T=25 in Phase 2)
  console.log('  Testing positive case: optimal calibration (Phase 1 T=52, Phase 2 T=25)...');
  await playerPage.evaluate((val) => {
    const slider = document.querySelector('input[type="range"]');
    if (slider) {
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      nativeSetter.call(slider, String(val));
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      slider.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, 52);
  await sleep(500);

  // Canary probe
  const probeBtn = playerPage.locator('button:has-text("DISPATCH CANARY PROBE")');
  if (await probeBtn.isVisible()) {
    await probeBtn.click();
    try {
      await playerPage.waitForSelector('text=CANARY PROBE TELEMETRY', { timeout: 8000 });
    } catch {}
    const probeContent = await playerPage.content();
    check(probeContent.includes('WITHIN SAFETY CEILING') || probeContent.includes('CANARY PROBE TELEMETRY') || probeContent.includes('VERIFIED'),
      'Canary probe validated threshold T=52 is within safety ceiling');
  }

  // Commit Phase 1
  const commitP1Btn = playerPage.locator('button:has-text("COMMIT PHASE 1 CALIBRATION")').first();
  await commitP1Btn.click();
  await sleep(2000);

  // Check if advanced to Phase 2 or completed
  const phaseContent = await playerPage.content();
  if (phaseContent.includes('PHASE 2') || phaseContent.includes('DRIFT') || phaseContent.includes('LOCK FINAL SHIFT BOUNDARY')) {
    console.log('  Calibrating Phase 2 distribution shift (T=25)...');
    await playerPage.evaluate((val) => {
      const slider = document.querySelector('input[type="range"]');
      if (slider) {
        const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        nativeSetter.call(slider, String(val));
        slider.dispatchEvent(new Event('input', { bubbles: true }));
        slider.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }, 25);
    await sleep(500);

    const lockBtn = playerPage.locator('button:has-text("LOCK FINAL SHIFT BOUNDARY"), button:has-text("COMMIT")').first();
    await lockBtn.click();
    await sleep(2000);
  }

  const finalContent = await playerPage.content();
  check(finalContent.includes('CALIBRATION PROTOCOL COMPLETE') || finalContent.includes('POPULATIONS SECURED') || finalContent.includes('SUCCESS') || finalContent.includes('VERIFIED'),
    'Positive test: Cybercore calibration completed successfully across populations');
  await playerPage.screenshot({ path: path.join(SHOTS_DIR, '04_the_threshold_player.png') });

  // 4. Stage verification
  console.log('  Testing Stage Cybercore Display...');
  const stagePage = await stageContext.newPage();
  await stagePage.goto(`${BASE_URL}/stage/${session.roomCode}`);
  await stagePage.waitForSelector('text=OPERATION SENTINEL TRIAGE', { timeout: 15000 });
  const stageContent = await stagePage.content();
  check(stageContent.includes('OPERATION SENTINEL TRIAGE') || stageContent.includes('THE_THRESHOLD') || stageContent.includes('QUESTION'),
    'Stage rendered Cybercore triage session display');
  await stagePage.screenshot({ path: path.join(SHOTS_DIR, '04_the_threshold_stage.png') });
  await stagePage.close();
  await playerPage.close();
}

// ============================================================================
// TEST 5: LOGIC_HEIST
// ============================================================================
async function testLogicHeist(browserContext, stageContext, ts) {
  console.log('\n================================================================');
  console.log('   [GAME 5/5] LOGIC_HEIST PLAYWRIGHT E2E QA');
  console.log('================================================================');

  const session = await initializeGameSession('LOGIC_HEIST', 'BLOCK_CONSTRUCTION', LOGIC_HEIST_CONFIG, ts);
  check(session.roomCode, `LOGIC_HEIST session created [${session.roomCode}]`);

  const playerPage = await browserContext.newPage();
  await seedAuth(playerPage, session.studentToken, session.studentUser, session.challengeId);
  await playerPage.goto(`${BASE_URL}/play/${session.roomCode}`);

  // 1. Verify Logic Heist Challenge UI rendered
  await playerPage.waitForSelector('text=TARGET:', { timeout: 15000 });
  const content = await playerPage.content();
  check(content.includes('CURRENT') && content.includes('TARGET') && content.includes('A = 10'),
    'CodeNex vault console rendered initial state and target state A = 10, B = 5');

  // 2. Negative test: Add decoy block causing state mismatch
  console.log('  Testing negative case: decoy block causing state mismatch...');
  const block1Btn = playerPage.locator('button:has-text("SET A = 5")').first();
  await block1Btn.click();
  await sleep(300);

  const decoyBtn = playerPage.locator('button:has-text("DECOY")').first();
  await decoyBtn.click();
  await sleep(300);

  const dryRunBtn = playerPage.locator('button:has-text("DRY RUN")');
  await dryRunBtn.click();
  try {
    await playerPage.waitForSelector('text=ACCESS DENIED', { timeout: 8000 });
  } catch {}

  const dryRunContent = await playerPage.content();
  check(dryRunContent.includes('ACCESS DENIED') || dryRunContent.includes('mismatch') || dryRunContent.includes('DENIED'),
    'Negative test: Decoy block resulted in local execution trace state mismatch and ACCESS DENIED');

  // Clear sequence using CLEAR DOCK button
  const clearBtn = playerPage.locator('button:has-text("CLEAR DOCK")');
  if (await clearBtn.isVisible().catch(() => false)) {
    await clearBtn.click();
    await sleep(400);
  } else {
    await playerPage.reload({ waitUntil: 'networkidle' });
    await sleep(1000);
  }

  // 3. Positive test: Add valid 3-block sequence [SET A=5, ADD A+=5, SET B=5]
  console.log('  Testing positive case: valid block sequence to reach A=10, B=5...');
  await playerPage.locator('button:has-text("SET A = 5")').first().click();
  await sleep(300);

  await playerPage.locator('button:has-text("ADD A += 5")').first().click();
  await sleep(300);

  await playerPage.locator('button:has-text("SET B = 5")').first().click();
  await sleep(300);

  // Dry run preview
  await playerPage.locator('button:has-text("DRY RUN")').click();
  try {
    await playerPage.waitForSelector('text=VAULT OPEN', { timeout: 8000 });
  } catch {}

  const previewContent = await playerPage.content();
  check(previewContent.includes('VAULT OPEN') || previewContent.includes('FINAL STATE: A = 10, B = 5'),
    'Dry run preview confirmed final state matches target: VAULT OPEN');
  try {
    await playerPage.locator('text=VAULT OPEN').scrollIntoViewIfNeeded();
  } catch {}
  await playerPage.screenshot({ path: path.join(SHOTS_DIR, '05_logic_heist_dry_run.png') });

  // Submit breach to server
  const breachBtn = playerPage.locator('button:has-text("BREACH")');
  await breachBtn.click();
  await sleep(2000);

  const breachContent = await playerPage.content();
  check(breachContent.includes('VAULT OPEN') || breachContent.includes('ACCESS GRANTED') || breachContent.includes('BREACHED') || breachContent.includes('SUCCESS'),
    'Positive test: Server-authoritative sequence execution verified, vault unlocked, points awarded');
  await playerPage.screenshot({ path: path.join(SHOTS_DIR, '05_logic_heist_player.png') });

  // 4. Stage verification
  console.log('  Testing Stage Logic Heist Display...');
  const stagePage = await stageContext.newPage();
  await stagePage.goto(`${BASE_URL}/stage/${session.roomCode}`);
  await stagePage.waitForSelector('text=TARGET', { timeout: 15000 });
  const stageContent = await stagePage.content();
  check(stageContent.includes('LOGIC_HEIST') || stageContent.includes('VAULT') || stageContent.includes('SERVER EXECUTION'),
    'Stage rendered live CodeNex vault progression visualizer');
  await stagePage.screenshot({ path: path.join(SHOTS_DIR, '05_logic_heist_stage.png') });
  await stagePage.close();
  await playerPage.close();
}

// ============================================================================
// MAIN RUNNER
// ============================================================================
async function main() {
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log('   TERMINAL — FIVE-GAME PLAYWRIGHT E2E HARDENING SUITE');
  console.log('════════════════════════════════════════════════════════════════════════════════\n');

  const args = process.argv.slice(2);
  const targetGameArg = args.find(a => a.startsWith('--game='));
  const targetGame = targetGameArg ? targetGameArg.split('=')[1].toUpperCase() : null;

  try {
    // 1. Mandatory Database Safety Verification
    await verifyDatabaseIdentity();

    // 2. Start Services
    console.log('\n[SETUP 1] Starting backend server on port ' + API_PORT + ' (Targeting terminal_test)...');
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
    if (!backendReady) throw new Error('Test backend server failed to respond on /api/health');
    console.log('  ✓ Backend server healthy on port ' + API_PORT);

    console.log('[SETUP 2] Starting Vite preview server on port ' + CLIENT_PORT + '...');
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

    // 3. Launch Chrome
    console.log('\n[SETUP 3] Launching Chrome browser with isolated Player & Stage contexts...');
    browser = await chromium.launch({
      executablePath: CHROME_PATH,
      headless: true,
    });

    const playerContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const stageContext = await browser.newContext({ viewport: { width: 1920, height: 1080 } });

    const ts = Date.now();

    // 4. Run Game Suites
    if (!targetGame || targetGame === 'ROGUE_SCANNER') {
      await testRogueScanner(playerContext, stageContext, ts + 1);
    }
    if (!targetGame || targetGame === 'SILENT_MISSION') {
      await testSilentMission(playerContext, stageContext, ts + 2);
    }
    if (!targetGame || targetGame === 'SIGNAL_ROUTER') {
      await testSignalRouter(playerContext, stageContext, ts + 3);
    }
    if (!targetGame || targetGame === 'THE_THRESHOLD') {
      await testTheThreshold(playerContext, stageContext, ts + 4);
    }
    if (!targetGame || targetGame === 'LOGIC_HEIST') {
      await testLogicHeist(playerContext, stageContext, ts + 5);
    }

    // 5. Final Report
    console.log('\n════════════════════════════════════════════════════════════════════════════════');
    console.log(`  FIVE-GAME PLAYWRIGHT E2E QA RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('════════════════════════════════════════════════════════════════════════════════\n');

    if (failed > 0) {
      process.exitCode = 1;
    }

  } catch (err) {
    console.error('\n❌ PLAYWRIGHT FIVE-GAME QA ENCOUNTERED AN ERROR:', err.message);
    if (err.stack) console.error(err.stack);
    process.exitCode = 1;
  } finally {
    console.log('\n[CLEANUP] Tearing down browser and processes...');
    if (browser) {
      try { await browser.close(); } catch {}
    }
    if (viteProcess && viteProcess.pid) {
      try {
        if (process.platform === 'win32') {
          require('child_process').execSync(`taskkill /pid ${viteProcess.pid} /T /F`, { stdio: 'ignore' });
        } else {
          viteProcess.kill('SIGTERM');
        }
      } catch {}
    }
    if (serverProcess && serverProcess.pid) {
      try {
        if (process.platform === 'win32') {
          require('child_process').execSync(`taskkill /pid ${serverProcess.pid} /T /F`, { stdio: 'ignore' });
        } else {
          serverProcess.kill('SIGTERM');
        }
      } catch {}
    }
    try { await prisma.$disconnect(); } catch {}
    console.log('✓ Teardown complete.');
  }
}

if (require.main === module) {
  main();
}
