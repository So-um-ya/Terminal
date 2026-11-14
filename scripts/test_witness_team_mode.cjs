#!/usr/bin/env node
/**
 * scripts/test_witness_team_mode.cjs
 *
 * Stage 3 pure-logic unit tests for Session-Level Team Mode and Scoring Alignment.
 * Validates:
 *   1. resolveSessionTeamMode resolution hierarchy, template capabilities, and maxTeamSize bounds
 *   2. freezeGameSnapshot snapshot freezing with overrides and deterministic hashing
 *   3. Scoring mode resolution (snapshot precedence over primaryGame)
 *
 * ZERO DATABASE MUTATIONS — stateless execution.
 * Run: node scripts/test_witness_team_mode.cjs
 */

'use strict';

const { resolveSessionTeamMode, freezeGameSnapshot } = require('../server/dist/services/sessionLifecycle');
const { registry } = require('../server/dist/engine');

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

function assertThrows(fn, expectedCode, label) {
  try {
    fn();
    console.error(`  ✗ FAIL (did not throw): ${label}`);
    failed++;
  } catch (err) {
    if (expectedCode && err.code !== expectedCode) {
      console.error(`  ✗ FAIL (wrong code): ${label} — expected ${expectedCode}, got ${err.code} (${err.message})`);
      failed++;
    } else {
      console.log(`  ✓ ${label} (threw ${err.code || err.message})`);
      passed++;
    }
  }
}

console.log('════════════════════════════════════════════════════════════════════════════════');
console.log('  THE WITNESS Stage 3: Session Team Mode & Scoring Alignment Test Suite');
console.log('════════════════════════════════════════════════════════════════════════════════\n');

// ─────────────────────────────────────────────────────────────────────────────
// PART A: resolveSessionTeamMode Pure Tests
// ─────────────────────────────────────────────────────────────────────────────
console.log('--- Part A: resolveSessionTeamMode Resolution & Boundaries ---');

// 1. OPTIONAL template (THE_WITNESS, QUIZ, RAPID_FIRE) - fallback to game defaults
{
  const res1 = resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: false, maxTeamSize: 4 });
  assertEq(res1.teamsEnabled, false, 'THE_WITNESS falls back to game.teamsEnabled=false when no override');
  assertEq(res1.maxTeamSize, 4, 'THE_WITNESS falls back to game.maxTeamSize=4 when no override');

  const res2 = resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true, maxTeamSize: 6 });
  assertEq(res2.teamsEnabled, true, 'THE_WITNESS falls back to game.teamsEnabled=true when no override');
  assertEq(res2.maxTeamSize, 6, 'THE_WITNESS falls back to game.maxTeamSize=6 when no override');
}

// 2. OPTIONAL template - GM overrides take precedence
{
  const res1 = resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: false, maxTeamSize: 4 }, { teamsEnabled: true });
  assertEq(res1.teamsEnabled, true, 'THE_WITNESS GM override teamsEnabled=true overrides game=false');

  const res2 = resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true, maxTeamSize: 4 }, { teamsEnabled: false });
  assertEq(res2.teamsEnabled, false, 'THE_WITNESS GM override teamsEnabled=false overrides game=true');

  const res3 = resolveSessionTeamMode('QUIZ', { teamsEnabled: false, maxTeamSize: 4 }, { teamsEnabled: true, maxTeamSize: 5 });
  assertEq(res3.teamsEnabled, true, 'QUIZ GM override teamsEnabled=true accepted');
  assertEq(res3.maxTeamSize, 5, 'QUIZ GM override maxTeamSize=5 accepted');
}

