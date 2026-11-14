#!/usr/bin/env node
/**
 * test_rogue_scanner_slice4.cjs
 *
 * Deterministic, zero-database-mutation test suite for ROGUE_SCANNER Slice 4:
 * Stage Telemetry Visualizer, Squad Telemetry, Investigation Activity Feed,
 * and Answer Secrecy Enforcement.
 *
 * ZERO DATABASE MUTATIONS — Safe to run in any environment.
 * Run: node tests/integration/test_rogue_scanner_slice4.cjs
 */

'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');

// Register ts-node if needed
try {
  require('../../server/node_modules/ts-node/register');
} catch (e) {
  try {
    require('ts-node/register');
  } catch (err) {
    // ignore
  }
}

let passed = 0;
let failed = 0;
const failures = [];

function it(description, fn) {
  try {
    fn();
    console.log(`  ✓ ${description}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${description}`);
    console.error(`    ${err.message}`);
    failed++;
    failures.push({ description, error: err.message });
  }
}

console.log('════════════════════════════════════════════════════════════════════════════════');
console.log('  TERMINAL — ROGUE_SCANNER Slice 4: Stage Telemetry Visualizer Test Suite');
console.log('════════════════════════════════════════════════════════════════════════════════\n');

// ─── PART 1: COMPONENT FILE & EXPORT INTEGRITY ────────────────────────────────
console.log('--- Part 1: Component File & Barrel Export Integrity ---');

const scannerDir = path.join(__dirname, '..', '..', 'client', 'src', 'components', 'scanner');
const requiredFiles = [
  'types.ts',
  'NetworkTopologyMap.tsx',
  'TelemetryStreamMatrix.tsx',
  'StageTelemetryVisualizer.tsx',
  'ScannerDebriefView.tsx',
  'index.ts',
];

requiredFiles.forEach(file => {
  it(`File exists: client/src/components/scanner/${file}`, () => {
    const fullPath = path.join(scannerDir, file);
    assert(fs.existsSync(fullPath), `Missing required file: ${file}`);
    const stat = fs.statSync(fullPath);
    assert(stat.size > 50, `File ${file} appears unexpectedly empty (${stat.size} bytes)`);
  });
});

it('Barrel index.ts exports all components and types cleanly', () => {
  const indexContent = fs.readFileSync(path.join(scannerDir, 'index.ts'), 'utf8');
  assert(indexContent.includes("export * from './types'"), 'index.ts must export types');
  assert(indexContent.includes("export * from './NetworkTopologyMap'"), 'index.ts must export NetworkTopologyMap');
  assert(indexContent.includes("export * from './TelemetryStreamMatrix'"), 'index.ts must export TelemetryStreamMatrix');
  assert(indexContent.includes("export * from './StageTelemetryVisualizer'"), 'index.ts must export StageTelemetryVisualizer');
  assert(indexContent.includes("export * from './ScannerDebriefView'"), 'index.ts must export ScannerDebriefView');
});

// ─── PART 2: STAGEPAGE INTEGRATION & ROUTING INTEGRITY ─────────────────────────
console.log('\n--- Part 2: StagePage Integration & Routing Integrity ---');

it('StagePage.tsx imports and mounts StageTelemetryVisualizer and ScannerDebriefView', () => {
  const stagePagePath = path.join(__dirname, '..', '..', 'client', 'src', 'pages', 'StagePage.tsx');
  const stagePageContent = fs.readFileSync(stagePagePath, 'utf8');

  assert(
    stagePageContent.includes("import { StageTelemetryVisualizer, ScannerDebriefView } from '../components/scanner'"),
    'StagePage.tsx must import StageTelemetryVisualizer and ScannerDebriefView from ../components/scanner'
  );

  assert(
    stagePageContent.includes("<StageTelemetryVisualizer"),
    'StagePage.tsx must render <StageTelemetryVisualizer'
  );

  assert(
    stagePageContent.includes("<ScannerDebriefView"),
    'StagePage.tsx must render <ScannerDebriefView'
  );
});

