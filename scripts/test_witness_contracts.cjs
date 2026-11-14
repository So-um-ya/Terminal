#!/usr/bin/env node
/**
 * scripts/test_witness_contracts.cjs
 *
 * Stage 2 pure-logic unit tests for THE WITNESS configuration contracts,
 * seed validation helper (validateWitnessSeedContracts), and secret stripping (safeChallenge).
 *
 * ZERO DATABASE MUTATIONS — stateless execution.
 * Run: node scripts/test_witness_contracts.cjs
 */

'use strict';

const path = require('path');

// Register ts-node so we can load TypeScript seed definitions cleanly
try {
  require('../server/node_modules/ts-node/register');
} catch (e) {
  try {
    require('ts-node/register');
  } catch (err) {
    console.error('Failed to load ts-node/register:', err.message);
    process.exit(1);
  }
}

const {
  CASE_FILES,
  validateWitnessSeedContracts,
  buildChallengeConfig,
  CANONICAL_CULPRIT_ID,
  CANONICAL_CULPRIT_NAME,
} = require('./seed-witness-mystery.ts');

const { safeChallenge } = require('../server/dist/services/sessionService');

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

function assertThrows(fn, expectedSubstring, label) {
  try {
    fn();
    console.error(`  ✗ FAIL: ${label} — expected throw containing "${expectedSubstring}", but no error was thrown`);
    failed++;
  } catch (err) {
    if (!expectedSubstring || err.message.includes(expectedSubstring)) {
      console.log(`  ✓ ${label} (threw: ${err.message})`);
      passed++;
    } else {
      console.error(`  ✗ FAIL: ${label} — error message "${err.message}" did not contain "${expectedSubstring}"`);
      failed++;
    }
  }
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

console.log('================================================================');
console.log(' THE WITNESS: STAGE 2 CONFIGURATION CONTRACTS & SECRET STRIPPING');
console.log('================================================================');

// ═════════════════════════════════════════════════════════════════════════════
// PART A: Positive Validation of Canonical CASE_FILES
// ═════════════════════════════════════════════════════════════════════════════
console.log('\n[Part A] Canonical CASE_FILES Contract Validation');

assert(Array.isArray(CASE_FILES), 'CASE_FILES is an array');
assertEq(CASE_FILES.length, 5, 'Exactly 5 rounds in CASE_FILES');

// Pure contract validation must pass with zero errors
let validationThrew = false;
try {
  validateWitnessSeedContracts(CASE_FILES);
} catch (err) {
  validationThrew = true;
  console.error('Unexpected validation error:', err.message);
}
assert(!validationThrew, 'validateWitnessSeedContracts(CASE_FILES) succeeds cleanly');

// Check round-by-round canonical metadata
const expectedMechanics = [
  'TIME_FRACTURE',
  'LIAR_PROTOCOL',
  'BLACK_BOX',
  'CHAIN_REACTION',
  'PERFECT_ACCUSATION',
];
const expectedBudgets = [5, 5, 5, 4, 4];

CASE_FILES.forEach((c, idx) => {
  assertEq(c.position, idx, `Round ${idx + 1} position is ${idx}`);
  assertEq(c.version, '1.0.0', `Round ${idx + 1} version is 1.0.0`);
  assertEq(c.mechanic, expectedMechanics[idx], `Round ${idx + 1} mechanic is ${expectedMechanics[idx]}`);
  assertEq(c.questionBudget, expectedBudgets[idx], `Round ${idx + 1} legacy questionBudget is ${expectedBudgets[idx]}`);
  assertEq(c.secret, CANONICAL_CULPRIT_ID, `Round ${idx + 1} secret is ${CANONICAL_CULPRIT_ID}`);
  assertEq(c.serverPrivate.secretCulpritId, CANONICAL_CULPRIT_ID, `Round ${idx + 1} serverPrivate culprit ID is ${CANONICAL_CULPRIT_ID}`);
  assertEq(c.serverPrivate.secretCulpritName, CANONICAL_CULPRIT_NAME, `Round ${idx + 1} serverPrivate culprit name is ${CANONICAL_CULPRIT_NAME}`);

  assert(Array.isArray(c.clueLadder), `Round ${idx + 1} has clueLadder array`);
  assertEq(c.clueLadder.length, 3, `Round ${idx + 1} clueLadder has exactly 3 tiers`);
  assertEq(c.clueLadder[0].unlockTimeSecs, 90, `Round ${idx + 1} clue 1 unlocks at 90s`);
  assertEq(c.clueLadder[0].penalty, 10, `Round ${idx + 1} clue 1 penalty is 10`);
  assertEq(c.clueLadder[1].penalty, 20, `Round ${idx + 1} clue 2 penalty is 20`);
  assertEq(c.clueLadder[2].penalty, 30, `Round ${idx + 1} clue 3 penalty is 30`);
  assert(c.clueLadder.every(clue => typeof clue.text === 'string' && clue.text.length > 10), `Round ${idx + 1} clues all have descriptive text`);
});

// Round 1 Specifics
const r1 = CASE_FILES[0];
assertEq(r1.eventCards.length, 8, 'Round 1 has 8 eventCards');
assertEq(r1.canonicalOrder.length, 8, 'Round 1 has 8 cards in canonicalOrder');
assertEq(r1.simultaneousPair.length, 2, 'Round 1 simultaneousPair has 2 cards (04 & 05)');
assertEq(r1.contradictoryCardId, 'CARD-R1-04', 'Round 1 contradictoryCardId is CARD-R1-04');
assertEq(r1.contradictionReasonKey, 'CLEARANCE_MISMATCH', 'Round 1 contradictionReasonKey is CLEARANCE_MISMATCH');
assert(r1.validSequences.length >= 2, 'Round 1 has at least 2 valid sequences');

// Round 2 Specifics
const r2 = CASE_FILES[1];
assertEq(r2.statementTable.length, 7, 'Round 2 has 7 suspect statements');
const r2True = r2.statementTable.filter(s => s.classification === 'VERIFIED_TRUE').length;
const r2False = r2.statementTable.filter(s => s.classification === 'FALSE').length;
const r2Unverified = r2.statementTable.filter(s => s.classification === 'UNVERIFIED').length;
assertEq(r2True, 4, 'Round 2 has exactly 4 VERIFIED_TRUE statements');
assertEq(r2False, 1, 'Round 2 has exactly 1 FALSE statement (Elena Rostova)');
assertEq(r2Unverified, 2, 'Round 2 has exactly 2 UNVERIFIED statements');
assertEq(r2.facts.length, 5, 'Round 2 has exactly 5 independent facts');
assertEq(r2.perjuredStatementId, 'ST-04', 'Round 2 perjuredStatementId is ST-04');
assertEq(r2.perjuryContradictingFactId, 'FACT-D', 'Round 2 perjuryContradictingFactId is FACT-D');

// Round 3 Specifics
const r3 = CASE_FILES[2];
assertEq(r3.experimentTokenBudget, 5, 'Round 3 experimentTokenBudget is approved 5 tokens');
assertEq(r3.questionBudget, 5, 'Round 3 legacy questionBudget remains 5');
assertEq(r3.canonicalProbes.length, 5, 'Round 3 has exactly 5 canonical probes');
assertEq(r3.hypotheses.length, 3, 'Round 3 has 3 competing hypotheses');
assertEq(r3.correctHypothesisId, 'HYPOTHESIS-2', 'Round 3 correctHypothesisId is HYPOTHESIS-2');
assertEq(r3.correctOperativeId, CANONICAL_CULPRIT_ID, 'Round 3 correctOperativeId is Elena Rostova');
assertEq(r3.probeGatewayRules.defaultAction, 'DROP', 'Round 3 probeGatewayRules defaultAction is DROP');

// Round 4 Specifics
const r4 = CASE_FILES[3];
assertEq(r4.nodes.length, 10, 'Round 4 has exactly 10 nodes (7 causal + 3 distractors)');
assertEq(r4.requiredEdges.length, 7, 'Round 4 has exactly 7 required causal edges');
assertEq(r4.distractorNodeIds.length, 3, 'Round 4 has exactly 3 distractorNodeIds');
assert(r4.distractorNodeIds.includes('NODE-D1'), 'Round 4 distractors include NODE-D1');
assert(r4.distractorNodeIds.includes('NODE-D2'), 'Round 4 distractors include NODE-D2');
assert(r4.distractorNodeIds.includes('NODE-D3'), 'Round 4 distractors include NODE-D3');

// Round 5 Specifics
const r5 = CASE_FILES[4];
assertEq(r5.correctCulpritId, CANONICAL_CULPRIT_ID, 'Round 5 correctCulpritId is Elena Rostova');
assertEq(r5.evidencePillars.slots.length, 4, 'Round 5 has 4 indictment slots');
assertEq(r5.evidencePillars.cards.length, 8, 'Round 5 has 8 evidence cards (4 valid + 4 distractors)');
const r5ValidCards = r5.evidencePillars.cards.filter(c => c.isCorrect).length;
const r5DistractorCards = r5.evidencePillars.cards.filter(c => c.isDistractor).length;
assertEq(r5ValidCards, 4, 'Round 5 has 4 valid pillar cards');
assertEq(r5DistractorCards, 4, 'Round 5 has 4 distractor cards');
assertEq(Object.keys(r5.pillarAnswerKey).length, 4, 'Round 5 pillarAnswerKey has 4 slot entries');

// ═════════════════════════════════════════════════════════════════════════════
// PART B: Negative Contract Validation Tests
// ═════════════════════════════════════════════════════════════════════════════
console.log('\n[Part B] Negative Contract Validation Edge Cases');

// 1. Invalid Case count
assertThrows(() => {
  const bad = deepClone(CASE_FILES).slice(0, 4);
  validateWitnessSeedContracts(bad);
}, 'Expected exactly 5 cases', 'Rejects fewer than 5 case files');

// 2. Invalid Version
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[0].version = '0.9.0';
  validateWitnessSeedContracts(bad);
}, 'version must be \'1.0.0\'', 'Rejects unversioned or invalid version');

