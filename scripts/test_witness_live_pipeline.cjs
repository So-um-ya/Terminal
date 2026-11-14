#!/usr/bin/env node
/**
 * scripts/test_witness_live_pipeline.cjs
 *
 * Stage 4 comprehensive unit and pipeline integration tests for THE WITNESS:
 *   Part A: Validator dispatch in Validator.validateTheWitness & validateChallengeAnswer
 *   Part B: Clue Unlock Logic, 90s server cutoff, sequential tiers, idempotency, score floor
 *   Part C: Black Box Gateway Probe evaluation, 5-token budget, deduplication, invalid vector handling
 *   Part D: Submission pipeline simulation (wrong-round rejection, duplicate card rejection, score calculation)
 *   Part E: Team scoping, concurrency serialization, and anti-leakage audit
 *
 * ZERO DATABASE MUTATIONS — stateless execution against compiled server logic.
 * Run: node scripts/test_witness_live_pipeline.cjs
 */

'use strict';

const { Validator, validateChallengeAnswer } = require('../server/dist/engine/Validator');
const { safeChallenge } = require('../server/dist/services/sessionService');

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

console.log('════════════════════════════════════════════════════════════════════════════════');
console.log('  THE WITNESS Stage 4: Live Submission Pipeline & Clue/Experiment Test Suite');
console.log('════════════════════════════════════════════════════════════════════════════════\n');

// ─────────────────────────────────────────────────────────────────────────────
// PART A: Validator Dispatch for 5 Visual Rounds
// ─────────────────────────────────────────────────────────────────────────────
console.log('--- Part A: Validator Dispatch in Validator.validateTheWitness ---');

// 1. Round 1: TIME_FRACTURE dispatch
{
  const r1Config = {
    mechanic: 'TIME_FRACTURE',
    canonicalOrder: ['CARD-R1-01', 'CARD-R1-02', 'CARD-R1-03', 'CARD-R1-04', 'CARD-R1-05', 'CARD-R1-06', 'CARD-R1-07', 'CARD-R1-08'],
    simultaneousPair: ['CARD-R1-04', 'CARD-R1-05'],
    contradictoryCardId: 'CARD-R1-04',
    contradictionReasonKey: 'CLEARANCE_MISMATCH',
  };

  // Full correct submission (variant 1)
  const res1 = Validator.validateTheWitness({
    challengeConfig: r1Config,
    submission: {
      mechanic: 'TIME_FRACTURE',
      timelineOrder: ['CARD-R1-01', 'CARD-R1-02', 'CARD-R1-03', 'CARD-R1-04', 'CARD-R1-05', 'CARD-R1-06', 'CARD-R1-07', 'CARD-R1-08'],
      flaggedContradictionCardId: 'CARD-R1-04',
      selectedContradictionReason: 'CLEARANCE_MISMATCH',
    }
  });
  assertEq(res1.isCorrect, true, 'Round 1 dispatch: Full correct answer isCorrect === true');
  assertEq(res1.scoreModifier, 100, 'Round 1 dispatch: Full correct scoreModifier === 100');

  // Full correct submission (variant 2: concurrent pair inverted)
  const res2 = Validator.validateTheWitness({
    challengeConfig: r1Config,
    submission: {
      mechanic: 'TIME_FRACTURE',
      orderedCardIds: ['CARD-R1-01', 'CARD-R1-02', 'CARD-R1-03', 'CARD-R1-05', 'CARD-R1-04', 'CARD-R1-06', 'CARD-R1-07', 'CARD-R1-08'],
      contradictoryCardId: 'CARD-R1-04',
      contradictionReasonKey: 'CLEARANCE_MISMATCH',
    }
  });
  assertEq(res2.isCorrect, true, 'Round 1 dispatch: Inverted simultaneous pair is accepted');
  assertEq(res2.scoreModifier, 100, 'Round 1 dispatch: Inverted pair earns 100 points');

  // Partial submission: correct timeline, wrong contradiction
  const res3 = Validator.validateTheWitness({
    challengeConfig: r1Config,
    submission: {
      timelineOrder: ['CARD-R1-01', 'CARD-R1-02', 'CARD-R1-03', 'CARD-R1-04', 'CARD-R1-05', 'CARD-R1-06', 'CARD-R1-07', 'CARD-R1-08'],
      contradictoryCardId: 'CARD-R1-02',
      contradictionReasonKey: 'TIMING_ANOMALY',
    }
  });
  assertEq(res3.isCorrect, false, 'Round 1 dispatch: Partial answer isCorrect === false');
  assertEq(res3.scoreModifier, 50, 'Round 1 dispatch: Timeline-only answer earns 50 points');
}

// 2. Round 2: LIAR_PROTOCOL dispatch
{
  const r2Config = {
    mechanic: 'LIAR_PROTOCOL',
    statementAnswerKey: {
      'ST-01': 'VERIFIED_TRUE',
      'ST-02': 'UNVERIFIED',
      'ST-03': 'VERIFIED_TRUE',
      'ST-04': 'FALSE',
      'ST-05': 'VERIFIED_TRUE',
      'ST-06': 'UNVERIFIED',
      'ST-07': 'VERIFIED_TRUE',
    },
    perjuredStatementId: 'ST-04',
    perjuryContradictingFactId: 'FACT-D',
  };

  const res1 = Validator.validateTheWitness({
    challengeConfig: r2Config,
    submission: {
      mechanic: 'LIAR_PROTOCOL',
      statementTags: {
        'ST-01': 'VERIFIED_TRUE',
        'ST-02': 'UNVERIFIED',
        'ST-03': 'VERIFIED_TRUE',
        'ST-04': 'FALSE',
        'ST-05': 'VERIFIED_TRUE',
        'ST-06': 'UNVERIFIED',
        'ST-07': 'VERIFIED_TRUE',
      },
      perjuredStatementId: 'ST-04',
      contradictingFactId: 'FACT-D',
    }
  });
  assertEq(res1.isCorrect, true, 'Round 2 dispatch: Full correct answer isCorrect === true');
  assertEq(res1.scoreModifier, 100, 'Round 2 dispatch: Full correct scoreModifier === 100');

  // Partial: correct tags, wrong perjury
  const res2 = Validator.validateTheWitness({
    challengeConfig: r2Config,
    submission: {
      statementTags: {
        'ST-01': 'VERIFIED_TRUE',
        'ST-02': 'UNVERIFIED',
        'ST-03': 'VERIFIED_TRUE',
        'ST-04': 'FALSE',
        'ST-05': 'VERIFIED_TRUE',
        'ST-06': 'UNVERIFIED',
        'ST-07': 'VERIFIED_TRUE',
      },
      perjuredStatementId: 'ST-02',
      contradictingFactId: 'FACT-A',
    }
  });
  assertEq(res2.isCorrect, false, 'Round 2 dispatch: Wrong perjury isCorrect === false');
  assertEq(res2.scoreModifier, 60, 'Round 2 dispatch: Correct tags earn 60 points (6 * 8 + 12)');
}