it('StagePage renders StageTelemetryVisualizer during active round and ScannerDebriefView upon review reveal', () => {
  const stagePagePath = path.join(__dirname, '..', '..', 'client', 'src', 'pages', 'StagePage.tsx');
  const stagePageContent = fs.readFileSync(stagePagePath, 'utf8');

  // Verify ROGUE_SCANNER condition in renderQuestion
  assert(
    stagePageContent.includes("if (currentGame?.template === 'ROGUE_SCANNER') {\n      return (\n        <StageTelemetryVisualizer"),
    'StagePage renderQuestion must return StageTelemetryVisualizer for ROGUE_SCANNER'
  );

  // Verify ROGUE_SCANNER condition in renderReviewMode
  assert(
    stagePageContent.includes("if (currentGame?.template === 'ROGUE_SCANNER' && isReviewRevealed) {\n      return <ScannerDebriefView sessionData={sessionData} />;"),
    'StagePage renderReviewMode must return ScannerDebriefView when isReviewRevealed is true'
  );
});

// ─── PART 3: DATA SANITIZATION & ANSWER SECRECY ──────────────────────────────
console.log('\n--- Part 3: Data Sanitization & Answer Secrecy Enforcement ---');

const { safeChallenge } = require('../../server/dist/services/sessionService');

const MOCK_RAW_CHALLENGE = {
  id: 'chal-scan-01',
  type: 'TELEMETRY_ANOMALY',
  prompt: 'Investigate AIERA cluster telemetry',
  points: 100,
  timeLimit: 600,
  config: {
    scenarioTitle: 'OPERATION PHANTOM CADENCE',
    missionBrief: 'Cluster forensics active',
    actionBudget: 15,
    anomalousEventIds: ['EVT-11', 'EVT-17'],
    anomalousEventId: 'EVT-11',
    anomalyMechanism: 'PERIODIC_BEACON',
    events: [
      { id: 'EVT-01', timestamp: '03:00:12', sourceNode: 'worker-01', targetNode: 'storage-gateway', protocol: 'HTTPS', payloadSizeMb: 1.2, latencyMs: 45, status: 'SUCCESS' },
      { id: 'EVT-08', timestamp: '03:08:30', sourceNode: 'backup-agent-01', targetNode: 'storage-gateway', protocol: 'GCS', payloadSizeMb: 92.4, latencyMs: 1850, status: 'SUCCESS', traceDetails: { processName: 'slurm-backup-daemon', verifiedSource: 'Cold Storage Archive Backup', notes: 'Routine backup' } },
      { id: 'EVT-11', timestamp: '03:12:00', sourceNode: 'worker-08', targetNode: 'ext-staging-relay', protocol: 'HTTPS', payloadSizeMb: 0.24, latencyMs: 42, status: 'SUCCESS', isRogue: true, traceDetails: { processName: 'kworker_anon_egress', verifiedSource: 'Orphaned daemon process spawn (PID 40912)', notes: 'Covert beacon' } },
      { id: 'EVT-17', timestamp: '03:22:00', sourceNode: 'worker-08', targetNode: 'ext-staging-relay', protocol: 'HTTPS', payloadSizeMb: 0.24, latencyMs: 44, status: 'SUCCESS', isRogue: true, traceDetails: { processName: 'kworker_anon_egress', verifiedSource: 'Orphaned daemon process spawn (PID 40912)', notes: 'Covert beacon' } },
    ]
  }
};

it('safeChallenge completely strips anomalousEventIds, anomalousEventId, and anomalyMechanism', () => {
  const sanitized = safeChallenge(MOCK_RAW_CHALLENGE);
  assert.strictEqual(sanitized.config.anomalousEventIds, undefined, 'anomalousEventIds must be stripped');
  assert.strictEqual(sanitized.config.anomalousEventId, undefined, 'anomalousEventId must be stripped');
  assert.strictEqual(sanitized.config.anomalyMechanism, undefined, 'anomalyMechanism must be stripped');
});

it('safeChallenge strips isRogue and traceDetails from all telemetry events', () => {
  const sanitized = safeChallenge(MOCK_RAW_CHALLENGE);
  const events = sanitized.config.events || [];
  assert.strictEqual(events.length, 4, 'Must retain all events');

  for (const evt of events) {
    assert.strictEqual(evt.isRogue, undefined, `Event ${evt.id} must not contain isRogue`);
    assert.strictEqual(evt.traceDetails, undefined, `Event ${evt.id} must not contain traceDetails`);
  }
});