// 3. Altered Legacy questionBudget
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[3].questionBudget = 5; // Round 4 must be 4
  validateWitnessSeedContracts(bad);
}, 'legacy questionBudget must be 4', 'Rejects altered legacy questionBudget for Round 4');

// 4. Bad clue ladder penalties
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[0].clueLadder[0].penalty = 15; // Must be 10
  validateWitnessSeedContracts(bad);
}, 'penalty must be 10', 'Rejects non-conforming clue penalty');

// 5. Bad clue unlock time
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[1].clueLadder[0].unlockTimeSecs = 60; // Must be 90
  validateWitnessSeedContracts(bad);
}, 'unlockTimeSecs must be 90', 'Rejects clue unlock time not equal to 90 seconds');

// 6. Round 1: Duplicate card IDs
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[0].eventCards[1].id = bad[0].eventCards[0].id;
  validateWitnessSeedContracts(bad);
}, 'eventCard IDs must be unique', 'Round 1: Rejects duplicate event card IDs');

// 7. Round 1: Wrong contradiction card
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[0].contradictoryCardId = 'CARD-R1-07';
  validateWitnessSeedContracts(bad);
}, 'contradictoryCardId must be \'CARD-R1-04\'', 'Round 1: Rejects wrong contradiction card');

// 8. Round 2: Classification distribution mismatch (5 true instead of 4)
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[1].statementTable[3].classification = 'VERIFIED_TRUE'; // ST-04 was FALSE
  validateWitnessSeedContracts(bad);
}, 'statement classifications must be exactly 4 VERIFIED_TRUE', 'Round 2: Rejects statement table without exactly 4 true, 1 lie, 2 unverified');

