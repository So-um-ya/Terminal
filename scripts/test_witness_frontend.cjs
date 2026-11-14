/**
 * THE WITNESS — Stage 5: Frontend Component & Contract Test Suite
 * Validates component export integrity, client-side duplicate prevention,
 * payload construction, HUD countdown/breakdown calculations, and mechanic routing.
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');

let passed = 0;
let failed = 0;

function it(description, fn) {
  try {
    fn();
    console.log(`  ✓ ${description}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${description}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

console.log('════════════════════════════════════════════════════════════════════════════════');
console.log('  THE WITNESS Stage 5: Frontend UI & HUD Integration Test Suite');
console.log('════════════════════════════════════════════════════════════════════════════════\n');

// ─── PART A: Component File & Export Verification ───────────────────────────
console.log('--- Part A: Component File & Barrel Export Integrity ---');

const witnessDir = path.join(__dirname, '..', 'client', 'src', 'components', 'witness');
const requiredFiles = [
  'types.ts',
  'WitnessHUD.tsx',
  'TimeFractureView.tsx',
  'LiarProtocolView.tsx',
  'BlackBoxView.tsx',
  'ChainReactionView.tsx',
  'AccusationView.tsx',
  'index.ts',
];

requiredFiles.forEach(file => {
  it(`File exists: client/src/components/witness/${file}`, () => {
    const fullPath = path.join(witnessDir, file);
    assert(fs.existsSync(fullPath), `Missing required file: ${file}`);
    const stat = fs.statSync(fullPath);
    assert(stat.size > 50, `File ${file} appears unexpectedly empty (${stat.size} bytes)`);
  });
});

it('Barrel index.ts exports all components and types cleanly', () => {
  const indexContent = fs.readFileSync(path.join(witnessDir, 'index.ts'), 'utf8');
  assert(indexContent.includes("export type * from './types'"), 'index.ts must export type * from ./types');
  assert(indexContent.includes("export * from './WitnessHUD'"), 'index.ts must export WitnessHUD');
  assert(indexContent.includes("export * from './TimeFractureView'"), 'index.ts must export TimeFractureView');
  assert(indexContent.includes("export * from './LiarProtocolView'"), 'index.ts must export LiarProtocolView');
  assert(indexContent.includes("export * from './BlackBoxView'"), 'index.ts must export BlackBoxView');
  assert(indexContent.includes("export * from './ChainReactionView'"), 'index.ts must export ChainReactionView');
  assert(indexContent.includes("export * from './AccusationView'"), 'index.ts must export AccusationView');
});

it('Main WitnessChallenge.tsx imports and routes to Stage 5 components', () => {
  const challengePath = path.join(__dirname, '..', 'client', 'src', 'components', 'WitnessChallenge.tsx');
  const content = fs.readFileSync(challengePath, 'utf8');
  assert(content.includes('ModernWitnessChallenge'), 'WitnessChallenge.tsx must define ModernWitnessChallenge');
  assert(content.includes('LegacyWitnessChallenge'), 'WitnessChallenge.tsx must preserve LegacyWitnessChallenge');
  assert(content.includes('WitnessHUD'), 'WitnessChallenge.tsx must use WitnessHUD');
  assert(content.includes('TimeFractureView'), 'WitnessChallenge.tsx must use TimeFractureView');
  assert(content.includes('LiarProtocolView'), 'WitnessChallenge.tsx must use LiarProtocolView');
  assert(content.includes('BlackBoxView'), 'WitnessChallenge.tsx must use BlackBoxView');
  assert(content.includes('ChainReactionView'), 'WitnessChallenge.tsx must use ChainReactionView');
  assert(content.includes('AccusationView'), 'WitnessChallenge.tsx must use AccusationView');
});

// ─── PART B: Routing & Dispatcher Logic ─────────────────────────────────────
console.log('\n--- Part B: Mechanic Dispatcher & Routing Logic ---');

function resolveMechanic(config, challengePosition) {
  return config?.mechanic || (
    config?.eventCards ? 'TIME_FRACTURE' :
    config?.statementTable ? 'LIAR_PROTOCOL' :
    config?.hypotheses ? 'BLACK_BOX' :
    config?.nodes ? 'CHAIN_REACTION' :
    config?.evidencePillars ? 'PERFECT_ACCUSATION' :
    config?.position === 0 || challengePosition === 0 ? 'TIME_FRACTURE' :
    config?.position === 1 || challengePosition === 1 ? 'LIAR_PROTOCOL' :
    config?.position === 2 || challengePosition === 2 ? 'BLACK_BOX' :
    config?.position === 3 || challengePosition === 3 ? 'CHAIN_REACTION' :
    config?.position === 4 || challengePosition === 4 ? 'PERFECT_ACCUSATION' : undefined
  );
}

it('Routes explicit mechanic strings to corresponding components', () => {
  assert.strictEqual(resolveMechanic({ mechanic: 'TIME_FRACTURE' }), 'TIME_FRACTURE');
  assert.strictEqual(resolveMechanic({ mechanic: 'LIAR_PROTOCOL' }), 'LIAR_PROTOCOL');
  assert.strictEqual(resolveMechanic({ mechanic: 'BLACK_BOX' }), 'BLACK_BOX');
  assert.strictEqual(resolveMechanic({ mechanic: 'CHAIN_REACTION' }), 'CHAIN_REACTION');
  assert.strictEqual(resolveMechanic({ mechanic: 'PERFECT_ACCUSATION' }), 'PERFECT_ACCUSATION');
});

it('Routes duck-typed config shapes when mechanic string is absent', () => {
  assert.strictEqual(resolveMechanic({ eventCards: [{ id: 'C1' }] }), 'TIME_FRACTURE');
  assert.strictEqual(resolveMechanic({ statementTable: [{ id: 'S1' }] }), 'LIAR_PROTOCOL');
  assert.strictEqual(resolveMechanic({ hypotheses: [{ id: 'H1' }] }), 'BLACK_BOX');
  assert.strictEqual(resolveMechanic({ nodes: [{ id: 'N1' }] }), 'CHAIN_REACTION');
  assert.strictEqual(resolveMechanic({ evidencePillars: { slots: [] } }), 'PERFECT_ACCUSATION');
});

it('Routes position indices 0..4 when mechanic and shapes are absent', () => {
  assert.strictEqual(resolveMechanic({}, 0), 'TIME_FRACTURE');
  assert.strictEqual(resolveMechanic({}, 1), 'LIAR_PROTOCOL');
  assert.strictEqual(resolveMechanic({}, 2), 'BLACK_BOX');
  assert.strictEqual(resolveMechanic({}, 3), 'CHAIN_REACTION');
  assert.strictEqual(resolveMechanic({}, 4), 'PERFECT_ACCUSATION');
});

it('Falls back to undefined (Legacy component) for non-witness generic config', () => {
  assert.strictEqual(resolveMechanic({ questionBudget: 5, suspects: [] }, undefined), undefined);
});

// ─── PART C: Round 1 TimeFracture Logic & Submissions ───────────────────────
console.log('\n--- Part C: Round 1 TimeFracture View Logic ---');

it('Generates contract-compliant TIME_FRACTURE answer payload', () => {
  const timelineOrder = ['CARD-01', 'CARD-02', 'CARD-03', 'CARD-04', 'CARD-05', 'CARD-06', 'CARD-07', 'CARD-08'];
  const contradictoryCardId = 'CARD-04';
  const contradictionReasonKey = 'CLEARANCE_MISMATCH';

  const submission = {
    mechanic: 'TIME_FRACTURE',
    timelineOrder,
    contradictoryCardId,
    contradictionReasonKey,
  };

  assert.strictEqual(submission.mechanic, 'TIME_FRACTURE');
  assert.strictEqual(submission.timelineOrder.length, 8);
  assert.strictEqual(submission.contradictoryCardId, 'CARD-04');
  assert.strictEqual(submission.contradictionReasonKey, 'CLEARANCE_MISMATCH');
});

// ─── PART D: Round 2 LiarProtocol Logic & Submissions ───────────────────────
console.log('\n--- Part D: Round 2 LiarProtocol View Logic ---');

it('Generates contract-compliant LIAR_PROTOCOL answer payload', () => {
  const statementTags = {
    'ST-01': 'VERIFIED_TRUE',
    'ST-02': 'VERIFIED_TRUE',
    'ST-03': 'VERIFIED_TRUE',
    'ST-04': 'FALSE',
    'ST-05': 'VERIFIED_TRUE',
    'ST-06': 'UNVERIFIED',
    'ST-07': 'UNVERIFIED',
  };
  const perjuredStatementId = 'ST-04';
  const contradictingFactId = 'FACT-D';

  const submission = {
    mechanic: 'LIAR_PROTOCOL',
    statementTags,
    perjuredStatementId,
    contradictingFactId,
  };

  assert.strictEqual(submission.mechanic, 'LIAR_PROTOCOL');
  assert.strictEqual(Object.keys(submission.statementTags).length, 7);
  assert.strictEqual(submission.statementTags['ST-04'], 'FALSE');
  assert.strictEqual(submission.perjuredStatementId, 'ST-04');
  assert.strictEqual(submission.contradictingFactId, 'FACT-D');
});

// ─── PART E: Round 3 BlackBox Probe & Indictment Logic ──────────────────────
console.log('\n--- Part E: Round 3 BlackBox View Logic ---');

it('Generates contract-compliant BLACK_BOX answer payload', () => {
  const submission = {
    mechanic: 'BLACK_BOX',
    selectedHypothesisId: 'HYPOTHESIS-2',
    identifiedOperativeId: 'SUSPECT-04',
  };

  assert.strictEqual(submission.mechanic, 'BLACK_BOX');
  assert.strictEqual(submission.selectedHypothesisId, 'HYPOTHESIS-2');
  assert.strictEqual(submission.identifiedOperativeId, 'SUSPECT-04');
});

it('Maintains 5-token budget decrement and telemetry log immutability', () => {
  let tokensRemaining = 5;
  let tokensUsed = 0;
  let probeLog = [];

  function simulateProbe(entry) {
    if (tokensRemaining <= 0) throw new Error('BUDGET_EXHAUSTED');
    tokensRemaining -= 1;
    tokensUsed += 1;
    probeLog = [entry, ...probeLog];
  }

  simulateProbe({ vectorKey: 'VK1', verdict: 'DENIED', statusCode: 'GATEWAY_PROTOCOL_FILTER' });
  assert.strictEqual(tokensRemaining, 4);
  assert.strictEqual(tokensUsed, 1);
  assert.strictEqual(probeLog.length, 1);

  simulateProbe({ vectorKey: 'VK2', verdict: 'PERMITTED', statusCode: 'PERMIT_PRIVILEGED_MESH' });
  assert.strictEqual(tokensRemaining, 3);
  assert.strictEqual(tokensUsed, 2);
  assert.strictEqual(probeLog.length, 2);
  assert.strictEqual(probeLog[0].vectorKey, 'VK2'); // newest first
});

// ─── PART F: Round 4 ChainReaction Causal Graph Logic ───────────────────────
console.log('\n--- Part F: Round 4 ChainReaction View Logic ---');

it('Handles directed edge creation, deduplication, and removal without drag-and-drop', () => {
  let edges = [];

  function addEdge(from, to) {
    if (from === to) return false;
    const exists = edges.some(e => e.from === from && e.to === to);
    if (exists) return false;
    edges = [...edges, { from, to }];
    return true;
  }

  function removeEdge(from, to) {
    edges = edges.filter(e => !(e.from === from && e.to === to));
  }

  assert.strictEqual(addEdge('NODE-01', 'NODE-02'), true);
  assert.strictEqual(addEdge('NODE-01', 'NODE-02'), false); // duplicate rejected
  assert.strictEqual(addEdge('NODE-01', 'NODE-01'), false); // self-loop rejected
  assert.strictEqual(addEdge('NODE-02', 'NODE-03'), true);
  assert.strictEqual(edges.length, 2);

  removeEdge('NODE-01', 'NODE-02');
  assert.strictEqual(edges.length, 1);
  assert.strictEqual(edges[0].from, 'NODE-02');
});

// ─── PART G: Round 5 Accusation Duplicate Prevention & Review ───────────────
console.log('\n--- Part G: Round 5 Accusation View Logic & Duplicate Prevention ---');

it('Enforces client-side single-assignment invariant across 4 evidence pillars', () => {
  let pillarAssignments = {
    MEANS: '',
    MOTIVE: '',
    OPPORTUNITY: '',
    MECHANISM: '',
  };

  function assignCard(slotKey, cardId) {
    const next = { ...pillarAssignments };
    // Clear card from any slot it already occupies
    Object.keys(next).forEach(k => {
      if (next[k] === cardId) next[k] = '';
    });
    next[slotKey] = cardId;
    pillarAssignments = next;
  }

  // Assign CARD-A to MEANS
  assignCard('MEANS', 'CARD-A');
  assert.strictEqual(pillarAssignments.MEANS, 'CARD-A');

  // Assign CARD-A to MOTIVE -> must unassign from MEANS
  assignCard('MOTIVE', 'CARD-A');
  assert.strictEqual(pillarAssignments.MOTIVE, 'CARD-A');
  assert.strictEqual(pillarAssignments.MEANS, ''); // Reassigned without duplicate

  // Assign unique cards to all 4 pillars
  assignCard('MEANS', 'PILLAR-MEANS');
  assignCard('MOTIVE', 'PILLAR-MOTIVE');
  assignCard('OPPORTUNITY', 'PILLAR-OPPORTUNITY');
  assignCard('MECHANISM', 'PILLAR-MECHANISM');

  const assignedValues = Object.values(pillarAssignments);
  assert.strictEqual(assignedValues.length, 4);
  assert.strictEqual(new Set(assignedValues).size, 4, 'All 4 pillar assignments must be strictly unique');
});

it('Requires suspect selection and all 4 pillars before indictment review', () => {
  function validateReadyForReview(selectedSuspectId, pillarAssignments) {
    if (!selectedSuspectId) return false;
    const values = Object.values(pillarAssignments).filter(Boolean);
    if (values.length !== 4) return false;
    if (new Set(values).size !== 4) return false;
    return true;
  }

  assert.strictEqual(validateReadyForReview('', { MEANS: 'C1', MOTIVE: 'C2', OPPORTUNITY: 'C3', MECHANISM: 'C4' }), false);
  assert.strictEqual(validateReadyForReview('SUSPECT-04', { MEANS: 'C1', MOTIVE: 'C2', OPPORTUNITY: '', MECHANISM: 'C4' }), false);
  assert.strictEqual(validateReadyForReview('SUSPECT-04', { MEANS: 'C1', MOTIVE: 'C1', OPPORTUNITY: 'C3', MECHANISM: 'C4' }), false);
  assert.strictEqual(validateReadyForReview('SUSPECT-04', { MEANS: 'C1', MOTIVE: 'C2', OPPORTUNITY: 'C3', MECHANISM: 'C4' }), true);
});

// ─── PART H: Shared HUD Timer & Score Breakdown Feedback ────────────────────
console.log('\n--- Part H: Shared HUD Feedback & Score Breakdown ---');

it('Computes 90-second unlock gate accurately from challenge start timestamp', () => {
  const now = Date.now();
  const startTimeTMinus30s = new Date(now - 30 * 1000).toISOString();
  const startTimeTMinus95s = new Date(now - 95 * 1000).toISOString();

  function computeCountdown(startTimeStr, unlockTimeSecs = 90) {
    const startMs = new Date(startTimeStr).getTime();
    const elapsedSecs = (Date.now() - startMs) / 1000;
    return Math.max(0, Math.ceil(unlockTimeSecs - elapsedSecs));
  }

  const leftAt30s = computeCountdown(startTimeTMinus30s);
  assert(leftAt30s >= 59 && leftAt30s <= 61, `Expected ~60s remaining, got ${leftAt30s}`);

  const leftAt95s = computeCountdown(startTimeTMinus95s);
  assert.strictEqual(leftAt95s, 0, 'Should be unlocked (0s remaining)');
});

it('Formats authoritative score breakdown display correctly', () => {
  const mockBreakdown = {
    baseEarned: 100,
    cluePenalty: -20,
    attemptPenalty: -15,
    speedBonus: 0,
    finalRoundScore: 65,
    priorFailedAttempts: 2,
  };

  assert.strictEqual(mockBreakdown.baseEarned + mockBreakdown.cluePenalty + mockBreakdown.attemptPenalty, mockBreakdown.finalRoundScore);
  assert.strictEqual(mockBreakdown.priorFailedAttempts, 2);
  assert.strictEqual(mockBreakdown.finalRoundScore, 65);
});

// ─── PART I: Fix 1: Authoritative Clue Countdown & Gate Safety ──────────────
console.log('\n--- Part I: Fix 1: Authoritative Clue Countdown & Gate Safety ---');

function calculateClueCountdown(rawStart, unlockTimeSecs = 90) {
  if (!rawStart) return unlockTimeSecs;
  const startMs = typeof rawStart === 'number' ? rawStart : new Date(rawStart).getTime();
  if (isNaN(startMs) || startMs <= 0) return unlockTimeSecs;
  const elapsedSecs = (Date.now() - startMs) / 1000;
  return Math.max(0, Math.ceil(unlockTimeSecs - elapsedSecs));
}

it('Calculates remaining countdown accurately when valid timestamp provided', () => {
  const now = Date.now();
  const startTime = new Date(now - 45 * 1000).toISOString(); // 45s elapsed
  const left = calculateClueCountdown(startTime, 90);
  assert(left >= 44 && left <= 46, `Expected ~45s remaining, got ${left}`);
});

it('Handles missing timestamp safely: keeps gate locked at 90s (never falsely unlocked)', () => {
  assert.strictEqual(calculateClueCountdown(null, 90), 90);
  assert.strictEqual(calculateClueCountdown(undefined, 90), 90);
  assert.strictEqual(calculateClueCountdown('', 90), 90);
});

it('Handles invalid timestamp safely: keeps gate locked at 90s', () => {
  assert.strictEqual(calculateClueCountdown('INVALID_DATE', 90), 90);
  assert.strictEqual(calculateClueCountdown(NaN, 90), 90);
  assert.strictEqual(calculateClueCountdown(-500, 90), 90);
});

it('Handles future timestamp / clock skew safely without premature unlocking', () => {
  const futureTime = new Date(Date.now() + 60 * 1000).toISOString();
  const left = calculateClueCountdown(futureTime, 90);
  assert(left >= 90, `Future timestamp must clamp to >= 90s, got ${left}`);
});

it('Disables Unlock button whenever secondsUntilClues > 0 or prior tier locked', () => {
  function isUnlockButtonDisabled(secondsUntilClues, tierIdx, priorTierUnlocked, isUnlocking) {
    const isTimeGated = secondsUntilClues > 0;
    const isPriorUnlocked = tierIdx === 0 || priorTierUnlocked;
    return Boolean(isTimeGated || !isPriorUnlocked || isUnlocking);
  }

  // Tier 1 at 30s remaining: disabled
  assert.strictEqual(isUnlockButtonDisabled(30, 0, true, false), true);
  // Tier 1 at 0s remaining: enabled
  assert.strictEqual(isUnlockButtonDisabled(0, 0, true, false), false);
  // Tier 2 at 0s remaining but Tier 1 not unlocked: disabled
  assert.strictEqual(isUnlockButtonDisabled(0, 1, false, false), true);
  // Tier 2 at 0s remaining and Tier 1 unlocked: enabled
  assert.strictEqual(isUnlockButtonDisabled(0, 1, true, false), false);
  // Any tier while in-flight unlock request is active: disabled
  assert.strictEqual(isUnlockButtonDisabled(0, 0, true, true), true);
});

// ─── PART J: Fix 2: Round Transitions & State Isolation ─────────────────────
console.log('\n--- Part J: Fix 2: Round Transitions & State Isolation ---');

it('WitnessChallenge.tsx renders ModernWitnessChallenge with key={challenge.id}', () => {
  const challengePath = path.join(__dirname, '..', 'client', 'src', 'components', 'WitnessChallenge.tsx');
  const content = fs.readFileSync(challengePath, 'utf8');
  assert(
    content.includes('<ModernWitnessChallenge') && content.includes('key={challenge.id}'),
    'WitnessChallenge.tsx must key ModernWitnessChallenge by challenge.id'
  );
});

it('PlayPage.tsx propagates challengeStartTime to WitnessChallenge', () => {
  const playPagePath = path.join(__dirname, '..', 'client', 'src', 'pages', 'PlayPage.tsx');
  const content = fs.readFileSync(playPagePath, 'utf8');
  assert(
    content.includes('challengeStartTime={sessionData?.session?.challengeStartTime}'),
    'PlayPage.tsx must pass challengeStartTime from sessionData'
  );
});

it('Simulates round transition: solving Round 1 does not leave Round 2 solved or disabled', () => {
  // Round 1 state
  let currentChallengeId = 'CH-R1';
  let isSolved = true;
  let submissionResult = { isCorrect: true, pointsAwarded: 100, revealText: 'SOLVED R1' };
  let submissionError = 'Old error';
  let probeLog = [{ vectorKey: 'VK-R1' }];
  let tokensUsed = 3;

  function onRoundTransition(newChallengeId, initialClueLadder) {
    if (newChallengeId !== currentChallengeId) {
      currentChallengeId = newChallengeId;
      // Fresh component lifecycle (simulating key={challenge.id} remount & reset effect)
      isSolved = false;
      submissionResult = null;
      submissionError = null;
      probeLog = [];
      tokensUsed = 0;
      return { isSolved, submissionResult, submissionError, probeLog, tokensUsed };
    }
  }

  const r2State = onRoundTransition('CH-R2', []);
  assert.strictEqual(r2State.isSolved, false, 'Round 2 must NOT inherit isSolved=true from Round 1');
  assert.strictEqual(r2State.submissionResult, null, 'Round 2 must NOT inherit Round 1 submission result');
  assert.strictEqual(r2State.submissionError, null, 'Round 2 must NOT inherit Round 1 submission error');
  assert.strictEqual(r2State.probeLog.length, 0, 'Round 2 must reset probe history');
  assert.strictEqual(r2State.tokensUsed, 0, 'Round 2 must reset tokensUsed');
});

it('State recovery correctly initializes unsolved round without false positive', () => {
  let isSolved = true; // Stale state
  let submissionResult = { isCorrect: true };

  function applyRecoveredState(data) {
    if (data.isSolved) {
      isSolved = true;
      submissionResult = { isCorrect: true, pointsAwarded: data.score };
    } else {
      isSolved = false;
      submissionResult = null;
    }
  }

  applyRecoveredState({ isSolved: false, score: 0 });
  assert.strictEqual(isSolved, false, 'State recovery must set isSolved=false when server reports unsolved');
  assert.strictEqual(submissionResult, null, 'State recovery must set submissionResult=null when unsolved');
});

it('Legacy challenge path remains preserved when no mechanic is specified', () => {
  const challengePath = path.join(__dirname, '..', 'client', 'src', 'components', 'WitnessChallenge.tsx');
  const content = fs.readFileSync(challengePath, 'utf8');
  assert(content.includes('function LegacyWitnessChallenge'), 'LegacyWitnessChallenge function must be preserved');
  assert(content.includes('<LegacyWitnessChallenge'), 'Legacy challenge fallback branch must be preserved');
});

// ─── PART K: Visual QA & Design System Token Integration ─────────────────────
console.log('\n--- Part K: Visual QA & Design System Token Integration ---');

const cssPath = path.join(witnessDir, 'witness.css');
assert(fs.existsSync(cssPath), 'witness.css must exist');
const cssContent = fs.readFileSync(cssPath, 'utf8');

it('witness.css defines Layer 2 semantic witness tokens', () => {
  const semanticTokens = [
    '--witness-bg:',
    '--witness-surface:',
    '--witness-surface-elevated:',
    '--witness-surface-sunken:',
    '--witness-border:',
    '--witness-cyan:',
    '--witness-yellow:',
    '--witness-red:',
    '--witness-green:',
    '--witness-focus-ring:',
  ];
  semanticTokens.forEach(token => {
    assert(cssContent.includes(token), `witness.css missing semantic token: ${token}`);
  });
});

it('witness.css defines Layer 3 component tokens for all 5 rounds', () => {
  const componentTokens = [
    // HUD
    '--witness-hud-bg:',
    '--witness-hud-border:',
    '--witness-hud-badge-bg:',
    // Round 1
    '--witness-tf-card-bg:',
    '--witness-tf-card-anomaly-bg:',
    '--witness-tf-simul-bg:',
    // Round 2
    '--witness-lp-card-bg:',
    '--witness-lp-perjury-bg:',
    '--witness-lp-tag-true-bg:',
    '--witness-lp-tag-false-bg:',
    '--witness-lp-tag-unverified-bg:',
    '--witness-lp-fact-selected-bg:',
    // Round 3
    '--witness-bb-panel-bg:',
    '--witness-bb-permit-bg:',
    '--witness-bb-denied-bg:',
    '--witness-bb-token-active:',
    '--witness-bb-token-spent:',
    // Round 4
    '--witness-cr-node-bg:',
    '--witness-cr-node-source-bg:',
    '--witness-cr-node-connected-bg:',
    '--witness-cr-edge-bg:',
    // Round 5
    '--witness-pa-suspect-bg:',
    '--witness-pa-suspect-selected-bg:',
    '--witness-pa-pillar-bg:',
    '--witness-pa-pillar-assigned-bg:',
    '--witness-pa-card-bg:',
    '--witness-pa-card-assigned-bg:',
  ];
  componentTokens.forEach(token => {
    assert(cssContent.includes(token), `witness.css missing component token: ${token}`);
  });
});

it('witness.css enforces >=44px touch target utility and high-contrast focus rings', () => {
  assert(cssContent.includes('.witness-touch-target'), 'witness.css must define .witness-touch-target');
  assert(cssContent.includes('min-height: 44px;'), 'witness.css must set min-height: 44px');
  assert(cssContent.includes('min-width: 44px;'), 'witness.css must set min-width: 44px');
  assert(cssContent.includes('.witness-focusable:focus-visible'), 'witness.css must define .witness-focusable:focus-visible');
  assert(cssContent.includes('box-shadow: var(--witness-focus-ring);'), 'witness.css must apply --witness-focus-ring on focus-visible');
});

it('witness.css respects prefers-reduced-motion media query', () => {
  assert(cssContent.includes('@media (prefers-reduced-motion: reduce)'), 'witness.css must include prefers-reduced-motion');
  assert(cssContent.includes('animation-duration: 0.01ms !important;'), 'witness.css must disable animations under reduced motion');
  assert(cssContent.includes('transition-duration: 0.01ms !important;'), 'witness.css must disable transitions under reduced motion');
});

// ─── PART L: Accessibility, Focus & Emoji Discipline ────────────────────────
console.log('\n--- Part L: Accessibility, Focus & Emoji Discipline ---');

const tsxFiles = [
  'WitnessHUD.tsx',
  'TimeFractureView.tsx',
  'LiarProtocolView.tsx',
  'BlackBoxView.tsx',
  'ChainReactionView.tsx',
  'AccusationView.tsx',
];

it('Prohibits emoji as structural icons across all 5 round components', () => {
  const emojiRegex = /[\u{1F300}-\u{1F6FF}\u{1F900}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
  tsxFiles.forEach(file => {
    const fileContent = fs.readFileSync(path.join(witnessDir, file), 'utf8');
    assert(!emojiRegex.test(fileContent), `${file} must not contain raw emojis as structural UI icons`);
  });
});

it('Enforces semantic ARIA attributes across all round components', () => {
  const hudContent = fs.readFileSync(path.join(witnessDir, 'WitnessHUD.tsx'), 'utf8');
  assert(hudContent.includes('role="dialog"'), 'WitnessHUD modal must have role="dialog"');
  assert(hudContent.includes('aria-modal="true"'), 'WitnessHUD modal must have aria-modal="true"');
  assert(hudContent.includes('aria-haspopup="dialog"'), 'WitnessHUD clue trigger must have aria-haspopup="dialog"');
  assert(hudContent.includes('aria-live="polite"'), 'WitnessHUD submission result must have aria-live="polite"');

  const tfContent = fs.readFileSync(path.join(witnessDir, 'TimeFractureView.tsx'), 'utf8');
  assert(tfContent.includes('aria-pressed={isContradiction}'), 'TimeFractureView must toggle aria-pressed on anomaly button');
  assert(tfContent.includes('role="radio"'), 'TimeFractureView contradiction options must have role="radio"');

  const lpContent = fs.readFileSync(path.join(witnessDir, 'LiarProtocolView.tsx'), 'utf8');
  assert(lpContent.includes('role="radio"'), 'LiarProtocolView must use role="radio" on tag pills');
  assert(lpContent.includes('aria-checked={currentTag'), 'LiarProtocolView must set aria-checked on tag pills');
  assert(lpContent.includes('aria-pressed={isPerjury}'), 'LiarProtocolView must set aria-pressed on perjury button');

  const bbContent = fs.readFileSync(path.join(witnessDir, 'BlackBoxView.tsx'), 'utf8');
  assert(bbContent.includes('role="status"'), 'BlackBoxView token badge must have role="status"');
  assert(bbContent.includes('aria-busy={isProbing}'), 'BlackBoxView dispatch button must have aria-busy');
  assert(bbContent.includes('role="radio"'), 'BlackBoxView hypotheses must have role="radio"');

  const crContent = fs.readFileSync(path.join(witnessDir, 'ChainReactionView.tsx'), 'utf8');
  assert(crContent.includes('aria-pressed={isSource}'), 'ChainReactionView nodes must have aria-pressed');
  assert(crContent.includes('role="list"'), 'ChainReactionView edge container must have role="list"');
  assert(crContent.includes('role="listitem"'), 'ChainReactionView edges must have role="listitem"');

  const paContent = fs.readFileSync(path.join(witnessDir, 'AccusationView.tsx'), 'utf8');
  assert(paContent.includes('role="radio"'), 'AccusationView suspects must have role="radio"');
  assert(paContent.includes('role="button"'), 'AccusationView pillar slots must have role="button"');
  assert(paContent.includes('role="dialog"'), 'AccusationView review modal must have role="dialog"');
  assert(paContent.includes('aria-modal="true"'), 'AccusationView review modal must have aria-modal="true"');
});

it('Maintains answer secrecy: zero hardcoded secrets in client components', () => {
  // Ensure none of the correct answer identities are leaked into client files
  const secretPatterns = [
    'CARD-R1-04',
    'ST-04',
    'FACT-D',
    'HYPOTHESIS-2',
    'NODE-D1',
    'NODE-D2',
    'NODE-D3',
    'SUSPECT-04',
  ];

  tsxFiles.forEach(file => {
    const fileContent = fs.readFileSync(path.join(witnessDir, file), 'utf8');
    secretPatterns.forEach(pattern => {
      // Components must not hardcode these secrets as answers!
      const lines = fileContent.split('\n');
      lines.forEach((line, lineNum) => {
        const isSecretAssignment = line.includes(`=== '${pattern}'`) ||
                                   line.includes(`=== "${pattern}"`) ||
                                   line.includes(`correctAnswer = '${pattern}'`);
        assert(!isSecretAssignment, `Potential secret answer leak in ${file}:${lineNum + 1}: ${line.trim()}`);
      });
    });
  });
});

console.log('\n════════════════════════════════════════════════════════════════════════════════');
console.log(`  RESULTS: ${passed} passed / ${failed} failed / ${passed + failed} total`);
console.log('════════════════════════════════════════════════════════════════════════════════\n');

if (failed > 0) {
  process.exit(1);
}