// 3. Template Capability: DISABLED (e.g., MATCH, ARRANGE)
{
  // MATCH has capabilities: { teams: 'DISABLED' }
  const matchTemplate = registry.getTemplate('MATCH');
  assert(matchTemplate && matchTemplate.capabilities.teams === 'DISABLED', 'MATCH template is registered with teams=DISABLED');

  // When game has teamsEnabled=false, returns false
  const res1 = resolveSessionTeamMode('MATCH', { teamsEnabled: false, maxTeamSize: 4 });
  assertEq(res1.teamsEnabled, false, 'DISABLED template defaults to false');

  // Even if game.teamsEnabled was somehow set to true, DISABLED capability forces false
  const res2 = resolveSessionTeamMode('MATCH', { teamsEnabled: true, maxTeamSize: 4 });
  assertEq(res2.teamsEnabled, false, 'DISABLED template forces false even if game.teamsEnabled=true');

  // Explicit override to false is permitted
  const res3 = resolveSessionTeamMode('MATCH', { teamsEnabled: false, maxTeamSize: 4 }, { teamsEnabled: false });
  assertEq(res3.teamsEnabled, false, 'DISABLED template accepts override teamsEnabled=false');

  // Explicit override to true is REJECTED with INVALID_TEAM_MODE
  assertThrows(
    () => resolveSessionTeamMode('MATCH', { teamsEnabled: false, maxTeamSize: 4 }, { teamsEnabled: true }),
    'INVALID_TEAM_MODE',
    'DISABLED template rejects GM override teamsEnabled=true'
  );

  assertThrows(
    () => resolveSessionTeamMode('ARRANGE', { teamsEnabled: false, maxTeamSize: 4 }, { teamsEnabled: true }),
    'INVALID_TEAM_MODE',
    'ARRANGE (DISABLED) rejects GM override teamsEnabled=true'
  );
}

// 4. Template Capability: REQUIRED (e.g., TREASURE_HUNT, PACKET_RELAY)
{
  const thTemplate = registry.getTemplate('TREASURE_HUNT');
  assert(thTemplate && thTemplate.capabilities.teams === 'REQUIRED', 'TREASURE_HUNT template is registered with teams=REQUIRED');

  // When game has teamsEnabled=true, returns true
  const res1 = resolveSessionTeamMode('TREASURE_HUNT', { teamsEnabled: true, maxTeamSize: 4 });
  assertEq(res1.teamsEnabled, true, 'REQUIRED template defaults to true');

  // Even if game.teamsEnabled was somehow false, REQUIRED capability forces true
  const res2 = resolveSessionTeamMode('TREASURE_HUNT', { teamsEnabled: false, maxTeamSize: 4 });
  assertEq(res2.teamsEnabled, true, 'REQUIRED template forces true even if game.teamsEnabled=false');

  // Explicit override to true is permitted
  const res3 = resolveSessionTeamMode('TREASURE_HUNT', { teamsEnabled: true, maxTeamSize: 4 }, { teamsEnabled: true });
  assertEq(res3.teamsEnabled, true, 'REQUIRED template accepts override teamsEnabled=true');

  // Explicit override to false is REJECTED with INVALID_TEAM_MODE
  assertThrows(
    () => resolveSessionTeamMode('TREASURE_HUNT', { teamsEnabled: true, maxTeamSize: 4 }, { teamsEnabled: false }),
    'INVALID_TEAM_MODE',
    'REQUIRED template rejects GM override teamsEnabled=false'
  );

  assertThrows(
    () => resolveSessionTeamMode('PACKET_RELAY', { teamsEnabled: true, maxTeamSize: 4 }, { teamsEnabled: false }),
    'INVALID_TEAM_MODE',
    'PACKET_RELAY (REQUIRED) rejects GM override teamsEnabled=false'
  );
}

// 5. Non-boolean teamsEnabled override validation
{
  assertThrows(
    () => resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: false }, { teamsEnabled: 'true' }),
    'INVALID_TEAM_MODE',
    'Rejects string teamsEnabled override'
  );
  assertThrows(
    () => resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: false }, { teamsEnabled: 1 }),
    'INVALID_TEAM_MODE',
    'Rejects number teamsEnabled override'
  );
}