// 9. Round 2: Reference to non-existent fact ID
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[1].statementTable[0].corroboratingFactIds = ['FACT-Z'];
  validateWitnessSeedContracts(bad);
}, 'references non-existent fact FACT-Z', 'Round 2: Rejects statement referencing non-existent fact');

// 10. Round 3: Altered experiment token budget
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[2].experimentTokenBudget = 4; // Must be 5
  validateWitnessSeedContracts(bad);
}, 'experimentTokenBudget must be 5', 'Round 3: Rejects experiment token budget != 5');

// 11. Round 3: Duplicate probe IDs
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[2].canonicalProbes[1].id = bad[2].canonicalProbes[0].id;
  validateWitnessSeedContracts(bad);
}, 'probe IDs must be unique', 'Round 3: Rejects duplicate canonical probe IDs');

// 12. Round 4: Edge connecting distractor node
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[3].requiredEdges[0].to = 'NODE-D1';
  validateWitnessSeedContracts(bad);
}, 'requiredEdge must not connect distractor node', 'Round 4: Rejects edge incident to distractor node');

// 13. Round 5: Evidence card distractor imbalance (5 valid, 3 distractors)
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[4].evidencePillars.cards[4].isCorrect = true;
  bad[4].evidencePillars.cards[4].isDistractor = false;
  validateWitnessSeedContracts(bad);
}, 'must have 4 valid cards and 4 distractor cards', 'Round 5: Rejects pillar deck not partitioned into 4 valid + 4 distractors');

