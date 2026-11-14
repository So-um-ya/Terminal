#!/usr/bin/env node
/**
 * scripts/test_witness_validators.cjs
 *
 * Stage 1 pure-logic unit tests for THE WITNESS validator functions.
 * No database connection required — all validators are stateless.
 *
 * Run: node scripts/test_witness_validators.cjs
 */

'use strict';

const { Validator: V } = require('../server/dist/engine');

// ─── Minimal assertion helper ─────────────────────────────────────────────────
let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  ✓ ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label}`);
    failed++;
  }
}

function assertEq(actual, expected, label) {
  if (actual === expected) {
    console.log(`  ✓ ${label}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${label} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    failed++;
  }
}

// ─── Canonical config fixtures ────────────────────────────────────────────────

const TF_CONFIG = {
  canonicalOrder: ['CARD-R1-01','CARD-R1-02','CARD-R1-03','CARD-R1-04','CARD-R1-05','CARD-R1-06','CARD-R1-07','CARD-R1-08'],
  simultaneousPair: ['CARD-R1-04','CARD-R1-05'],
  contradictoryCardId: 'CARD-R1-04',
  contradictionReasonKey: 'CLEARANCE_MISMATCH',
};

const LP_CONFIG = {
  statementAnswerKey: {
    'ST-01': 'VERIFIED_TRUE',
    'ST-02': 'VERIFIED_TRUE',
    'ST-03': 'VERIFIED_TRUE',
    'ST-04': 'FALSE',
    'ST-05': 'VERIFIED_TRUE',
    'ST-06': 'UNVERIFIED',
    'ST-07': 'UNVERIFIED',
  },
  perjuredStatementId: 'ST-04',
  perjuryContradictingFactId: 'FACT-D',
};

const BB_CONFIG = {
  correctHypothesisId: 'HYPOTHESIS-2',
  correctOperativeId:  'SUSPECT-04',
  experimentTokenBudget: 5,
};

const CR_CONFIG = {
  requiredEdges: [
    { from: 'NODE-01', to: 'NODE-02' },
    { from: 'NODE-01', to: 'NODE-05' },
    { from: 'NODE-02', to: 'NODE-03' },
    { from: 'NODE-03', to: 'NODE-04' },
    { from: 'NODE-04', to: 'NODE-06' },
    { from: 'NODE-05', to: 'NODE-06' },
    { from: 'NODE-06', to: 'NODE-07' },
  ],
  distractorNodeIds: ['NODE-D1','NODE-D2','NODE-D3'],
};

const PA_CONFIG = {
  correctCulpritId: 'SUSPECT-04',
  pillarAnswerKey: {
    'MEANS':       'PILLAR-MEANS',
    'MOTIVE':      'PILLAR-MOTIVE',
    'OPPORTUNITY': 'PILLAR-OPPORTUNITY',
    'MECHANISM':   'PILLAR-MECHANISM',
  },
};


// ═════════════════════════════════════════════════════════════════════════════
// ROUND 1: validateTimeFracture
// ═════════════════════════════════════════════════════════════════════════════
console.log('\n[Round 1] validateTimeFracture');

// Canonical order: 01 02 03 04 05 06 07 08 (pair in original order)
const r1Canonical = V.validateTimeFracture(TF_CONFIG, {
  orderedCardIds: ['CARD-R1-01','CARD-R1-02','CARD-R1-03','CARD-R1-04','CARD-R1-05','CARD-R1-06','CARD-R1-07','CARD-R1-08'],
  contradictoryCardId: 'CARD-R1-04',
  contradictionReasonKey: 'CLEARANCE_MISMATCH',
});
assert(r1Canonical.isCorrect, 'Canonical ordering + correct contradiction → isCorrect');
assertEq(r1Canonical.scoreModifier, 100, 'Canonical full marks = 100');

// Simultaneous pair swapped: 01 02 03 05 04 06 07 08 — still valid
const r1Swapped = V.validateTimeFracture(TF_CONFIG, {
  orderedCardIds: ['CARD-R1-01','CARD-R1-02','CARD-R1-03','CARD-R1-05','CARD-R1-04','CARD-R1-06','CARD-R1-07','CARD-R1-08'],
  contradictoryCardId: 'CARD-R1-04',
  contradictionReasonKey: 'CLEARANCE_MISMATCH',
});
assert(r1Swapped.isCorrect, 'Simultaneous pair in reversed order → still valid timeline');
assertEq(r1Swapped.scoreModifier, 100, 'Reversed simultaneous pair full marks = 100');