// 6. maxTeamSize bounds and validation (integer 2..10)
{
  // Valid bounds: 2, 3, 5, 8, 10
  for (const validSize of [2, 3, 4, 5, 8, 10]) {
    const res = resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true, maxTeamSize: 4 }, { maxTeamSize: validSize });
    assertEq(res.maxTeamSize, validSize, `Accepts valid maxTeamSize=${validSize}`);
  }

  // Reject < 2
  assertThrows(
    () => resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true }, { maxTeamSize: 1 }),
    'INVALID_MAX_TEAM_SIZE',
    'Rejects maxTeamSize=1 (below min 2)'
  );
  assertThrows(
    () => resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true }, { maxTeamSize: 0 }),
    'INVALID_MAX_TEAM_SIZE',
    'Rejects maxTeamSize=0'
  );
  assertThrows(
    () => resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true }, { maxTeamSize: -5 }),
    'INVALID_MAX_TEAM_SIZE',
    'Rejects negative maxTeamSize'
  );

  // Reject > 10
  assertThrows(
    () => resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true }, { maxTeamSize: 11 }),
    'INVALID_MAX_TEAM_SIZE',
    'Rejects maxTeamSize=11 (above max 10)'
  );
  assertThrows(
    () => resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true }, { maxTeamSize: 100 }),
    'INVALID_MAX_TEAM_SIZE',
    'Rejects maxTeamSize=100'
  );

  // Reject non-integers and invalid types
  assertThrows(
    () => resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true }, { maxTeamSize: 4.5 }),
    'INVALID_MAX_TEAM_SIZE',
    'Rejects non-integer float maxTeamSize=4.5'
  );
  assertThrows(
    () => resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true }, { maxTeamSize: '4' }),
    'INVALID_MAX_TEAM_SIZE',
    'Rejects string maxTeamSize="4"'
  );
  assertThrows(
    () => resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true }, { maxTeamSize: NaN }),
    'INVALID_MAX_TEAM_SIZE',
    'Rejects NaN maxTeamSize'
  );
}

// 7. Fallback when game.maxTeamSize is missing or invalid
{
  const res1 = resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true });
  assertEq(res1.maxTeamSize, 4, 'Defaults to 4 when game.maxTeamSize is missing');

  const res2 = resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true, maxTeamSize: 0 });
  assertEq(res2.maxTeamSize, 4, 'Defaults to 4 when game.maxTeamSize=0');

  const res3 = resolveSessionTeamMode('THE_WITNESS', { teamsEnabled: true, maxTeamSize: 50 });
  assertEq(res3.maxTeamSize, 10, 'Caps game.maxTeamSize at 10 when game setting exceeds 10');
}

// ─────────────────────────────────────────────────────────────────────────────
// PART B: freezeGameSnapshot Integration with Overrides
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Part B: freezeGameSnapshot Overrides & Persistence ---');

const mockWitnessGame = {
  id: 'game-witness-mock-01',
  name: 'Mock Witness Mystery',
  template: 'THE_WITNESS',
  teamsEnabled: false,
  maxTeamSize: 4,
  speedBonus: false,
  allowLateJoin: false,
  leaderboardVisibility: 'LIVE',
  maxPlayers: 100,
  config: { caseTitle: 'The Mock Case' },
  challenges: [
    {
      id: 'ch-01',
      position: 1,
      type: 'WITNESS_TIME_FRACTURE',
      prompt: 'Round 1 Timeline',
      points: 200,
      timeLimit: 300,
      config: { suspects: [] },
    },
    {
      id: 'ch-02',
      position: 2,
      type: 'WITNESS_LIAR_PROTOCOL',
      prompt: 'Round 2 Liar',
      points: 200,
      timeLimit: 300,
      config: { statements: [] },
    },
  ],
};

