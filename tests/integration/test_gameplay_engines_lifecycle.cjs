/**
 * tests/integration/test_gameplay_engines_lifecycle.cjs
 *
 * Comprehensive Lifecycle & Validator Verification Suite for All Playable Game Engines:
 *   1. QUIZ & RAPID_FIRE
 *   2. THE_WITNESS
 *   3. ROGUE_SCANNER
 *   4. SIGNAL_ROUTER
 *   5. SILENT_MISSION
 *   6. THE_THRESHOLD
 *   7. BUG_HUNT
 *   8. DATA_HUNT
 *   9. LOGIC_HEIST
 *  10. COMING_SOON_TEMPLATES lifecycle guards
 */

'use strict';

const assert = require('assert');
const path = require('path');

// Register ts-node for direct module verification
require('../../server/node_modules/ts-node').register({
  transpileOnly: true,
  compilerOptions: {
    module: 'CommonJS',
    moduleResolution: 'node',
    ignoreDeprecations: '6.0',
  },
});

const { registry, isTemplatePlayable, PLAYABLE_TEMPLATES } = require('../../server/src/engine/TemplateRegistry');
const { Validator } = require('../../server/src/engine/Validator');
const { preflightGameForHosting } = require('../../server/src/services/sessionLifecycle');
const { SCANNER_CONFIG } = require('../../scripts/seeds/seed_rogue_scanner.cjs');
const { OP1_FIBER_BURST } = require('../../scripts/seeds/seed_signal_router.cjs');
const { OP1_COLD_BOOT } = require('../../scripts/seeds/seed_silent_mission.cjs');
const { THRESHOLD_CONFIG } = require('../../scripts/seeds/seed_the_threshold.cjs');
const { CASE_17_SCHOLARSHIP } = require('../../scripts/seeds/seed_bug_hunt.cjs');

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

function check(cond, msg) {
  if (cond) ok(msg);
  else bad(msg);
}