// Wrong card order (08 before 07)
const r1WrongOrder = V.validateTimeFracture(TF_CONFIG, {
  orderedCardIds: ['CARD-R1-01','CARD-R1-02','CARD-R1-03','CARD-R1-04','CARD-R1-05','CARD-R1-06','CARD-R1-08','CARD-R1-07'],
  contradictoryCardId: 'CARD-R1-04',
  contradictionReasonKey: 'CLEARANCE_MISMATCH',
});
assert(!r1WrongOrder.isCorrect, 'Misordered cards (08 before 07) → not correct');
assert(!r1WrongOrder.timelineCorrect, 'Timeline flag = false for wrong order');
assertEq(r1WrongOrder.scoreModifier, 50, 'Wrong order but correct contradiction → 50 pts');

// Wrong contradiction card
const r1WrongContra = V.validateTimeFracture(TF_CONFIG, {
  orderedCardIds: ['CARD-R1-01','CARD-R1-02','CARD-R1-03','CARD-R1-04','CARD-R1-05','CARD-R1-06','CARD-R1-07','CARD-R1-08'],
  contradictoryCardId: 'CARD-R1-07',
  contradictionReasonKey: 'CLEARANCE_MISMATCH',
});
assert(!r1WrongContra.isCorrect, 'Wrong contradiction card → not correct');
assert(!r1WrongContra.contradictionCorrect, 'contradictionCorrect = false for wrong card');
assertEq(r1WrongContra.scoreModifier, 50, 'Correct order but wrong contradiction → 50 pts');

// Wrong reason key
const r1WrongReason = V.validateTimeFracture(TF_CONFIG, {
  orderedCardIds: ['CARD-R1-01','CARD-R1-02','CARD-R1-03','CARD-R1-04','CARD-R1-05','CARD-R1-06','CARD-R1-07','CARD-R1-08'],
  contradictoryCardId: 'CARD-R1-04',
  contradictionReasonKey: 'TIMESTAMP_ANOMALY',
});
assert(!r1WrongReason.isCorrect, 'Wrong reason key → not correct');
assertEq(r1WrongReason.scoreModifier, 50, 'Correct order, right card, wrong reason → 50 pts');

// Duplicate card IDs
const r1Dup = V.validateTimeFracture(TF_CONFIG, {
  orderedCardIds: ['CARD-R1-01','CARD-R1-01','CARD-R1-03','CARD-R1-04','CARD-R1-05','CARD-R1-06','CARD-R1-07','CARD-R1-08'],
  contradictoryCardId: 'CARD-R1-04',
  contradictionReasonKey: 'CLEARANCE_MISMATCH',
});
assert(!r1Dup.isCorrect, 'Duplicate card IDs → rejected');

// Wrong length
const r1Short = V.validateTimeFracture(TF_CONFIG, {
  orderedCardIds: ['CARD-R1-01','CARD-R1-02'],
  contradictoryCardId: 'CARD-R1-04',
  contradictionReasonKey: 'CLEARANCE_MISMATCH',
});
assert(!r1Short.isCorrect, 'Too few cards → rejected');

// Null / missing
const r1Null = V.validateTimeFracture(null, null);
assert(!r1Null.isCorrect, 'Null config/answer → rejected gracefully');


// ═════════════════════════════════════════════════════════════════════════════
// ROUND 2: validateLiarProtocol
// ═════════════════════════════════════════════════════════════════════════════
console.log('\n[Round 2] validateLiarProtocol');

const r2AllCorrect = V.validateLiarProtocol(LP_CONFIG, {
  statementTags: {
    'ST-01': 'VERIFIED_TRUE',
    'ST-02': 'VERIFIED_TRUE',
    'ST-03': 'VERIFIED_TRUE',
    'ST-04': 'FALSE',
    'ST-05': 'VERIFIED_TRUE',
    'ST-06': 'UNVERIFIED',
    'ST-07': 'UNVERIFIED',
  },
  perjuredStatementId: 'ST-04',
  contradictingFactId: 'FACT-D',
});
assert(r2AllCorrect.isCorrect, 'All correct tags + correct perjury → isCorrect');
assertEq(r2AllCorrect.scoreModifier, 100, 'Full marks = 100');
// Tagging: 6 normal × 8 = 48 + ST-04 × 12 = 60; perjury = 40; total = 100
assertEq(r2AllCorrect.taggingScore, 60, 'Tagging score = 60');
assert(r2AllCorrect.perjuryCorrect, 'perjuryCorrect = true');