it('Server probe summary sanitizer masks secret trace source and solution hints on public stage', () => {
  const sessionServiceContent = fs.readFileSync(
    path.join(__dirname, '..', '..', 'server', 'src', 'services', 'sessionService.ts'),
    'utf8'
  );

  // Check that sessionService sanitizes probe summaries before returning scannerProgress
  assert(
    sessionServiceContent.includes('sanitizeProbeSummary'),
    'sessionService.ts must implement sanitizeProbeSummary for scannerProgress'
  );
  assert(
    sessionServiceContent.includes('Audited telemetry event'),
    'sessionService.ts must use safe summary for audited false positives'
  );
  assert(
    sessionServiceContent.includes('Deep kernel trace executed on'),
    'sessionService.ts must use safe summary for deep traces'
  );
  assert(
    sessionServiceContent.includes('Multi-event cadence correlation analysis'),
    'sessionService.ts must use safe summary for pattern overlays'
  );
});

it('activeAnalysts in scannerProgress does not leak private hypothesis before review reveal', () => {
  const sessionServiceContent = fs.readFileSync(
    path.join(__dirname, '..', '..', 'server', 'src', 'services', 'sessionService.ts'),
    'utf8'
  );

  // Verify that hypothesis is only included when isReviewRevealed is true
  assert(
    sessionServiceContent.includes('(isReviewRevealed ? { hypothesis: meta.activeHypothesis } : {})'),
    'hypothesis must only be exposed on public stage if isReviewRevealed is true'
  );

  // Regression check: SET_HYPOTHESIS probe target must not leak hypothesis text in recentProbes
  assert(
    sessionServiceContent.includes("const safeTarget = (p.action === 'SET_HYPOTHESIS' && !isReviewRevealed) ? undefined : p.target;"),
    'SET_HYPOTHESIS probe target must be masked in recentProbes before review reveal'
  );
});

it('squadProgress in scannerProgress contains only authorized aggregate stats', () => {
  const sessionServiceContent = fs.readFileSync(
    path.join(__dirname, '..', '..', 'server', 'src', 'services', 'sessionService.ts'),
    'utf8'
  );

  assert(
    sessionServiceContent.includes('const squadProgress = teamRoster.teams.map('),
    'sessionService.ts must aggregate squadProgress for teams'
  );
  assert(
    sessionServiceContent.includes('probesCount: probes.length'),
    'squadProgress must include probesCount'
  );
  assert(
    sessionServiceContent.includes('clearedFalsePositivesCount: cleared'),
    'squadProgress must include clearedFalsePositivesCount'
  );
});

// ─── PART 4: EVALUATE SCANNER PROBE VALIDATOR CONTRACTS ───────────────────────
console.log('\n--- Part 4: Validator Pure Engine Contracts ---');

const { Validator: V } = require('../../server/dist/engine/Validator');

const MOCK_CONFIG = {
  actionBudget: 15,
  events: MOCK_RAW_CHALLENGE.config.events,
  anomalousEventIds: ['EVT-11', 'EVT-17'],
  anomalyMechanism: 'PERIODIC_BEACON',
};

const INITIAL_STATE = {
  actionTokensRemaining: 15,
  tokensUsed: 0,
  unlockedTraces: [],
  unlockedHints: [],
  activeHypothesis: null,
  overlayHistory: [],
  clearedFalsePositives: [],
  probeLog: [],
};

it('Validator accepts valid SCAN_BASELINE and deducts 1 token', () => {
  const res = V.evaluateScannerProbe(MOCK_CONFIG, INITIAL_STATE, {
    action: 'SCAN_BASELINE',
    actorName: 'AlphaLeader',
  });

  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.updatedState.actionTokensRemaining, 14);
  assert.strictEqual(res.updatedState.tokensUsed, 1);
  assert.strictEqual(res.updatedState.probeLog.length, 1);
  assert.strictEqual(res.updatedState.probeLog[0].action, 'SCAN_BASELINE');
});