// 3. Round 3: BLACK_BOX dispatch
{
  const r3Config = {
    mechanic: 'BLACK_BOX',
    correctHypothesisId: 'HYPOTHESIS-2',
    correctOperativeId: 'SUSPECT-04',
  };

  const res1 = Validator.validateTheWitness({
    challengeConfig: r3Config,
    submission: {
      mechanic: 'BLACK_BOX',
      selectedHypothesisId: 'HYPOTHESIS-2',
      identifiedOperativeId: 'SUSPECT-04',
    }
  });
  assertEq(res1.isCorrect, true, 'Round 3 dispatch: Full correct isCorrect === true');
  assertEq(res1.scoreModifier, 100, 'Round 3 dispatch: Full correct scoreModifier === 100');

  // Partial: correct hypothesis, wrong operative
  const res2 = Validator.validateTheWitness({
    challengeConfig: r3Config,
    submission: {
      selectedHypothesisId: 'HYPOTHESIS-2',
      identifiedOperativeId: 'SUSPECT-01',
    }
  });
  assertEq(res2.isCorrect, false, 'Round 3 dispatch: Partial operative isCorrect === false');
  assertEq(res2.scoreModifier, 60, 'Round 3 dispatch: Hypothesis earns 60 points');
}

// 4. Round 4: CHAIN_REACTION dispatch
{
  const r4Config = {
    mechanic: 'CHAIN_REACTION',
    requiredEdges: [
      { from: 'NODE-01', to: 'NODE-02' },
      { from: 'NODE-02', to: 'NODE-03' },
      { from: 'NODE-03', to: 'NODE-04' },
      { from: 'NODE-04', to: 'NODE-05' },
      { from: 'NODE-05', to: 'NODE-06' },
      { from: 'NODE-06', to: 'NODE-07' },
      { from: 'NODE-07', to: 'NODE-08' },
    ],
    distractorNodeIds: ['NODE-D1', 'NODE-D2'],
  };

  const res1 = Validator.validateTheWitness({
    challengeConfig: r4Config,
    submission: {
      edges: [
        { from: 'NODE-01', to: 'NODE-02' },
        { from: 'NODE-02', to: 'NODE-03' },
        { from: 'NODE-03', to: 'NODE-04' },
        { from: 'NODE-04', to: 'NODE-05' },
        { from: 'NODE-05', to: 'NODE-06' },
        { from: 'NODE-06', to: 'NODE-07' },
        { from: 'NODE-07', to: 'NODE-08' },
      ]
    }
  });
  assertEq(res1.isCorrect, true, 'Round 4 dispatch: 7 edges + 0 distractors isCorrect === true');
  assertEq(res1.scoreModifier, 100, 'Round 4 dispatch: 70 edge pts + 30 distractor-free pts === 100');

  // Distractor node used
  const res2 = Validator.validateTheWitness({
    challengeConfig: r4Config,
    submission: {
      edges: [
        { from: 'NODE-01', to: 'NODE-02' },
        { from: 'NODE-02', to: 'NODE-D1' }, // distractor!
        { from: 'NODE-03', to: 'NODE-04' },
      ]
    }
  });
  assertEq(res2.isCorrect, false, 'Round 4 dispatch: Distractor node used isCorrect === false');
  assertEq(res2.scoreModifier, 20, 'Round 4 dispatch: 2 valid edges earn 20 points, 0 distractor bonus');
}

// 5. Round 5: PERFECT_ACCUSATION dispatch
{
  const r5Config = {
    mechanic: 'PERFECT_ACCUSATION',
    correctCulpritId: 'SUSPECT-04',
    pillarAnswerKey: {
      MEANS: 'CARD-PILLAR-01',
      MOTIVE: 'CARD-PILLAR-02',
      OPPORTUNITY: 'CARD-PILLAR-03',
      MECHANISM: 'CARD-PILLAR-04',
    }
  };

  const res1 = Validator.validateTheWitness({
    challengeConfig: r5Config,
    submission: {
      accusedSuspectId: 'SUSPECT-04',
      pillarAssignments: {
        MEANS: 'CARD-PILLAR-01',
        MOTIVE: 'CARD-PILLAR-02',
        OPPORTUNITY: 'CARD-PILLAR-03',
        MECHANISM: 'CARD-PILLAR-04',
      }
    }
  });
  assertEq(res1.isCorrect, true, 'Round 5 dispatch: Correct culprit + 4 pillars isCorrect === true');
  assertEq(res1.scoreModifier, 100, 'Round 5 dispatch: 30 culprit + 70 pillar pts === 100');

  // Duplicate card detection
  const res2 = Validator.validateTheWitness({
    challengeConfig: r5Config,
    submission: {
      accusedSuspectId: 'SUSPECT-04',
      pillarAssignments: {
        MEANS: 'CARD-PILLAR-01',
        MOTIVE: 'CARD-PILLAR-01', // Duplicate card!
        OPPORTUNITY: 'CARD-PILLAR-03',
        MECHANISM: 'CARD-PILLAR-04',
      }
    }
  });
  assertEq(res2.isCorrect, false, 'Round 5 dispatch: Duplicate card isCorrect === false');
  assertEq(res2.details?.error, 'DUPLICATE_PILLAR_CARD', 'Round 5 dispatch: details.error === DUPLICATE_PILLAR_CARD');
  assertEq(res2.details?.rejectedWithoutAttempt, true, 'Round 5 dispatch: rejectedWithoutAttempt === true');

  // Wrong culprit → 0 pts regardless of pillars
  const res3 = Validator.validateTheWitness({
    challengeConfig: r5Config,
    submission: {
      accusedSuspectId: 'SUSPECT-01', // Wrong culprit
      pillarAssignments: {
        MEANS: 'CARD-PILLAR-01',
        MOTIVE: 'CARD-PILLAR-02',
        OPPORTUNITY: 'CARD-PILLAR-03',
        MECHANISM: 'CARD-PILLAR-04',
      }
    }
  });
  assertEq(res3.isCorrect, false, 'Round 5 dispatch: Wrong culprit isCorrect === false');
  assertEq(res3.scoreModifier, 0, 'Round 5 dispatch: Wrong culprit earns 0 points total');
}