// 14. Round 5: Wrong canonical culprit
assertThrows(() => {
  const bad = deepClone(CASE_FILES);
  bad[4].correctCulpritId = 'SUSPECT-03';
  validateWitnessSeedContracts(bad);
}, 'correctCulpritId must be \'SUSPECT-04\'', 'Round 5: Rejects wrong canonical culprit ID');

// ═════════════════════════════════════════════════════════════════════════════
// PART C: buildChallengeConfig Construction
// ═════════════════════════════════════════════════════════════════════════════
console.log('\n[Part C] buildChallengeConfig Construction Verification');

CASE_FILES.forEach((c, idx) => {
  const built = buildChallengeConfig(c);
  assertEq(built.version, '1.0.0', `Round ${idx + 1} built config has version 1.0.0`);
  assertEq(built.mechanic, expectedMechanics[idx], `Round ${idx + 1} built config has mechanic ${expectedMechanics[idx]}`);
  assertEq(built.caseTitle, c.caseTitle, `Round ${idx + 1} built config preserves caseTitle`);
  assertEq(built.questionBudget, expectedBudgets[idx], `Round ${idx + 1} built config preserves questionBudget`);
  assertEq(built.secret, CANONICAL_CULPRIT_ID, `Round ${idx + 1} built config preserves secret`);
  assertEq(built.clueLadder.length, 3, `Round ${idx + 1} built config includes clueLadder`);
  assert(built.serverPrivate !== undefined, `Round ${idx + 1} built config includes serverPrivate`);
});

// ═════════════════════════════════════════════════════════════════════════════
// PART D: safeChallenge Secret Stripping (Anti-Leakage Verification)
// ═════════════════════════════════════════════════════════════════════════════
console.log('\n[Part D] safeChallenge Anti-Leakage Verification Across All 5 Rounds');