it('Validator rejects duplicate SCAN_BASELINE request', () => {
  const stateWithBaseline = {
    ...INITIAL_STATE,
    actionTokensRemaining: 14,
    tokensUsed: 1,
    probeLog: [{ action: 'SCAN_BASELINE', target: 'ALL_PROTOCOLS' }],
  };

  const res = V.evaluateScannerProbe(MOCK_CONFIG, stateWithBaseline, {
    action: 'SCAN_BASELINE',
  });

  assert.strictEqual(res.valid, false);
  assert(res.error.includes('Duplicate probe'), `Expected duplicate probe error, got: ${res.error}`);
});

it('Validator evaluates DEEP_TRACE and clears false positive on EVT-08', () => {
  const res = V.evaluateScannerProbe(MOCK_CONFIG, INITIAL_STATE, {
    action: 'DEEP_TRACE',
    eventId: 'EVT-08',
    actorName: 'BravoAnalyst',
  });

  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.updatedState.actionTokensRemaining, 13); // DEEP_TRACE costs 2 tokens
  assert.strictEqual(res.updatedState.tokensUsed, 2);
  assert(res.updatedState.unlockedTraces.includes('EVT-08'), 'EVT-08 trace unlocked');
  assert(res.updatedState.clearedFalsePositives.includes('EVT-08'), 'EVT-08 marked as cleared false positive');
  assert.strictEqual(res.actionResult.isClearedFalsePositive, true);
  assert.strictEqual(res.actionResult.isRogueEvent, false);
});

it('Validator evaluates PATTERN_OVERLAY on rogue pair EVT-11 and EVT-17', () => {
  const res = V.evaluateScannerProbe(MOCK_CONFIG, INITIAL_STATE, {
    action: 'PATTERN_OVERLAY',
    eventIds: ['EVT-11', 'EVT-17'],
    actorName: 'AlphaSpecialist',
  });

  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.updatedState.actionTokensRemaining, 13); // PATTERN_OVERLAY costs 2 tokens
  assert.strictEqual(res.actionResult.correlationDetected, true);
  assert.strictEqual(res.actionResult.isMechanicalCadence, true);
  assert.strictEqual(res.actionResult.hasIdenticalPayload, true);
  assert.strictEqual(res.actionResult.hasSharedUnmappedTarget, true);
});

it('Validator strictly rejects negative token costs injection attempt', () => {
  const res = V.evaluateScannerProbe(MOCK_CONFIG, INITIAL_STATE, {
    action: 'DEEP_TRACE',
    eventId: 'EVT-11',
    cost: -10, // Tampering attempt
  });

  assert.strictEqual(res.valid, false);
  assert(res.error.includes('Negative token costs are forbidden'));
});

it('Validator rejects probe execution when token budget is exhausted', () => {
  const exhaustedState = {
    ...INITIAL_STATE,
    actionTokensRemaining: 1, // Only 1 token left, DEEP_TRACE requires 2
  };

  const res = V.evaluateScannerProbe(MOCK_CONFIG, exhaustedState, {
    action: 'DEEP_TRACE',
    eventId: 'EVT-08',
  });

  assert.strictEqual(res.valid, false);
  assert(res.error.includes('budget exhausted'));
});

it('Validator sets hypothesis at 0 token cost', () => {
  const res = V.evaluateScannerProbe(MOCK_CONFIG, INITIAL_STATE, {
    action: 'SET_HYPOTHESIS',
    hypothesis: 'EVT-11 shows periodic beacon behavior',
  });

  assert.strictEqual(res.valid, true);
  assert.strictEqual(res.updatedState.actionTokensRemaining, 15); // 0 cost
  assert.strictEqual(res.updatedState.activeHypothesis, 'EVT-11 shows periodic beacon behavior');
});

// ─── PART 5: FRONTEND VISUALIZER RESILIENCE & POLISH CONTRACTS ────────────────
console.log('\n--- Part 5: Stage Visualizer UX & Accessibility ---');