{
  // Snapshot without overrides retains game settings
  const snap1 = freezeGameSnapshot(mockWitnessGame);
  assertEq(snap1.snapshot.teamsEnabled, false, 'Default snapshot has teamsEnabled=false');
  assertEq(snap1.snapshot.maxTeamSize, 4, 'Default snapshot has maxTeamSize=4');
  assert(typeof snap1.snapshotVersion === 'string' && snap1.snapshotVersion.startsWith('snap-'), 'Snapshot has valid version hash');

  // Snapshot with team mode override: teamsEnabled=true, maxTeamSize=6
  const snap2 = freezeGameSnapshot(mockWitnessGame, { teamsEnabled: true, maxTeamSize: 6 });
  assertEq(snap2.snapshot.teamsEnabled, true, 'Overridden snapshot has teamsEnabled=true');
  assertEq(snap2.snapshot.maxTeamSize, 6, 'Overridden snapshot has maxTeamSize=6');
  assert(snap2.snapshotVersion !== snap1.snapshotVersion, 'Different team configuration yields different snapshotVersion hash');

  // Snapshot with individual mode override
  const snap3 = freezeGameSnapshot({ ...mockWitnessGame, teamsEnabled: true }, { teamsEnabled: false });
  assertEq(snap3.snapshot.teamsEnabled, false, 'Overridden snapshot enforces teamsEnabled=false');

  // Snapshot with invalid override throws and prevents creation
  assertThrows(
    () => freezeGameSnapshot(mockWitnessGame, { maxTeamSize: 15 }),
    'INVALID_MAX_TEAM_SIZE',
    'freezeGameSnapshot throws on invalid maxTeamSize override'
  );

  // Challenges are preserved in snapshot
  assertEq(snap2.snapshot.challenges.length, 2, 'Snapshot preserves all challenges');
  assertEq(snap2.snapshot.challenges[0].id, 'ch-01', 'Challenge 0 preserved');
  assertEq(snap2.snapshot.challenges[1].id, 'ch-02', 'Challenge 1 preserved');
}

// ─────────────────────────────────────────────────────────────────────────────
// PART C: Scoring Mode Resolution (Snapshot Precedence)
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Part C: Scoring Mode Resolution Precedence ---');

// We simulate calculateSessionScores team-game resolution logic:
// const snapshot = session.snapshot;
// const isTeamGame = snapshot?.teamsEnabled !== undefined
//   ? Boolean(snapshot.teamsEnabled)
//   : Boolean(primaryGame?.teamsEnabled);

function resolveScoringMode(sessionSnapshot, primaryGame) {
  if (sessionSnapshot?.teamsEnabled !== undefined) {
    return Boolean(sessionSnapshot.teamsEnabled);
  }
  return Boolean(primaryGame?.teamsEnabled);
}

{
  // 1. Snapshot teamsEnabled=true takes precedence over primaryGame.teamsEnabled=false
  const mode1 = resolveScoringMode({ teamsEnabled: true }, { teamsEnabled: false });
  assertEq(mode1, true, 'Scoring resolves to team mode when snapshot.teamsEnabled=true (game=false)');

  // 2. Snapshot teamsEnabled=false takes precedence over primaryGame.teamsEnabled=true
  const mode2 = resolveScoringMode({ teamsEnabled: false }, { teamsEnabled: true });
  assertEq(mode2, false, 'Scoring resolves to individual mode when snapshot.teamsEnabled=false (game=true)');

  // 3. Fallback to primaryGame when snapshot.teamsEnabled is undefined
  const mode3 = resolveScoringMode({}, { teamsEnabled: true });
  assertEq(mode3, true, 'Scoring falls back to primaryGame.teamsEnabled=true when snapshot has no property');

  const mode4 = resolveScoringMode({}, { teamsEnabled: false });
  assertEq(mode4, false, 'Scoring falls back to primaryGame.teamsEnabled=false when snapshot has no property');

  // 4. Fallback when snapshot is null/undefined
  const mode5 = resolveScoringMode(null, { teamsEnabled: true });
  assertEq(mode5, true, 'Scoring falls back to primaryGame.teamsEnabled=true when snapshot is null');

  const mode6 = resolveScoringMode(undefined, { teamsEnabled: false });
  assertEq(mode6, false, 'Scoring falls back to primaryGame.teamsEnabled=false when snapshot is undefined');

  // 5. Safe handling when primaryGame is also undefined
  const mode7 = resolveScoringMode(null, null);
  assertEq(mode7, false, 'Scoring defaults to false when both snapshot and primaryGame are null');
}

// ─────────────────────────────────────────────────────────────────────────────
// SUMMARY
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n════════════════════════════════════════════════════════════════════════════════');
console.log(`  Stage 3 Results: ${passed} passed, ${failed} failed`);
console.log('════════════════════════════════════════════════════════════════════════════════\n');

if (failed > 0) {
  process.exit(1);
}