CASE_FILES.forEach((c, idx) => {
  const rawChallenge = {
    id: `chal-r${idx + 1}`,
    title: c.title,
    prompt: c.prompt,
    points: c.points,
    timeLimit: c.timeLimit,
    config: buildChallengeConfig(c),
  };

  const safe = safeChallenge(rawChallenge);

  // Common anti-leakage checks across all rounds
  assertEq(safe.config.serverPrivate, undefined, `Round ${idx + 1}: serverPrivate is stripped`);
  assertEq(safe.config.secret, undefined, `Round ${idx + 1}: legacy secret is stripped`);
  assertEq(safe.config.culpritId, undefined, `Round ${idx + 1}: legacy culpritId is stripped`);
  assertEq(safe.config.secretCulpritId, undefined, `Round ${idx + 1}: secretCulpritId is stripped`);

  // Clue text stripping check: Metadata must remain, text must be stripped
  assert(Array.isArray(safe.config.clueLadder), `Round ${idx + 1}: clueLadder exists in safeConfig`);
  assertEq(safe.config.clueLadder.length, 3, `Round ${idx + 1}: clueLadder has 3 tiers`);
  safe.config.clueLadder.forEach((clue, cIdx) => {
    assertEq(clue.text, undefined, `Round ${idx + 1} clue ${cIdx}: clue.text is stripped`);
    assertEq(clue.clueText, undefined, `Round ${idx + 1} clue ${cIdx}: clue.clueText is stripped`);
    assertEq(clue.unlockTimeSecs, 90, `Round ${idx + 1} clue ${cIdx}: unlockTimeSecs=90 preserved`);
    assert(clue.penalty > 0, `Round ${idx + 1} clue ${cIdx}: penalty preserved`);
  });

  // Public gameplay fields must be preserved
  assertEq(safe.title, c.title, `Round ${idx + 1}: title preserved`);
  assertEq(safe.prompt, c.prompt, `Round ${idx + 1}: prompt preserved`);
  assertEq(safe.config.caseTitle, c.caseTitle, `Round ${idx + 1}: caseTitle preserved`);
  assertEq(safe.config.questionBudget, c.questionBudget, `Round ${idx + 1}: questionBudget preserved`);
  assertEq(safe.config.suspects.length, 7, `Round ${idx + 1}: 7 suspects preserved`);

  // Round-specific secret stripping:
  if (idx === 0) {
    // Round 1 (TIME_FRACTURE)
    assertEq(safe.config.contradictoryCardId, undefined, 'Round 1: contradictoryCardId is stripped');
    assertEq(safe.config.contradictionReasonKey, undefined, 'Round 1: contradictionReasonKey is stripped');
    assertEq(safe.config.correctContradictionOption, undefined, 'Round 1: correctContradictionOption is stripped');
    assertEq(safe.config.canonicalOrder, undefined, 'Round 1: canonicalOrder is stripped');
    assertEq(safe.config.validSequences, undefined, 'Round 1: validSequences is stripped');
    assertEq(safe.config.eventCards.length, 8, 'Round 1: eventCards preserved for UI rendering');
    assert(Array.isArray(safe.config.contradictionOptions), 'Round 1: contradictionOptions preserved for UI');
    safe.config.contradictionOptions.forEach((opt, oIdx) => {
      assertEq(opt.isCorrect, undefined, `Round 1 option ${oIdx}: isCorrect flag is stripped`);
      assert(typeof opt.text === 'string', `Round 1 option ${oIdx}: text preserved`);
    });
  }

  if (idx === 1) {
    // Round 2 (LIAR_PROTOCOL)
    assertEq(safe.config.statementAnswerKey, undefined, 'Round 2: statementAnswerKey is stripped');
    assertEq(safe.config.perjuredStatementId, undefined, 'Round 2: perjuredStatementId is stripped');
    assertEq(safe.config.perjuryContradictingFactId, undefined, 'Round 2: perjuryContradictingFactId is stripped');
    assertEq(safe.config.statementTable.length, 7, 'Round 2: statementTable preserved for UI');
    safe.config.statementTable.forEach((st, sIdx) => {
      assertEq(st.classification, undefined, `Round 2 statement ${sIdx}: classification is stripped`);
      assertEq(st.isLie, undefined, `Round 2 statement ${sIdx}: isLie is stripped`);
      assertEq(st.corroboratingFactIds, undefined, `Round 2 statement ${sIdx}: corroboratingFactIds is stripped`);
      assertEq(st.contradictingFactIds, undefined, `Round 2 statement ${sIdx}: contradictingFactIds is stripped`);
      assert(typeof st.text === 'string', `Round 2 statement ${sIdx}: text preserved`);
    });
    assertEq(safe.config.facts.length, 5, 'Round 2: facts preserved for player inspection');
  }

  if (idx === 2) {
    // Round 3 (BLACK_BOX)
    assertEq(safe.config.probeGatewayRules, undefined, 'Round 3: probeGatewayRules is stripped');
    assertEq(safe.config.correctHypothesisId, undefined, 'Round 3: correctHypothesisId is stripped');
    assertEq(safe.config.correctOperativeId, undefined, 'Round 3: correctOperativeId is stripped');
    assertEq(safe.config.experimentTokenBudget, 5, 'Round 3: experimentTokenBudget preserved');
    assert(Array.isArray(safe.config.hypotheses), 'Round 3: hypotheses preserved for UI');
    safe.config.hypotheses.forEach((h, hIdx) => {
      assertEq(h.isCorrect, undefined, `Round 3 hypothesis ${hIdx}: isCorrect is stripped`);
      assert(typeof h.text === 'string', `Round 3 hypothesis ${hIdx}: text preserved`);
    });
  }

  if (idx === 3) {
    // Round 4 (CHAIN_REACTION)
    assertEq(safe.config.requiredEdges, undefined, 'Round 4: requiredEdges is stripped');
    assertEq(safe.config.distractorNodeIds, undefined, 'Round 4: distractorNodeIds is stripped');
    assertEq(safe.config.nodes.length, 10, 'Round 4: all 10 nodes preserved for canvas');
    safe.config.nodes.forEach((n, nIdx) => {
      assertEq(n.isDistractor, undefined, `Round 4 node ${nIdx}: isDistractor is stripped`);
      assertEq(n.isDecoy, undefined, `Round 4 node ${nIdx}: isDecoy is stripped`);
      assert(typeof n.label === 'string', `Round 4 node ${nIdx}: label preserved`);
    });
  }

  if (idx === 4) {
    // Round 5 (PERFECT_ACCUSATION)
    assertEq(safe.config.correctCulpritId, undefined, 'Round 5: correctCulpritId is stripped');
    assertEq(safe.config.pillarAnswerKey, undefined, 'Round 5: pillarAnswerKey is stripped');
    assertEq(safe.config.evidencePillars.slots.length, 4, 'Round 5: slots preserved');
    assertEq(safe.config.evidencePillars.cards.length, 8, 'Round 5: cards preserved');
    safe.config.evidencePillars.cards.forEach((card, cIdx) => {
      assertEq(card.isCorrect, undefined, `Round 5 pillar card ${cIdx}: isCorrect is stripped`);
      assertEq(card.isDistractor, undefined, `Round 5 pillar card ${cIdx}: isDistractor is stripped`);
      assertEq(card.targetSlot, undefined, `Round 5 pillar card ${cIdx}: targetSlot is stripped`);
      assert(typeof card.title === 'string', `Round 5 pillar card ${cIdx}: title preserved`);
    });
  }
});