it('StageTelemetryVisualizer handles empty or undefined scannerProgress gracefully', () => {
  const visualizerContent = fs.readFileSync(
    path.join(scannerDir, 'StageTelemetryVisualizer.tsx'),
    'utf8'
  );

  assert(
    visualizerContent.includes('const sp: ScannerProgressData = sessionData.scannerProgress ||'),
    'Visualizer must provide defensive defaults for scannerProgress'
  );
  assert(
    visualizerContent.includes('AWAITING FIRST TELEMETRY PROBE DISPATCH...'),
    'Visualizer must provide clean empty state for probe activity feed'
  );
});

it('StageTelemetryVisualizer handles disconnected state with clear warning badge', () => {
  const visualizerContent = fs.readFileSync(
    path.join(scannerDir, 'StageTelemetryVisualizer.tsx'),
    'utf8'
  );

  assert(
    visualizerContent.includes('RECONNECTING TELEMETRY...'),
    'Visualizer must render explicit reconnection indicator when connected is false'
  );
  assert(
    visualizerContent.includes('LIVE TELEMETRY STREAM ONLINE'),
    'Visualizer must render online status when connected is true'
  );
});

it('NetworkTopologyMap supports prefers-reduced-motion for accessibility', () => {
  const topologyContent = fs.readFileSync(
    path.join(scannerDir, 'NetworkTopologyMap.tsx'),
    'utf8'
  );

  assert(
    topologyContent.includes('prefers-reduced-motion'),
    'NetworkTopologyMap must query prefers-reduced-motion'
  );
  assert(
    topologyContent.includes('!prefersReducedMotion'),
    'NetworkTopologyMap must gate animated packet motion on prefersReducedMotion'
  );
});

it('NetworkTopologyMap displays non-color-only status badges for accessibility', () => {
  const topologyContent = fs.readFileSync(
    path.join(scannerDir, 'NetworkTopologyMap.tsx'),
    'utf8'
  );

  assert(
    topologyContent.includes('AUDIT'),
    'Audited nodes must feature textual AUDIT indicator'
  );
  assert(
    topologyContent.includes('AUDITED // BENIGN'),
    'Node drawer must feature explicit text label AUDITED // BENIGN'
  );
});

it('TelemetryStreamMatrix provides protocol filters and audit status filters', () => {
  const matrixContent = fs.readFileSync(
    path.join(scannerDir, 'TelemetryStreamMatrix.tsx'),
    'utf8'
  );

  assert(
    matrixContent.includes("['ALL', 'HTTPS', 'GCS', 'GRPC', 'WEBSOCKET', 'DB_SYNC']"),
    'Matrix must provide protocol filter buttons'
  );
  assert(
    matrixContent.includes('AUDITED // BENIGN'),
    'Matrix must indicate cleared false-positives with AUDITED // BENIGN badge'
  );
});

it('ScannerDebriefView presents authoritative debrief without leaking secrets prematurely', () => {
  const debriefContent = fs.readFileSync(
    path.join(scannerDir, 'ScannerDebriefView.tsx'),
    'utf8'
  );

  assert(
    debriefContent.includes('ROGUE BEACON IDENTIFIED') && debriefContent.includes('EVT-11') && debriefContent.includes('EVT-17'),
    'Debrief must explain the rogue pair upon authorized reveal'
  );
  assert(
    debriefContent.includes('600.00s CLOCKWORK INTERVAL'),
    'Debrief must explain the 600s interval'
  );
  assert(
    debriefContent.includes('kworker_anon_egress'),
    'Debrief must explain the kernel trace process'
  );
  assert(
    debriefContent.includes('BENIGN FALSE POSITIVES CLEARED'),
    'Debrief must explain benign false positive noise'
  );
});

// ─── SUMMARY ──────────────────────────────────────────────────────────────────
console.log('\n════════════════════════════════════════════════════════════════════════════════');
console.log(`  ROGUE_SCANNER Slice 4 Verification: ${passed} PASSED, ${failed} FAILED`);
console.log('════════════════════════════════════════════════════════════════════════════════\n');

if (failed > 0) {
  console.error('Failure Details:');
  failures.forEach(f => {
    console.error(`- ${f.description}: ${f.error}`);
  });
  process.exit(1);
} else {
  console.log('✓ All 19 Stage Telemetry Visualizer & Polish unit/contract tests passed cleanly!');
  process.exit(0);
}