async function run() {
  console.log('==================================================================');
  console.log('🎮 ALL PLAYABLE GAME ENGINES — LIFECYCLE & VALIDATOR VERIFICATION');
  console.log('==================================================================\n');

  // ── 1. QUIZ & RAPID FIRE ───────────────────────────────────────────
  console.log('--- [1/10] QUIZ & RAPID_FIRE Engines ---');
  check(isTemplatePlayable('QUIZ'), 'QUIZ is verified playable in TemplateRegistry');
  check(isTemplatePlayable('RAPID_FIRE'), 'RAPID_FIRE is verified playable in TemplateRegistry');

  const quizValid = Validator.validate('MULTIPLE_CHOICE', {
    challengeConfig: { answer: 'B', options: ['Apple', 'Banana', 'Cherry', 'Date'] },
    submission: 'B',
  });
  check(quizValid.isCorrect === true, 'Quiz single choice correct answer accepted');

  const quizWrong = Validator.validate('MULTIPLE_CHOICE', {
    challengeConfig: { answer: 'B', options: ['Apple', 'Banana', 'Cherry', 'Date'] },
    submission: 'C',
  });
  check(quizWrong.isCorrect === false, 'Quiz single choice incorrect answer rejected');

  // ── 2. THE WITNESS ─────────────────────────────────────────────────
  console.log('\n--- [2/10] THE_WITNESS Engine ---');
  check(isTemplatePlayable('THE_WITNESS'), 'THE_WITNESS is verified playable in TemplateRegistry');
  const witnessTemplate = registry.getTemplate('THE_WITNESS');
  check(witnessTemplate.status === 'AVAILABLE', 'THE_WITNESS status is AVAILABLE');
  check(witnessTemplate.challengeSchema.validationType === 'THE_WITNESS', 'Validation type is THE_WITNESS');

  // ── 3. ROGUE SCANNER ───────────────────────────────────────────────
  console.log('\n--- [3/10] ROGUE_SCANNER Engine ---');
  check(isTemplatePlayable('ROGUE_SCANNER'), 'ROGUE_SCANNER is verified playable in TemplateRegistry');
  const scannerTemplate = registry.getTemplate('ROGUE_SCANNER');
  check(scannerTemplate.status === 'AVAILABLE', 'ROGUE_SCANNER status is AVAILABLE');
  check(scannerTemplate.challengeSchema.validationType === 'ROGUE_SCANNER', 'Validation type is ROGUE_SCANNER');

  const validScannerResult = Validator.validateRogueScanner({
    challengeConfig: SCANNER_CONFIG,
    submission: JSON.stringify({
      anomalousEventId: 'EVT-11',
      anomalyMechanism: 'PERIODIC_BEACON',
    }),
  });
  check(validScannerResult.isCorrect === true, 'Rogue scanner identifies periodic beacon EVT-11');

  const invalidScannerResult = Validator.validateRogueScanner({
    challengeConfig: SCANNER_CONFIG,
    submission: JSON.stringify({
      anomalousEventId: 'EVT-08', // Benign false positive
      anomalyMechanism: 'RANDOM_SPIKE',
    }),
  });
  check(invalidScannerResult.isCorrect === false, 'Rogue scanner rejects false positive accusation EVT-08');

  // ── 4. SIGNAL ROUTER ───────────────────────────────────────────────
  console.log('\n--- [4/10] SIGNAL_ROUTER Engine ---');
  check(isTemplatePlayable('SIGNAL_ROUTER'), 'SIGNAL_ROUTER is verified playable in TemplateRegistry');
  const routerTemplate = registry.getTemplate('SIGNAL_ROUTER');
  check(routerTemplate.status === 'AVAILABLE', 'SIGNAL_ROUTER status is AVAILABLE');

  const optimalRoute = ['NODE_TX', 'NODE_N1', 'NODE_N3', 'NODE_RX'];
  const simOptimal = Validator.simulateSignalRoute(OP1_FIBER_BURST, optimalRoute);
  check(simOptimal.isValidPath === true, 'Optimal path [TX->N1->N3->RX] is a valid topological sequence');
  check(simOptimal.isSuccess === true, 'Optimal path delivers stream within latency deadline and zero loss');

  const congestedRoute = ['NODE_TX', 'NODE_N2', 'NODE_N4', 'NODE_RX'];
  const simCongested = Validator.simulateSignalRoute(OP1_FIBER_BURST, congestedRoute);
  check(simCongested.isSuccess === false, 'Congested copper path [TX->N2->N4->RX] detects buffer overflow failure');

  // ── 5. SILENT MISSION ──────────────────────────────────────────────
  console.log('\n--- [5/10] SILENT_MISSION Engine ---');
  check(isTemplatePlayable('SILENT_MISSION'), 'SILENT_MISSION is verified playable in TemplateRegistry');
  const missionTemplate = registry.getTemplate('SILENT_MISSION');
  check(missionTemplate.status === 'AVAILABLE', 'SILENT_MISSION status is AVAILABLE');

  const validActionPlan = [
    { slot: 0, actionId: 'STEP_UP_TRANSFORMER' }, // Cost 15 -> 480V_MAIN
    { slot: 1, actionId: 'ALIGN_OPTICAL_FIBER' },  // Cost 10 -> FIBER_LINK ONLINE
    { slot: 2, actionId: 'LOAD_CIPHER_KEYS' },     // Cost 10 -> CIPHER_CORE READY
    { slot: 3, actionId: 'INITIALIZE_TERMINAL' },  // Cost 5  -> ACCESS_TERMINAL AUTHENTICATED
  ];
  const simMission = Validator.simulateMissionPlan(OP1_COLD_BOOT, validActionPlan);
  check(simMission.isSuccess === true, 'Mission action plan clears all causal DAG prerequisites');
  check(simMission.remainingBattery === 0, 'Battery budget accurately consumed: 40 - (15+10+10+5) = 0 remaining');

  const invalidMissionPlan = [
    { slot: 0, actionId: 'ALIGN_OPTICAL_FIBER' }, // Fails: Requires 480V_MAIN first!
  ];
  const simMissionFail = Validator.simulateMissionPlan(OP1_COLD_BOOT, invalidMissionPlan);
  check(simMissionFail.isSuccess === false, 'Premature action rejected when prerequisites are unfulfilled');

  // ── 6. THE THRESHOLD ───────────────────────────────────────────────
  console.log('\n--- [6/10] THE_THRESHOLD Engine ---');
  check(isTemplatePlayable('THE_THRESHOLD'), 'THE_THRESHOLD is verified playable in TemplateRegistry');
  const thresholdTemplate = registry.getTemplate('THE_THRESHOLD');
  check(thresholdTemplate.status === 'AVAILABLE', 'THE_THRESHOLD status is AVAILABLE');

  const evalOptimal = Validator.evaluateThreshold(THRESHOLD_CONFIG, 52, 1);
  check(evalOptimal.withinBudget === true, 'Threshold 52 strictly satisfies safety budget ceiling');
  check(evalOptimal.fn + evalOptimal.fp + evalOptimal.tn + evalOptimal.tp === 100, 'Confusion matrix sums to 100');

  const evalBad = Validator.evaluateThreshold(THRESHOLD_CONFIG, 100, 1);
  check(evalBad.withinBudget === false, 'Threshold 100 causes severe False Negative penalty exceeding budget');

  // ── 7. BUG HUNT ────────────────────────────────────────────────────
  console.log('\n--- [7/10] BUG_HUNT Engine ---');
  check(isTemplatePlayable('BUG_HUNT'), 'BUG_HUNT is verified playable in TemplateRegistry');
  const bugHuntTemplate = registry.getTemplate('BUG_HUNT');
  check(bugHuntTemplate.status === 'AVAILABLE', 'BUG_HUNT status is AVAILABLE');

  // Rule patch validation
  const validPatchSubmission = JSON.stringify({
    patchedRuleId: 'rule_b',
    patch: { threshold: 75 },
  });
  const patchResult = Validator.validateBugHunt({
    challengeConfig: CASE_17_SCHOLARSHIP,
    submission: validPatchSubmission,
  });
  check(patchResult.isCorrect === true, 'Patching rule_b threshold to 75 passes all regression test cases');
  check(patchResult.details?.allPassed === true, 'allPassed flag is true on regression test suite');

  const flawedPatchSubmission = JSON.stringify({
    patchedRuleId: 'rule_b',
    patch: { threshold: 60 },
  });
  const flawedResult = Validator.validateBugHunt({
    challengeConfig: CASE_17_SCHOLARSHIP,
    submission: flawedPatchSubmission,
  });
  check(flawedResult.isCorrect === false, 'Flawed patch threshold: 60 is rejected');
  check(flawedResult.details?.allPassed === false, 'allPassed flag is false on flawed patch');

  // ── 8. DATA HUNT ───────────────────────────────────────────────────
  console.log('\n--- [8/10] DATA_HUNT Engine ---');
  check(isTemplatePlayable('DATA_HUNT'), 'DATA_HUNT is verified playable in TemplateRegistry');

  const dataHuntValid = Validator.validateDataHunt({
    challengeConfig: { correct: 'srv-beta', field: 'hostname' },
    submission: '  SRV-BETA  ',
  });
  check(dataHuntValid.isCorrect === true, 'Data hunt accepts whitespace-padded and case-insensitive answer');

  const dataHuntWrong = Validator.validateDataHunt({
    challengeConfig: { correct: 'srv-beta', field: 'hostname' },
    submission: 'srv-alpha',
  });
  check(dataHuntWrong.isCorrect === false, 'Data hunt rejects mismatched answer');

  // ── 9. LOGIC HEIST ─────────────────────────────────────────────────
  console.log('\n--- [9/10] LOGIC_HEIST Engine ---');
  check(isTemplatePlayable('LOGIC_HEIST'), 'LOGIC_HEIST is verified playable in TemplateRegistry');
  const logicTemplate = registry.getTemplate('LOGIC_HEIST');
  check(logicTemplate.status === 'AVAILABLE', 'LOGIC_HEIST status is AVAILABLE');

  // ── 10. COMING SOON TEMPLATES PROTECTION ──────────────────────────
  console.log('\n--- [10/10] COMING SOON TEMPLATES PROTECTION ---');
  const comingSoonTemplates = [
    'CHAIN_REACTION',
    'MATCH',
    'ARRANGE',
    'TEXT_INPUT',
    'TREASURE_HUNT',
    'TEAM_CHALLENGE',
    'PACKET_RELAY',
    'PROMPT_BATTLE',
  ];

  for (const t of comingSoonTemplates) {
    check(isTemplatePlayable(t) === false, `Template ${t} is NOT playable`);
    const preflight = await preflightGameForHosting({ template: t, challenges: [{ id: '1' }] });
    check(preflight.ok === false, `Preflight hosting rejects ${t} game instance`);
  }

  console.log('\n==================================================================');
  console.log(`RESULTS: ${passed} passed, ${failed} failed`);
  console.log('==================================================================');
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