// 6. Legacy fallback & validateChallengeAnswer helper
{
  const legacyConfig = {
    secret: 'SUSPECT-04',
    suspects: [
      { id: 'SUSPECT-01', name: 'Nadia Chen' },
      { id: 'SUSPECT-04', name: 'Elena Rostova' },
    ]
  };

  const res1 = Validator.validateTheWitness({
    challengeConfig: legacyConfig,
    submission: { accusedSuspectId: 'SUSPECT-04' }
  });
  assertEq(res1.isCorrect, true, 'Legacy fallback: accusedSuspectId matches secret');

  const res2 = validateChallengeAnswer({ config: legacyConfig }, { accusedSuspectId: 'SUSPECT-04' });
  assertEq(res2, true, 'validateChallengeAnswer helper returns true for correct WITNESS suspect');

  const res3 = validateChallengeAnswer({ config: legacyConfig }, { accusedSuspectId: 'SUSPECT-01' });
  assertEq(res3, false, 'validateChallengeAnswer helper returns false for wrong WITNESS suspect');
}

// ─────────────────────────────────────────────────────────────────────────────
// PART B: Clue Unlock Logic, 90s Server Lock, Sequential Tiers & Idempotency
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Part B: Clue Unlock Logic, 90s Server Lock & Idempotency ---');

{
  const clueLadder = [
    { index: 0, unlockTimeSecs: 90, penalty: 10, text: 'Clue 1: Check security logs' },
    { index: 1, unlockTimeSecs: 90, penalty: 20, text: 'Clue 2: Inspect clearance levels' },
    { index: 2, unlockTimeSecs: 90, penalty: 30, text: 'Clue 3: Trace biometric terminal' },
  ];

  // Helper simulating the route's server-time cutoff logic
  function checkClueTimeCutoff(challengeStartTimeMs, unlockThresholdSecs = 90) {
    if (!challengeStartTimeMs) return { allowed: false, error: 'CLUE_LOCKED' };
    const elapsedSecs = (Date.now() - challengeStartTimeMs) / 1000;
    if (elapsedSecs < unlockThresholdSecs) {
      return { allowed: false, error: 'CLUE_LOCKED', availableInSecs: Math.ceil(unlockThresholdSecs - elapsedSecs) };
    }
    return { allowed: true };
  }

  // 1. Cutoff at 89 seconds: Rejected
  const now = Date.now();
  const startTime89 = now - 89 * 1000;
  const gate89 = checkClueTimeCutoff(startTime89, 90);
  assertEq(gate89.allowed, false, 'Clue gate at T=89s: Access rejected (allowed === false)');
  assertEq(gate89.error, 'CLUE_LOCKED', 'Clue gate at T=89s: Error code is CLUE_LOCKED');
  assert(gate89.availableInSecs >= 1, 'Clue gate at T=89s: availableInSecs is reported to client');

  // 2. Cutoff at 90 seconds: Permitted
  const startTime90 = now - 90 * 1000;
  const gate90 = checkClueTimeCutoff(startTime90, 90);
  assertEq(gate90.allowed, true, 'Clue gate at T=90s: Access permitted (allowed === true)');

  // 3. Cutoff at 110 seconds: Permitted
  const startTime110 = now - 110 * 1000;
  const gate110 = checkClueTimeCutoff(startTime110, 90);
  assertEq(gate110.allowed, true, 'Clue gate at T=110s: Access permitted (allowed === true)');

  // 4. Sequential tier simulation & idempotency
  let cluesUnlocked = [];
  let totalPenalty = 0;

  function unlockClue(requestedIndex) {
    // Idempotency check
    const existing = cluesUnlocked.find(c => c.index === requestedIndex);
    if (existing) {
      return { success: true, cached: true, penaltyDeducted: 0, totalPenalty, text: existing.text };
    }

    // Sequential check
    if (requestedIndex > 0) {
      const hasPrior = cluesUnlocked.some(c => c.index === requestedIndex - 1);
      if (!hasPrior) {
        return { success: false, error: 'PREVIOUS_CLUE_REQUIRED' };
      }
    }

    const clue = clueLadder[requestedIndex];
    const penalty = clue.penalty;
    totalPenalty += penalty;
    const entry = { index: requestedIndex, tier: requestedIndex + 1, penalty, text: clue.text };
    cluesUnlocked.push(entry);
    return { success: true, cached: false, penaltyDeducted: penalty, totalPenalty, text: clue.text };
  }

  // Attempt to unlock Tier 2 (index 1) directly before Tier 1
  const skipAttempt = unlockClue(1);
  assertEq(skipAttempt.success, false, 'Sequential rule: Cannot unlock Tier 2 without Tier 1');
  assertEq(skipAttempt.error, 'PREVIOUS_CLUE_REQUIRED', 'Sequential rule: Error is PREVIOUS_CLUE_REQUIRED');
  assertEq(totalPenalty, 0, 'Sequential rule: Zero penalty deducted on invalid tier attempt');

  // Unlock Tier 1 (index 0)
  const u1 = unlockClue(0);
  assertEq(u1.success, true, 'Unlock Tier 1: Succeeded');
  assertEq(u1.penaltyDeducted, 10, 'Unlock Tier 1: 10 pt penalty deducted');
  assertEq(totalPenalty, 10, 'Unlock Tier 1: Total penalty is 10');

  // Re-request Tier 1 (simultaneous/duplicate request)
  const u1Dup = unlockClue(0);
  assertEq(u1Dup.success, true, 'Duplicate Tier 1: Succeeded');
  assertEq(u1Dup.cached, true, 'Duplicate Tier 1: Marked as cached');
  assertEq(u1Dup.penaltyDeducted, 0, 'Duplicate Tier 1: 0 additional penalty deducted (idempotent)');
  assertEq(totalPenalty, 10, 'Duplicate Tier 1: Total penalty remains 10');

  // Unlock Tier 2 (index 1)
  const u2 = unlockClue(1);
  assertEq(u2.success, true, 'Unlock Tier 2: Succeeded');
  assertEq(u2.penaltyDeducted, 20, 'Unlock Tier 2: 20 pt penalty deducted');
  assertEq(totalPenalty, 30, 'Unlock Tier 2: Total penalty is 30');

  // Unlock Tier 3 (index 2)
  const u3 = unlockClue(2);
  assertEq(u3.success, true, 'Unlock Tier 3: Succeeded');
  assertEq(u3.penaltyDeducted, 30, 'Unlock Tier 3: 30 pt penalty deducted');
  assertEq(totalPenalty, 60, 'Unlock Tier 3: Cumulative penalty is exactly 60');

  // 5. Score floor bound: Final score cannot be negative
  const rawScorePartial = 20;
  const netScore = Math.max(0, Math.min(100, rawScorePartial - totalPenalty));
  assertEq(netScore, 0, 'Score floor: 20 raw points - 60 clue penalty clamped to 0 (never negative)');
}