// ═════════════════════════════════════════════════════════════════════════════
// PART E: Backward Compatibility with Non-Witness Templates
// ═════════════════════════════════════════════════════════════════════════════
console.log('\n[Part E] Compatibility with Non-Witness Game Templates');

// 1. Classic Quiz Question
const quizChal = {
  id: 'quiz-1',
  title: 'Quiz Question',
  config: {
    answer: 'option_b',
    correct: 'option_b',
    explanation: 'Detailed solution explanation',
    options: ['option_a', 'option_b', 'option_c'],
  },
};
const safeQuiz = safeChallenge(quizChal);
assertEq(safeQuiz.config.answer, undefined, 'Quiz: answer is stripped');
assertEq(safeQuiz.config.correct, undefined, 'Quiz: correct is stripped');
assertEq(safeQuiz.config.explanation, undefined, 'Quiz: explanation is stripped');
assertEq(safeQuiz.options.length, 3, 'Quiz: options preserved');

// 2. Bug Hunt Challenge
const bugChal = {
  id: 'bug-1',
  title: 'Bug Hunt',
  config: {
    bug: 'off-by-one',
    solution: 'i <= n -> i < n',
    rules: [
      { id: 'r1', text: 'Rule 1', hasBug: false },
      { id: 'r2', text: 'Rule 2', hasBug: true },
    ],
  },
};
const safeBug = safeChallenge(bugChal);
assertEq(safeBug.config.bug, undefined, 'Bug Hunt: bug is stripped');
assertEq(safeBug.config.solution, undefined, 'Bug Hunt: solution is stripped');
assertEq(safeBug.config.rules[1].hasBug, undefined, 'Bug Hunt: hasBug flag is stripped');
assertEq(safeBug.config.rules[1].text, 'Rule 2', 'Bug Hunt: rule text preserved');

// 3. Rogue Scanner Challenge
const rogueChal = {
  id: 'rogue-1',
  title: 'Rogue Scanner',
  config: {
    anomalousEventIds: ['EVT-99'],
    events: [
      { id: 'EVT-01', text: 'Normal event', isRogue: false },
      { id: 'EVT-99', text: 'Rogue event', isRogue: true, traceDetails: 'Hidden trace' },
    ],
  },
};
const safeRogue = safeChallenge(rogueChal);
assertEq(safeRogue.config.anomalousEventIds, undefined, 'Rogue Scanner: anomalousEventIds is stripped');
assertEq(safeRogue.config.events[1].isRogue, undefined, 'Rogue Scanner: isRogue is stripped');
assertEq(safeRogue.config.events[1].traceDetails, undefined, 'Rogue Scanner: traceDetails is stripped');
assertEq(safeRogue.config.events[1].id, 'EVT-99', 'Rogue Scanner: event id preserved');

// ─── Test Suite Summary ───────────────────────────────────────────────────────
console.log('\n================================================================');
console.log(` RESULTS: ${passed} passed, ${failed} failed`);
console.log('================================================================');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