// Wrong tag on ST-04 (tagged as UNVERIFIED instead of FALSE)
const r2WrongST04 = V.validateLiarProtocol(LP_CONFIG, {
  statementTags: {
    'ST-01': 'VERIFIED_TRUE',
    'ST-02': 'VERIFIED_TRUE',
    'ST-03': 'VERIFIED_TRUE',
    'ST-04': 'UNVERIFIED',
    'ST-05': 'VERIFIED_TRUE',
    'ST-06': 'UNVERIFIED',
    'ST-07': 'UNVERIFIED',
  },
  perjuredStatementId: 'ST-04',
  contradictingFactId: 'FACT-D',
});
assert(!r2WrongST04.isCorrect, 'Wrong tag on ST-04 → not fully correct');
// 6 normal correct × 8 = 48; ST-04 wrong = 0; perjury still correct = 40
assertEq(r2WrongST04.taggingScore, 48, 'Tagging score = 48 when ST-04 wrong');
assertEq(r2WrongST04.scoreModifier, 88, 'Score = 48 + 40 = 88 pts when ST-04 tag wrong');

// Wrong perjured statement (ST-03 instead of ST-04)
const r2WrongPerjury = V.validateLiarProtocol(LP_CONFIG, {
  statementTags: {
    'ST-01': 'VERIFIED_TRUE',
    'ST-02': 'VERIFIED_TRUE',
    'ST-03': 'VERIFIED_TRUE',
    'ST-04': 'FALSE',
    'ST-05': 'VERIFIED_TRUE',
    'ST-06': 'UNVERIFIED',
    'ST-07': 'UNVERIFIED',
  },
  perjuredStatementId: 'ST-03',
  contradictingFactId: 'FACT-D',
});
assert(!r2WrongPerjury.isCorrect, 'Wrong perjured statement → not correct');
assert(!r2WrongPerjury.perjuryCorrect, 'perjuryCorrect = false');
assertEq(r2WrongPerjury.scoreModifier, 60, 'Wrong perjury ID → 60 pts (tags only)');

// Wrong contradicting fact ID
const r2WrongFact = V.validateLiarProtocol(LP_CONFIG, {
  statementTags: {
    'ST-01': 'VERIFIED_TRUE',
    'ST-02': 'VERIFIED_TRUE',
    'ST-03': 'VERIFIED_TRUE',
    'ST-04': 'FALSE',
    'ST-05': 'VERIFIED_TRUE',
    'ST-06': 'UNVERIFIED',
    'ST-07': 'UNVERIFIED',
  },
  perjuredStatementId: 'ST-04',
  contradictingFactId: 'FACT-A',  // wrong fact
});
assert(!r2WrongFact.perjuryCorrect, 'Wrong fact ID → perjuryCorrect = false');

// Tag normalisation: 'FALSE (LIE)' should be accepted
const r2LieNorm = V.validateLiarProtocol(LP_CONFIG, {
  statementTags: {
    'ST-01': 'VERIFIED_TRUE',
    'ST-02': 'VERIFIED_TRUE',
    'ST-03': 'VERIFIED_TRUE',
    'ST-04': 'FALSE (LIE)',
    'ST-05': 'VERIFIED_TRUE',
    'ST-06': 'UNVERIFIED (PLAUSIBLE)',
    'ST-07': 'UNVERIFIED',
  },
  perjuredStatementId: 'ST-04',
  contradictingFactId: 'FACT-D',
});
assert(r2LieNorm.isCorrect, '"FALSE (LIE)" normalizes correctly → isCorrect');

// Null guard
const r2Null = V.validateLiarProtocol(null, null);
assert(!r2Null.isCorrect, 'Null config/answer → rejected gracefully');


// ═════════════════════════════════════════════════════════════════════════════
// ROUND 3: evaluateGatewayProbe (all 5 approved probes)
// ═════════════════════════════════════════════════════════════════════════════
console.log('\n[Round 3] evaluateGatewayProbe — five approved probes');