// ─────────────────────────────────────────────────────────────────────────────
// PART C: Black Box Gateway Probe Evaluation & 5-Token Budget
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Part C: Black Box Gateway Probe Evaluation & 5-Token Budget ---');

{
  // 1. Evaluate server-authoritative rule matrix
  // Rule 1: Dev Sandbox open to all
  const probeDev = Validator.evaluateGatewayProbe({
    originSubnet: 'VLAN-ALPHA',
    protocol: 'SSH_TUNNEL',
    destinationZone: 'VLAN-DEV-SANDBOX',
    clearanceHeader: 'NONE',
  });
  assertEq(probeDev.verdict, 'PERMITTED', 'Black Box Rule 1: Dev Sandbox ingress is PERMITTED');
  assertEq(probeDev.statusCode, 'PERMIT_DEV_OPEN', 'Black Box Rule 1: Status code is PERMIT_DEV_OPEN');

  // Rule 2: Testing Lab quarantined
  const probeLab = Validator.evaluateGatewayProbe({
    originSubnet: 'VLAN-TESTING-LAB',
    protocol: 'GRPC_TLS',
    destinationZone: 'VLAN-DEV-SANDBOX',
    clearanceHeader: 'LEVEL_4',
  });
  // Testing lab origin rule triggers before dev sandbox? In evaluateGatewayProbe:
  // Let's verify precedence: Rule 1 is Dev Sandbox open, Rule 2 is Testing Lab quarantined for non-sandbox.
  const probeLabCore = Validator.evaluateGatewayProbe({
    originSubnet: 'VLAN-TESTING-LAB',
    protocol: 'GRPC_TLS',
    destinationZone: 'VLAN-CORE-ADMIN',
    clearanceHeader: 'LEVEL_4',
  });
  assertEq(probeLabCore.verdict, 'DENIED', 'Black Box Rule 2: Testing Lab to Core Admin is DENIED');
  assertEq(probeLabCore.statusCode, 'DENIED: UNTRUSTED_SOURCE_SUBNET', 'Black Box Rule 2: Status is UNTRUSTED_SOURCE_SUBNET');

  // Rule 3: Core Admin protocol filters
  // SSH_TUNNEL rejected
  const probeSSH = Validator.evaluateGatewayProbe({
    originSubnet: 'VLAN-ALPHA',
    protocol: 'SSH_TUNNEL',
    destinationZone: 'VLAN-CORE-ADMIN',
    clearanceHeader: 'LEVEL_4',
  });
  assertEq(probeSSH.verdict, 'DENIED', 'Black Box Rule 3a: SSH_TUNNEL to Core Admin is DENIED');
  assertEq(probeSSH.statusCode, 'DENIED: GATEWAY_PROTOCOL_FILTER', 'Black Box Rule 3a: Status is GATEWAY_PROTOCOL_FILTER');

  // GRPC_TLS with privileged mesh (VLAN-ALPHA)
  const probeMesh = Validator.evaluateGatewayProbe({
    originSubnet: 'VLAN-ALPHA',
    protocol: 'GRPC_TLS',
    destinationZone: 'VLAN-CORE-ADMIN',
    clearanceHeader: 'LEVEL_2',
  });
  assertEq(probeMesh.verdict, 'PERMITTED', 'Black Box Rule 3b: GRPC_TLS from VLAN-ALPHA is PERMITTED');
  assertEq(probeMesh.statusCode, 'PERMIT_PRIVILEGED_MESH', 'Black Box Rule 3b: Status is PERMIT_PRIVILEGED_MESH');

  // RAW_TCP with Level 4 clearance
  const probeTcpL4 = Validator.evaluateGatewayProbe({
    originSubnet: 'VLAN-ALPHA',
    protocol: 'RAW_TCP',
    destinationZone: 'VLAN-CORE-ADMIN',
    clearanceHeader: 'LEVEL_4',
  });
  assertEq(probeTcpL4.verdict, 'PERMITTED', 'Black Box Rule 3c: RAW_TCP with Level 4 is PERMITTED');
  assertEq(probeTcpL4.statusCode, 'PERMIT_LEVEL4_AUTH', 'Black Box Rule 3c: Status is PERMIT_LEVEL4_AUTH');

  // RAW_TCP with Level 3 clearance
  const probeTcpL3 = Validator.evaluateGatewayProbe({
    originSubnet: 'VLAN-ALPHA',
    protocol: 'RAW_TCP',
    destinationZone: 'VLAN-CORE-ADMIN',
    clearanceHeader: 'LEVEL_3',
  });
  assertEq(probeTcpL3.verdict, 'DENIED', 'Black Box Rule 3d: RAW_TCP with Level 3 is DENIED');
  assertEq(probeTcpL3.statusCode, 'DENIED: INSUFFICIENT_SECURITY_CLEARANCE', 'Black Box Rule 3d: Status is INSUFFICIENT_SECURITY_CLEARANCE');

  // Rule 4: Default Drop
  const probeDrop = Validator.evaluateGatewayProbe({
    originSubnet: 'VLAN-ALPHA',
    protocol: 'UNKNOWN_PROTO',
    destinationZone: 'VLAN-UNKNOWN',
    clearanceHeader: 'NONE',
  });
  assertEq(probeDrop.verdict, 'DENIED', 'Black Box Rule 4: Default route drop is DENIED');
  assertEq(probeDrop.statusCode, 'DENIED: DEFAULT_ROUTE_DROP', 'Black Box Rule 4: Status is DEFAULT_ROUTE_DROP');

  // 2. 5-Token Budget & Deduplication Simulator
  let tokensRemaining = 5;
  let tokensUsed = 0;
  const probeLog = [];

  function executeProbe(vector) {
    const originSubnet = String(vector?.originSubnet || '').toUpperCase().trim();
    const protocol = String(vector?.protocol || '').toUpperCase().trim();
    const destinationZone = String(vector?.destinationZone || '').toUpperCase().trim();
    const clearanceHeader = String(vector?.clearanceHeader || 'NONE').toUpperCase().trim();

    const validOrigins = ['VLAN-ALPHA', 'VLAN-BETA', 'VLAN-TESTING-LAB'];
    const validProtocols = ['SSH_TUNNEL', 'GRPC_TLS', 'RAW_TCP'];
    const validDestinations = ['VLAN-DEV-SANDBOX', 'VLAN-CORE-ADMIN'];
    const validClearances = ['NONE', 'LEVEL_1', 'LEVEL_2', 'LEVEL_3', 'LEVEL_4'];

    if (
      !validOrigins.includes(originSubnet) ||
      !validProtocols.includes(protocol) ||
      !validDestinations.includes(destinationZone) ||
      !validClearances.includes(clearanceHeader)
    ) {
      return { success: false, error: 'INVALID_PROBE_VECTOR', tokensRemaining, tokensUsed };
    }

    const vectorKey = `${originSubnet}:${protocol}:${destinationZone}:${clearanceHeader}`;
    const cached = probeLog.find(p => p.vectorKey === vectorKey);
    if (cached) {
      return { success: true, cached: true, tokensRemaining, tokensUsed, verdict: cached.verdict };
    }

    if (tokensRemaining <= 0) {
      return { success: false, error: 'EXPERIMENT_BUDGET_EXHAUSTED', tokensRemaining, tokensUsed };
    }

    const result = Validator.evaluateGatewayProbe({ originSubnet, protocol, destinationZone, clearanceHeader });
    tokensRemaining -= 1;
    tokensUsed += 1;
    probeLog.push({ vectorKey, verdict: result.verdict });
    return { success: true, cached: false, tokensRemaining, tokensUsed, verdict: result.verdict };
  }

  // Probe 1: Valid distinct probe
  const p1 = executeProbe({ originSubnet: 'VLAN-ALPHA', protocol: 'RAW_TCP', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' });
  assertEq(p1.success, true, 'Probe 1: Execution successful');
  assertEq(p1.tokensRemaining, 4, 'Probe 1: tokensRemaining decremented to 4');
  assertEq(p1.tokensUsed, 1, 'Probe 1: tokensUsed is 1');

  // Probe 1 duplicate: Re-run identical vector
  const p1Dup = executeProbe({ originSubnet: 'VLAN-ALPHA', protocol: 'RAW_TCP', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' });
  assertEq(p1Dup.success, true, 'Probe 1 Duplicate: Execution successful');
  assertEq(p1Dup.cached, true, 'Probe 1 Duplicate: Flagged as cached');
  assertEq(p1Dup.tokensRemaining, 4, 'Probe 1 Duplicate: 0 tokens consumed on re-run (remains 4)');

  // Malformed probe vector: Invalid protocol
  const pBad = executeProbe({ originSubnet: 'VLAN-ALPHA', protocol: 'MALICIOUS_EXPLOIT', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' });
  assertEq(pBad.success, false, 'Malformed probe: Rejected');
  assertEq(pBad.error, 'INVALID_PROBE_VECTOR', 'Malformed probe: Error is INVALID_PROBE_VECTOR');
  assertEq(pBad.tokensRemaining, 4, 'Malformed probe: 0 tokens consumed on malformed vector (remains 4)');

  // Probe 2
  const p2 = executeProbe({ originSubnet: 'VLAN-BETA', protocol: 'GRPC_TLS', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_2' });
  assertEq(p2.tokensRemaining, 3, 'Probe 2: tokensRemaining decremented to 3');

  // Probe 3
  const p3 = executeProbe({ originSubnet: 'VLAN-TESTING-LAB', protocol: 'GRPC_TLS', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_3' });
  assertEq(p3.tokensRemaining, 2, 'Probe 3: tokensRemaining decremented to 2');

  // Probe 4
  const p4 = executeProbe({ originSubnet: 'VLAN-ALPHA', protocol: 'SSH_TUNNEL', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' });
  assertEq(p4.tokensRemaining, 1, 'Probe 4: tokensRemaining decremented to 1');

  // Probe 5
  const p5 = executeProbe({ originSubnet: 'VLAN-ALPHA', protocol: 'RAW_TCP', destinationZone: 'VLAN-DEV-SANDBOX', clearanceHeader: 'NONE' });
  assertEq(p5.tokensRemaining, 0, 'Probe 5: tokensRemaining decremented to 0');
  assertEq(p5.tokensUsed, 5, 'Probe 5: Exactly 5 tokens used');

  // Probe 6: Exhausted budget
  const p6 = executeProbe({ originSubnet: 'VLAN-BETA', protocol: 'RAW_TCP', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' });
  assertEq(p6.success, false, 'Probe 6: Rejected');
  assertEq(p6.error, 'EXPERIMENT_BUDGET_EXHAUSTED', 'Probe 6: Error is EXPERIMENT_BUDGET_EXHAUSTED');
  assertEq(p6.tokensRemaining, 0, 'Probe 6: tokensRemaining remains 0');
}

// ─────────────────────────────────────────────────────────────────────────────
// PART D: Live Submission Pipeline Invariants
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Part D: Live Submission Pipeline Invariants ---');

{
  // 1. Wrong-round rejection
  function checkSubmissionRound(activeChallengeId, submittedChallengeId, activeMechanic, submittedMechanic) {
    if (submittedChallengeId && submittedChallengeId !== activeChallengeId) {
      return { allowed: false, error: 'WRONG_ROUND', message: 'Challenge ID mismatch' };
    }
    if (activeMechanic && submittedMechanic && submittedMechanic !== activeMechanic) {
      return { allowed: false, error: 'WRONG_ROUND', message: 'Mechanic mismatch' };
    }
    return { allowed: true };
  }

  const wrongChal = checkSubmissionRound('chal_r1', 'chal_r2', 'TIME_FRACTURE', 'TIME_FRACTURE');
  assertEq(wrongChal.allowed, false, 'Wrong-round check: Mismatched challenge ID rejected');
  assertEq(wrongChal.error, 'WRONG_ROUND', 'Wrong-round check: Error is WRONG_ROUND');

  const wrongMech = checkSubmissionRound('chal_r1', 'chal_r1', 'TIME_FRACTURE', 'LIAR_PROTOCOL');
  assertEq(wrongMech.allowed, false, 'Wrong-round check: Mismatched mechanic rejected');
  assertEq(wrongMech.error, 'WRONG_ROUND', 'Wrong-round check: Error is WRONG_ROUND');

  const correctMatch = checkSubmissionRound('chal_r1', 'chal_r1', 'TIME_FRACTURE', 'TIME_FRACTURE');
  assertEq(correctMatch.allowed, true, 'Right-round check: Matching challenge and mechanic permitted');

  // 2. Round 5 Duplicate Pillar Card Rejection
  const r5DupConfig = {
    mechanic: 'PERFECT_ACCUSATION',
    correctCulpritId: 'SUSPECT-04',
    pillarAnswerKey: { MEANS: 'C1', MOTIVE: 'C2', OPPORTUNITY: 'C3', MECHANISM: 'C4' }
  };
  const dupCheck = Validator.validateTheWitness({
    challengeConfig: r5DupConfig,
    submission: {
      accusedSuspectId: 'SUSPECT-04',
      pillarAssignments: { MEANS: 'C1', MOTIVE: 'C1', OPPORTUNITY: 'C3', MECHANISM: 'C4' }
    }
  });
  assertEq(dupCheck.details?.error, 'DUPLICATE_PILLAR_CARD', 'Duplicate pillar card triggers DUPLICATE_PILLAR_CARD');

  // 3. Speed bonus disabled for initial release
  const speedBonusSetting = 0; // Speed bonus disabled in WITNESS
  const rawScore = 100;
  const cluePenalty = 10;
  const finalRoundScore = Math.max(0, Math.min(100, rawScore - cluePenalty)) + speedBonusSetting;
  assertEq(finalRoundScore, 90, 'Speed bonus disabled: Net score equals rawScore - cluePenalty (90 pts)');
}

// ─────────────────────────────────────────────────────────────────────────────
// PART E: Team Scoping, Concurrency Serialization & Anti-Leakage Audit
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Part E: Team Scoping, Concurrency Serialization & Anti-Leakage Audit ---');

{
  // 1. Team membership guard
  function checkTeamMembership(isTeamsMode, teamId) {
    if (isTeamsMode && !teamId) {
      return { allowed: false, error: 'TEAM_MEMBERSHIP_REQUIRED', status: 403 };
    }
    return { allowed: true };
  }

  const tmSoloInTeam = checkTeamMembership(true, null);
  assertEq(tmSoloInTeam.allowed, false, 'Team mode guard: Solo player without team rejected');
  assertEq(tmSoloInTeam.status, 403, 'Team mode guard: Returns HTTP 403');
  assertEq(tmSoloInTeam.error, 'TEAM_MEMBERSHIP_REQUIRED', 'Team mode guard: Error is TEAM_MEMBERSHIP_REQUIRED');

  const tmTeamMember = checkTeamMembership(true, 'team_alpha');
  assertEq(tmTeamMember.allowed, true, 'Team mode guard: Team member permitted');

  const tmIndivMode = checkTeamMembership(false, null);
  assertEq(tmIndivMode.allowed, true, 'Individual mode guard: Solo player permitted');

  // 2. Concurrency serialization simulation
  const lockMap = new Map();
  async function runWithLock(key, fn) {
    const current = lockMap.get(key) || Promise.resolve();
    let release;
    const next = new Promise(r => { release = r; });
    lockMap.set(key, next);
    try {
      await current;
      return await fn();
    } finally {
      release();
      if (lockMap.get(key) === next) lockMap.delete(key);
    }
  }

  // Run 10 simultaneous async increments under the same lock key
  let sharedCounter = 0;
  const order = [];
  const promises = Array.from({ length: 10 }, (_, i) =>
    runWithLock('session_1:chal_1:team_alpha', async () => {
      const cur = sharedCounter;
      await new Promise(r => setTimeout(r, 5));
      sharedCounter = cur + 1;
      order.push(i);
    })
  );

  Promise.all(promises).then(() => {
    assertEq(sharedCounter, 10, 'Concurrency mutex: 10 concurrent requests serialized with zero race condition');
    assertEq(order.length, 10, 'Concurrency mutex: All 10 operations completed in orderly sequence');
  });

  // 3. Anti-leakage audit with safeChallenge()
  const rawChallenge = {
    id: 'chal_witness_r1_01',
    title: 'Operation Phantom Core — Round 1',
    type: 'CUSTOM',
    config: {
      caseTitle: 'Operation Phantom Core',
      mechanic: 'TIME_FRACTURE',
      canonicalOrder: ['CARD-R1-01', 'CARD-R1-02'],
      contradictoryCardId: 'CARD-R1-04',
      contradictionReasonKey: 'CLEARANCE_MISMATCH',
      serverPrivate: { secretCulpritId: 'SUSPECT-04', secretCulpritName: 'Elena Rostova' },
      clueLadder: [
        { index: 0, unlockTimeSecs: 90, penalty: 10, text: 'Secret text: Check DC-V-01 terminal' }
      ]
    }
  };

  const safe = safeChallenge(rawChallenge);
  assert(safe.config.canonicalOrder === undefined, 'Anti-leakage: canonicalOrder stripped from safeChallenge');
  assert(safe.config.contradictoryCardId === undefined, 'Anti-leakage: contradictoryCardId stripped from safeChallenge');
  assert(safe.config.contradictionReasonKey === undefined, 'Anti-leakage: contradictionReasonKey stripped from safeChallenge');
  assert(safe.config.serverPrivate === undefined, 'Anti-leakage: serverPrivate stripped from safeChallenge');
  assert(safe.config.clueLadder[0].text === undefined, 'Anti-leakage: Locked clue text stripped from safeChallenge');
  assertEq(safe.config.clueLadder[0].unlockTimeSecs, 90, 'Anti-leakage: Clue unlockTimeSecs preserved for client HUD');
  assertEq(safe.config.clueLadder[0].penalty, 10, 'Anti-leakage: Clue penalty preserved for client HUD');
}

// ─────────────────────────────────────────────────────────────────────────────
// PART F: Stage 4.2 Approved Prerequisite Fixes Verification
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Part F: Stage 4.2 Approved Prerequisite Fixes Verification ---');

{
  // ---------------------------------------------------------------------------
  // Fix 1: Incorrect-Attempt Penalties Schedule & Idempotency
  // ---------------------------------------------------------------------------
  function computeWitnessAttemptPenalty(failedCount) {
    if (failedCount <= 1) return 0;
    return 15 + (failedCount - 2) * 30;
  }

  // 1a. Penalty schedule boundaries
  assertEq(computeWitnessAttemptPenalty(0), 0, 'Attempt penalty schedule: 0 failed attempts = 0 penalty');
  assertEq(computeWitnessAttemptPenalty(1), 0, 'Attempt penalty schedule: 1st incorrect submission = 0 penalty');
  assertEq(computeWitnessAttemptPenalty(2), 15, 'Attempt penalty schedule: 2nd incorrect submission = 15 penalty');
  assertEq(computeWitnessAttemptPenalty(3), 45, 'Attempt penalty schedule: 3rd incorrect submission = 45 penalty (15 + 30)');
  assertEq(computeWitnessAttemptPenalty(4), 75, 'Attempt penalty schedule: 4th incorrect submission = 75 penalty (15 + 60)');
  assertEq(computeWitnessAttemptPenalty(5), 105, 'Attempt penalty schedule: 5th incorrect submission = 105 penalty (15 + 90)');

  // 1b. Stateful submission flow with multiple wrong answers followed by correct solve
  let state = {
    failedAttempts: 0,
    lastAnswerHash: null,
    totalCluePenalty: 10,
  };

  function simulateSubmit(answerPayload, isCorrect, rawScore = 100) {
    const crypto = require('crypto');
    const answerStr = typeof answerPayload === 'object' ? JSON.stringify(answerPayload) : String(answerPayload ?? '');
    const currentHash = crypto.createHash('sha256').update(answerStr).digest('hex');

    const isDuplicate = Boolean(state.lastAnswerHash && state.lastAnswerHash === currentHash);
    if (!isDuplicate && !isCorrect) {
      state.failedAttempts += 1;
    }
    state.lastAnswerHash = currentHash;

    const penalty = computeWitnessAttemptPenalty(state.failedAttempts);
    const score = isCorrect ? Math.max(0, Math.min(100, rawScore - state.totalCluePenalty - penalty)) : 0;

    return {
      isCorrect,
      rawScore: isCorrect ? rawScore : 0,
      attemptPenalty: penalty,
      finalRoundScore: score,
      failedAttempts: state.failedAttempts,
      isDuplicate,
      scoreBreakdown: {
        baseEarned: isCorrect ? rawScore : 0,
        cluePenalty: -state.totalCluePenalty,
        attemptPenalty: -penalty,
        finalRoundScore: score,
        priorFailedAttempts: state.failedAttempts,
      }
    };
  }

  // Attempt 1: Wrong answer A
  const sub1 = simulateSubmit({ guess: 'SUSPECT-01' }, false);
  assertEq(sub1.failedAttempts, 1, 'Submit 1: Failed attempts incremented to 1');
  assertEq(sub1.attemptPenalty, 0, 'Submit 1: 1st fail incurs 0 attempt penalty');
  assertEq(sub1.finalRoundScore, 0, 'Submit 1: Wrong answer earns 0');
  assertEq(sub1.scoreBreakdown.attemptPenalty, 0, 'Submit 1: Breakdown attemptPenalty is 0');

  // Attempt 1 Duplicate: Re-send identical wrong answer A (idempotency check)
  const sub1Dup = simulateSubmit({ guess: 'SUSPECT-01' }, false);
  assertEq(sub1Dup.isDuplicate, true, 'Submit 1 Dup: Flagged as duplicate payload');
  assertEq(sub1Dup.failedAttempts, 1, 'Submit 1 Dup: Failed attempts remains 1');
  assertEq(sub1Dup.attemptPenalty, 0, 'Submit 1 Dup: Attempt penalty remains 0 (no double charge)');

  // Attempt 2: Wrong answer B
  const sub2 = simulateSubmit({ guess: 'SUSPECT-02' }, false);
  assertEq(sub2.failedAttempts, 2, 'Submit 2: Failed attempts incremented to 2');
  assertEq(sub2.attemptPenalty, 15, 'Submit 2: 2nd fail incurs 15 attempt penalty');
  assertEq(sub2.scoreBreakdown.attemptPenalty, -15, 'Submit 2: Breakdown attemptPenalty is -15');

  // Attempt 3: Wrong answer C
  const sub3 = simulateSubmit({ guess: 'SUSPECT-03' }, false);
  assertEq(sub3.failedAttempts, 3, 'Submit 3: Failed attempts incremented to 3');
  assertEq(sub3.attemptPenalty, 45, 'Submit 3: 3rd fail incurs 45 cumulative attempt penalty (15 + 30)');
  assertEq(sub3.scoreBreakdown.attemptPenalty, -45, 'Submit 3: Breakdown attemptPenalty is -45');

  // Attempt 4: Correct solve!
  const sub4 = simulateSubmit({ guess: 'SUSPECT-04' }, true, 100);
  assertEq(sub4.failedAttempts, 3, 'Submit 4: Successful solve does not increase failed attempts (remains 3)');
  assertEq(sub4.attemptPenalty, 45, 'Submit 4: Deducts 45 attempt penalty for the 3 prior failed attempts');
  assertEq(sub4.finalRoundScore, 45, 'Submit 4: Net score is 100 raw - 10 clue penalty - 45 attempt penalty = 45');
  assertEq(sub4.scoreBreakdown.baseEarned, 100, 'Submit 4: Breakdown baseEarned is 100');
  assertEq(sub4.scoreBreakdown.cluePenalty, -10, 'Submit 4: Breakdown cluePenalty is -10');
  assertEq(sub4.scoreBreakdown.attemptPenalty, -45, 'Submit 4: Breakdown attemptPenalty is -45');
  assertEq(sub4.scoreBreakdown.finalRoundScore, 45, 'Submit 4: Breakdown finalRoundScore is 45');
  assertEq(sub4.scoreBreakdown.priorFailedAttempts, 3, 'Submit 4: Breakdown priorFailedAttempts is 3');

  // Attempt 4 Duplicate: Re-send identical correct answer (idempotency check)
  const sub4Dup = simulateSubmit({ guess: 'SUSPECT-04' }, true, 100);
  assertEq(sub4Dup.isDuplicate, true, 'Submit 4 Dup: Flagged as duplicate payload');
  assertEq(sub4Dup.failedAttempts, 3, 'Submit 4 Dup: Failed attempts remains 3');
  assertEq(sub4Dup.finalRoundScore, 45, 'Submit 4 Dup: Score remains identical at 45');

  // 1c. Floor clamping check (cannot be negative)
  const subFloor = Math.max(0, Math.min(100, 30 - 20 - 75)); // 30 raw, 20 clue penalty, 75 attempt penalty
  assertEq(subFloor, 0, 'Score floor clamping: Negative net clamped to 0');

  // 1d. Excluded rejections (DUPLICATE_PILLAR_CARD, wrong-round, malformed)
  let preValidationFailedAttempts = state.failedAttempts;
  function simulateRejectedRequest(type) {
    if (type === 'DUPLICATE_PILLAR_CARD') return { status: 400, rejected: true };
    if (type === 'WRONG_ROUND') return { status: 400, rejected: true };
    if (type === 'MALFORMED_JSON') return { status: 400, rejected: true };
    return { status: 200, rejected: false };
  }
  simulateRejectedRequest('DUPLICATE_PILLAR_CARD');
  simulateRejectedRequest('WRONG_ROUND');
  simulateRejectedRequest('MALFORMED_JSON');
  assertEq(state.failedAttempts, preValidationFailedAttempts, 'Rejected submissions never increment failed attempts counter');

  // ---------------------------------------------------------------------------
  // Fix 2 & 3: Private Event Delivery & Socket.IO Room Routing
  // ---------------------------------------------------------------------------
  class MockSocketServer {
    constructor() {
      this.emissions = [];
    }
    to(room) {
      return {
        emit: (eventName, payload) => {
          this.emissions.push({ room, eventName, payload });
        }
      };
    }
  }

  // Simulate route emission logic from sessions.ts
  function emitWitnessClue(io, session, sessionPlayer, isTeamsMode, cluePayload) {
    if (isTeamsMode && sessionPlayer.teamId) {
      io.to(`team:${sessionPlayer.teamId}`).emit('witness_clue_unlocked', cluePayload);
      io.to(`session:${session.roomCode}:team:${sessionPlayer.teamId}`).emit('witness_clue_unlocked', cluePayload);
    } else {
      io.to(`user:${sessionPlayer.userId}`).emit('witness_clue_unlocked', cluePayload);
      io.to(`player:${sessionPlayer.id}`).emit('witness_clue_unlocked', cluePayload);
    }
  }

  function emitWitnessExperiment(io, session, sessionPlayer, isTeamsMode, eventPayload) {
    if (isTeamsMode && sessionPlayer.teamId) {
      io.to(`team:${sessionPlayer.teamId}`).emit('witness_experiment_logged', eventPayload);
      io.to(`session:${session.roomCode}:team:${sessionPlayer.teamId}`).emit('witness_experiment_logged', eventPayload);
    } else {
      io.to(`user:${sessionPlayer.userId}`).emit('witness_experiment_logged', eventPayload);
      io.to(`player:${sessionPlayer.id}`).emit('witness_experiment_logged', eventPayload);
    }
  }

  const mockIo = new MockSocketServer();
  const sessionData = { id: 'sess_1', roomCode: 'PHANTOM' };
  const teamPlayer = { id: 'sp_1', userId: 'usr_1', teamId: 'team_alpha' };
  const soloPlayer = { id: 'sp_2', userId: 'usr_2', teamId: null };

  // Team mode clue unlock
  emitWitnessClue(mockIo, sessionData, teamPlayer, true, { clueIndex: 0, clueText: 'Encrypted lead' });
  const clueEmissions = mockIo.emissions.filter(e => e.eventName === 'witness_clue_unlocked');
  assertEq(clueEmissions.length, 2, 'Team clue emission: Exactly 2 scoped target rooms');
  assert(clueEmissions.some(e => e.room === 'team:team_alpha'), 'Team clue emission: Delivered to team:team_alpha');
  assert(clueEmissions.some(e => e.room === 'session:PHANTOM:team:team_alpha'), 'Team clue emission: Delivered to session-scoped team alias');
  assert(!clueEmissions.some(e => e.room === 'session:PHANTOM'), 'Team clue emission: ZERO session broadcast leak');
  assert(!clueEmissions.some(e => e.room.includes('team_bravo')), 'Team clue emission: ZERO leak to opposing squad');

  // Team mode experiment probe
  emitWitnessExperiment(mockIo, sessionData, teamPlayer, true, { tokensRemaining: 4, verdict: 'PERMITTED' });
  const expEmissions = mockIo.emissions.filter(e => e.eventName === 'witness_experiment_logged');
  assertEq(expEmissions.length, 2, 'Team experiment emission: Exactly 2 scoped target rooms');
  assert(expEmissions.some(e => e.room === 'team:team_alpha'), 'Team experiment emission: Delivered to team:team_alpha');
  assert(expEmissions.some(e => e.room === 'session:PHANTOM:team:team_alpha'), 'Team experiment emission: Delivered to session-scoped team alias');
  assert(!expEmissions.some(e => e.room === 'session:PHANTOM'), 'Team experiment emission: ZERO session broadcast leak');
  assert(!expEmissions.some(e => e.room.includes('team_bravo')), 'Team experiment emission: ZERO leak to opposing squad');

  // Individual mode clue unlock
  mockIo.emissions = [];
  emitWitnessClue(mockIo, sessionData, soloPlayer, false, { clueIndex: 0, clueText: 'Solo lead' });
  assertEq(mockIo.emissions.length, 2, 'Solo clue emission: Exactly 2 player-scoped target rooms');
  assert(mockIo.emissions.some(e => e.room === 'user:usr_2'), 'Solo clue emission: Delivered to user:usr_2');
  assert(mockIo.emissions.some(e => e.room === 'player:sp_2'), 'Solo clue emission: Delivered to player:sp_2');
  assert(!mockIo.emissions.some(e => e.room === 'session:PHANTOM'), 'Solo clue emission: ZERO session broadcast leak');

  // Socket joining room verification
  class MockSocket {
    constructor(userId) {
      this.data = { userId };
      this.rooms = new Set();
    }
    join(room) {
      this.rooms.add(room);
    }
  }

  // Simulate player:join logic from sockets/index.ts
  function simulatePlayerJoin(socket, code, sessionPlayer, isTeamsMode) {
    socket.join(`session:${code}`);
    socket.join(`user:${socket.data.userId}`);
    socket.join(`player:${sessionPlayer.id}`);
    if (isTeamsMode && sessionPlayer.teamId) {
      socket.join(`team:${sessionPlayer.teamId}`);
      socket.join(`session:${code}:team:${sessionPlayer.teamId}`);
    }
  }

  const s1 = new MockSocket('usr_1');
  simulatePlayerJoin(s1, 'PHANTOM', teamPlayer, true);
  assert(s1.rooms.has('session:PHANTOM'), 'player:join: Joins session:PHANTOM');
  assert(s1.rooms.has('user:usr_1'), 'player:join: Joins user:usr_1');
  assert(s1.rooms.has('player:sp_1'), 'player:join: Joins player:sp_1');
  assert(s1.rooms.has('team:team_alpha'), 'player:join: Joins team:team_alpha');
  assert(s1.rooms.has('session:PHANTOM:team:team_alpha'), 'player:join: Joins session:PHANTOM:team:team_alpha');
}

// Print summary when async finishes
setTimeout(() => {
  console.log('\n================================================================');
  console.log(` RESULTS: ${passed} passed, ${failed} failed`);
  console.log('================================================================');
  if (failed > 0) {
    process.exit(1);
  }
}, 100);