// PROBE-01: ALPHA / SSH_TUNNEL / CORE_ADMIN / LEVEL_4 → DENIED (protocol filter)
const p1 = V.evaluateGatewayProbe({ originSubnet: 'VLAN-ALPHA', protocol: 'SSH_TUNNEL', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' });
assertEq(p1.verdict, 'DENIED', 'PROBE-01: ALPHA + SSH + CORE_ADMIN + L4 → DENIED');
assertEq(p1.statusCode, 'DENIED: GATEWAY_PROTOCOL_FILTER', 'PROBE-01: status code');

// PROBE-02: ALPHA / GRPC_TLS / CORE_ADMIN / LEVEL_3 → PERMITTED
const p2 = V.evaluateGatewayProbe({ originSubnet: 'VLAN-ALPHA', protocol: 'GRPC_TLS', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_3' });
assertEq(p2.verdict, 'PERMITTED', 'PROBE-02: ALPHA + GRPC + CORE_ADMIN + L3 → PERMITTED');
assertEq(p2.statusCode, 'PERMIT_PRIVILEGED_MESH', 'PROBE-02: status code');
assertEq(p2.telemetryTrace.hopCount, 3, 'PROBE-02: 3-hop route');

// PROBE-03: BETA / GRPC_TLS / CORE_ADMIN / LEVEL_3 → PERMITTED
const p3 = V.evaluateGatewayProbe({ originSubnet: 'VLAN-BETA', protocol: 'GRPC_TLS', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_3' });
assertEq(p3.verdict, 'PERMITTED', 'PROBE-03: BETA + GRPC + CORE_ADMIN + L3 → PERMITTED');
assertEq(p3.statusCode, 'PERMIT_PRIVILEGED_MESH', 'PROBE-03: status code');

// PROBE-04: GAMMA / RAW_TCP / CORE_ADMIN / LEVEL_3 → DENIED (clearance)
const p4 = V.evaluateGatewayProbe({ originSubnet: 'VLAN-GAMMA', protocol: 'RAW_TCP', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_3' });
assertEq(p4.verdict, 'DENIED', 'PROBE-04: GAMMA + TCP + CORE_ADMIN + L3 → DENIED');
assertEq(p4.statusCode, 'DENIED: INSUFFICIENT_SECURITY_CLEARANCE', 'PROBE-04: status code');

// PROBE-05: GAMMA / RAW_TCP / CORE_ADMIN / LEVEL_4 → PERMITTED
const p5 = V.evaluateGatewayProbe({ originSubnet: 'VLAN-GAMMA', protocol: 'RAW_TCP', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' });
assertEq(p5.verdict, 'PERMITTED', 'PROBE-05: GAMMA + TCP + CORE_ADMIN + L4 → PERMITTED');
assertEq(p5.statusCode, 'PERMIT_LEVEL4_AUTH', 'PROBE-05: status code');
assertEq(p5.telemetryTrace.hopCount, 2, 'PROBE-05: 2-hop route');

// Extra edge cases
const pSandbox = V.evaluateGatewayProbe({ originSubnet: 'VLAN-TESTING-LAB', protocol: 'GRPC_TLS', destinationZone: 'VLAN-DEV-SANDBOX', clearanceHeader: 'LEVEL_2' });
assertEq(pSandbox.verdict, 'PERMITTED', 'Sandbox destination → PERMIT_DEV_OPEN (Rule 1 before Rule 2)');

const pTestingLab = V.evaluateGatewayProbe({ originSubnet: 'VLAN-TESTING-LAB', protocol: 'GRPC_TLS', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' });
assertEq(pTestingLab.verdict, 'DENIED', 'TESTING-LAB origin quarantined for non-sandbox destination');
assertEq(pTestingLab.statusCode, 'DENIED: UNTRUSTED_SOURCE_SUBNET', 'TESTING-LAB: status code');

const pGammaGRPC = V.evaluateGatewayProbe({ originSubnet: 'VLAN-GAMMA', protocol: 'GRPC_TLS', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' });
assertEq(pGammaGRPC.verdict, 'DENIED', 'GAMMA + GRPC → DENIED (not privileged subnet)');

const pDefault = V.evaluateGatewayProbe({ originSubnet: 'VLAN-ALPHA', protocol: 'GRPC_TLS', destinationZone: 'VLAN-CORP-DESKTOP', clearanceHeader: 'LEVEL_4' });
assertEq(pDefault.verdict, 'DENIED', 'Unhandled destination → DEFAULT_ROUTE_DROP');
assertEq(pDefault.statusCode, 'DENIED: DEFAULT_ROUTE_DROP', 'Default drop: status code');

const pNull = V.evaluateGatewayProbe(null);
assertEq(pNull.verdict, 'DENIED', 'Null probe → DENIED gracefully');

console.log('\n[Round 3] validateBlackBox');

const r3Correct = V.validateBlackBox(BB_CONFIG, { selectedHypothesisId: 'HYPOTHESIS-2', identifiedOperativeId: 'SUSPECT-04' });
assert(r3Correct.isCorrect, 'Correct hypothesis + operative → isCorrect');
assertEq(r3Correct.scoreModifier, 100, 'Full score = 100');

const r3WrongHyp = V.validateBlackBox(BB_CONFIG, { selectedHypothesisId: 'HYPOTHESIS-1', identifiedOperativeId: 'SUSPECT-04' });
assert(!r3WrongHyp.isCorrect, 'Wrong hypothesis → not correct');
assertEq(r3WrongHyp.scoreModifier, 40, 'Wrong hypothesis → 40 pts (operative only)');

const r3WrongOp = V.validateBlackBox(BB_CONFIG, { selectedHypothesisId: 'HYPOTHESIS-2', identifiedOperativeId: 'SUSPECT-01' });
assert(!r3WrongOp.isCorrect, 'Wrong operative → not correct');
assertEq(r3WrongOp.scoreModifier, 60, 'Wrong operative → 60 pts (hypothesis only)');

const r3Both = V.validateBlackBox(BB_CONFIG, { selectedHypothesisId: 'HYPOTHESIS-3', identifiedOperativeId: 'SUSPECT-01' });
assertEq(r3Both.scoreModifier, 0, 'Both wrong → 0 pts');


// ═════════════════════════════════════════════════════════════════════════════
// ROUND 4: validateChainReaction
// ═════════════════════════════════════════════════════════════════════════════
console.log('\n[Round 4] validateChainReaction');

const canonicalEdges = [
  { from: 'NODE-01', to: 'NODE-02' },
  { from: 'NODE-01', to: 'NODE-05' },
  { from: 'NODE-02', to: 'NODE-03' },
  { from: 'NODE-03', to: 'NODE-04' },
  { from: 'NODE-04', to: 'NODE-06' },
  { from: 'NODE-05', to: 'NODE-06' },
  { from: 'NODE-06', to: 'NODE-07' },
];

const r4Correct = V.validateChainReaction(CR_CONFIG, { edges: canonicalEdges });
assert(r4Correct.isCorrect, 'All 7 correct edges, no distractors → isCorrect');
assertEq(r4Correct.scoreModifier, 100, 'Full score = 100');
assertEq(r4Correct.correctEdgeCount, 7, 'correctEdgeCount = 7');
assert(r4Correct.distractorFree, 'distractorFree = true');

// Missing one edge
const r4MissingEdge = JSON.parse(JSON.stringify(canonicalEdges));
r4MissingEdge.pop();
const r4Missing = V.validateChainReaction(CR_CONFIG, { edges: r4MissingEdge });
assert(!r4Missing.isCorrect, 'Missing one edge → not correct');
assertEq(r4Missing.correctEdgeCount, 6, '6 correct edges');
assertEq(r4Missing.scoreModifier, 90, 'Score = 6×10 + 30 = 90');

// Includes a distractor node (NODE-D1)
const r4WithDistractor = V.validateChainReaction(CR_CONFIG, {
  edges: [...canonicalEdges, { from: 'NODE-D1', to: 'NODE-03' }],
});
assert(!r4WithDistractor.isCorrect, 'Distractor node included → not correct');
assert(!r4WithDistractor.distractorFree, 'distractorFree = false');
assertEq(r4WithDistractor.scoreModifier, 70, 'All edges correct but distractor used → 70 pts');

// All wrong
const r4AllWrong = V.validateChainReaction(CR_CONFIG, { edges: [{ from: 'NODE-D1', to: 'NODE-D2' }] });
assertEq(r4AllWrong.correctEdgeCount, 0, 'All wrong → 0 correct edges');
assertEq(r4AllWrong.scoreModifier, 0, 'All wrong + distractor → 0 pts');

// Empty answer
const r4Empty = V.validateChainReaction(CR_CONFIG, { edges: [] });
assertEq(r4Empty.correctEdgeCount, 0, 'Empty edges → 0 correct');
// Distractor-free (no nodes used) → 30 pts for distractor bonus, but 0 edges
assertEq(r4Empty.scoreModifier, 30, 'Empty edges → 30 distractor pts (no distractor nodes used)');

// Null guard
const r4Null = V.validateChainReaction(null, null);
assert(!r4Null.isCorrect, 'Null → rejected gracefully');


// ═════════════════════════════════════════════════════════════════════════════
// ROUND 5: validatePerfectAccusation
// ═════════════════════════════════════════════════════════════════════════════
console.log('\n[Round 5] validatePerfectAccusation');

const r5Full = V.validatePerfectAccusation(PA_CONFIG, {
  accusedSuspectId: 'SUSPECT-04',
  pillarAssignments: {
    'MEANS':       'PILLAR-MEANS',
    'MOTIVE':      'PILLAR-MOTIVE',
    'OPPORTUNITY': 'PILLAR-OPPORTUNITY',
    'MECHANISM':   'PILLAR-MECHANISM',
  },
});
assert(r5Full.isCorrect, 'Correct culprit + all 4 pillars → isCorrect');
assertEq(r5Full.scoreModifier, 100, 'Full score = 100');
assertEq(r5Full.correctPillarCount, 4, 'correctPillarCount = 4');
assert(r5Full.culpritCorrect, 'culpritCorrect = true');

// Correct culprit, 2 correct pillars
const r5Partial = V.validatePerfectAccusation(PA_CONFIG, {
  accusedSuspectId: 'SUSPECT-04',
  pillarAssignments: {
    'MEANS':       'PILLAR-MEANS',
    'MOTIVE':      'PILLAR-MOTIVE',
    'OPPORTUNITY': 'PILLAR-DIS-03',  // wrong
    'MECHANISM':   'PILLAR-DIS-04',  // wrong
  },
});
assert(!r5Partial.isCorrect, 'Correct culprit + 2 pillars → not isCorrect');
assert(r5Partial.culpritCorrect, 'culpritCorrect = true even with partial pillars');
assertEq(r5Partial.correctPillarCount, 2, 'correctPillarCount = 2');
// 30 + (2 × 17.5) = 65
assertEq(r5Partial.scoreModifier, 65, 'Partial score = 30 + 35 = 65');

// Wrong culprit → 0 pts regardless of pillars
const r5WrongCulprit = V.validatePerfectAccusation(PA_CONFIG, {
  accusedSuspectId: 'SUSPECT-01',
  pillarAssignments: {
    'MEANS':       'PILLAR-MEANS',
    'MOTIVE':      'PILLAR-MOTIVE',
    'OPPORTUNITY': 'PILLAR-OPPORTUNITY',
    'MECHANISM':   'PILLAR-MECHANISM',
  },
});
assert(!r5WrongCulprit.isCorrect, 'Wrong culprit → not correct');
assert(!r5WrongCulprit.culpritCorrect, 'culpritCorrect = false');
assertEq(r5WrongCulprit.scoreModifier, 0, 'Wrong culprit → 0 pts');
assertEq(r5WrongCulprit.correctPillarCount, 0, 'Pillar count not evaluated for wrong culprit');

// Duplicate card IDs
const r5Dup = V.validatePerfectAccusation(PA_CONFIG, {
  accusedSuspectId: 'SUSPECT-04',
  pillarAssignments: {
    'MEANS':       'PILLAR-MEANS',
    'MOTIVE':      'PILLAR-MEANS',   // duplicate
    'OPPORTUNITY': 'PILLAR-OPPORTUNITY',
    'MECHANISM':   'PILLAR-MECHANISM',
  },
});
assert(!r5Dup.isCorrect, 'Duplicate card IDs → rejected');
assertEq(r5Dup.scoreModifier, 0, 'Duplicate → 0 pts, no attempt consumed');
assert(r5Dup.details && r5Dup.details.rejectedWithoutAttempt, 'rejectedWithoutAttempt = true');

// Case-insensitive culprit match
const r5LowerCase = V.validatePerfectAccusation(PA_CONFIG, {
  accusedSuspectId: 'suspect-04',
  pillarAssignments: {
    'MEANS':       'PILLAR-MEANS',
    'MOTIVE':      'PILLAR-MOTIVE',
    'OPPORTUNITY': 'PILLAR-OPPORTUNITY',
    'MECHANISM':   'PILLAR-MECHANISM',
  },
});
assert(r5LowerCase.culpritCorrect, 'Lowercase suspect ID matches case-insensitively');

// Null guard
const r5Null = V.validatePerfectAccusation(null, null);
assert(!r5Null.isCorrect, 'Null → rejected gracefully');


// ═════════════════════════════════════════════════════════════════════════════
// Summary
// ═════════════════════════════════════════════════════════════════════════════
console.log('\n══════════════════════════════════════════════════════════════');
console.log(`  RESULTS: ${passed} passed / ${failed} failed / ${passed + failed} total`);
console.log('══════════════════════════════════════════════════════════════');

if (failed > 0) {
  process.exit(1);
}
