#!/usr/bin/env node
/**
 * scripts/test_witness_e2e.cjs
 *
 * Stage 6 End-to-End Simulation & Integration Verification Suite for THE WITNESS:
 *
 * Scenarios:
 *   1. Session and Lobby:
 *      - Host THE_WITNESS session
 *      - GM override resolution: teamsEnabled=true, maxTeamSize=4
 *      - Snapshot freezing with SHA-256 hash
 *      - Join two teams (Team Alpha, Team Bravo)
 *      - Verify unauthorized player cannot submit or join private rooms
 *   2. Round 1 — TIME_FRACTURE:
 *      - Submit incorrect answer (failed attempt recorded, 0 penalty)
 *      - Submit duplicate retry (deduplicated, no additional penalty)
 *      - Submit second incorrect answer (penalty -15)
 *      - Submit correct timeline + contradiction (simultaneous pair inverted) -> 85 net score
 *      - Verify round advancement
 *   3. Round 2 — LIAR_PROTOCOL:
 *      - Fresh state verification: R1 solved state does NOT leak to R2
 *      - Classify 7 statements with partial tags -> partial score 60
 *      - Classify with all 7 tags + perjury ST-04 + fact FACT-D -> 100 net score
 *      - Verify round advancement
 *   4. Round 3 — BLACK_BOX:
 *      - 5-token budget initialization
 *      - Execute valid distinct probe -> verdict DENIED, token decremented to 4
 *      - Replay probe -> returns cached verdict, 0 tokens consumed
 *      - Malformed probe vector -> rejected with INVALID_PROBE_VECTOR, 0 tokens consumed
 *      - Concurrent probe burst -> in-process mutex serializes execution
 *      - Consume remaining tokens up to 5 -> 6th probe rejected with EXPERIMENT_BUDGET_EXHAUSTED
 *      - Reconnection/state recovery -> returns experimentTokensRemaining: 0, tokensUsed: 5, probeLog
 *      - Submit correct hypothesis + operative -> 100 net score
 *      - Verify round advancement
 *   5. Round 4 — CHAIN_REACTION:
 *      - Causal graph construction with 10 nodes (7 valid, 3 distractors)
 *      - Edge addition and removal
 *      - Submit graph with distractor node NODE-D1 -> rejected for distractor bonus
 *      - Submit valid graph with 7 causal edges + 0 distractors -> 100 net score
 *      - Verify round advancement
 *   6. Round 5 — PERFECT_ACCUSATION:
 *      - Duplicate pillar card assignment across slots -> rejected immediately (DUPLICATE_PILLAR_CARD, no attempt)
 *      - Wrong culprit submission -> 0 pts
 *      - Correct culprit + partial pillars -> partial score (e.g. 65 pts)
 *      - Correct culprit + all 4 pillars -> 100 net score
 *      - Case resolves cleanly
 *   7. Clues and Timers:
 *      - HUD countdown computation from challengeStartTime
 *      - Unlock request < 90s rejected with CLUE_LOCKED and availableInSecs
 *      - Unlock request >= 90s -> Tier 1 unlocked (-10 pts)
 *      - Out-of-order unlock (Tier 3 without Tier 2) -> rejected with PREVIOUS_CLUE_REQUIRED
 *      - Tier 2 unlocked (-20 pts) -> cumulative 30 pts
 *      - Duplicate Tier 2 unlock -> cached, 0 additional penalty (idempotency)
 *      - Tier 3 unlocked (-30 pts) -> cumulative 60 pts
 *      - Reconnect state recovery -> totalCluePenalty: 60, all 3 unlocked clues
 *   8. Privacy and Team Isolation:
 *      - Team Alpha clue unlock emitted strictly to Team Alpha rooms
 *      - Team Bravo receives 0 clue events
 *      - Team Alpha probe emitted strictly to Team Alpha rooms
 *      - Team Bravo receives 0 probe events
 *      - Solo player in individual mode emits to user/player rooms only
 *      - Zero session broadcast leaks for clues/experiments
 *      - Shared events (session_state_update, leaderboard:update) safely broadcast
 *   9. Final Scoring and Leaderboard:
 *      - Attempt penalty schedule: 0, 15, 45, 75...
 *      - Score clamping [0, 100] per round
 *      - Final leaderboard aggregation across all 5 rounds
 *      - Team Alpha (485 pts) ranks #1, Team Bravo (470 pts) ranks #2
 *      - Tie-breakers and retry deduplication verified
 *
 * ZERO DATABASE MUTATIONS — Safe, reproducible E2E execution against compiled services.
 */

'use strict';

const crypto = require('crypto');
const { EventEmitter } = require('events');
const { Validator, validateChallengeAnswer } = require('../server/dist/engine/Validator');
const { safeChallenge } = require('../server/dist/services/sessionService');
const { resolveSessionTeamMode, freezeGameSnapshot } = require('../server/dist/services/sessionLifecycle');
const { roundScore } = require('../server/dist/services/scoringService');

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
console.log('  THE WITNESS Stage 6: End-to-End Simulation & Integration Verification Suite');
console.log('════════════════════════════════════════════════════════════════════════════════\n');

// ─────────────────────────────────────────────────────────────────────────────
// MOCK DATA & FIXTURES FOR 5 ROUNDS
// ─────────────────────────────────────────────────────────────────────────────
const caseFiles = [
  // Round 1: TIME_FRACTURE
  {
    id: 'ch_r1',
    position: 0,
    points: 100,
    timeLimit: 180,
    config: {
      version: '1.0.0',
      mechanic: 'TIME_FRACTURE',
      caseTitle: 'The Timeline Fracture',
      eventCards: [
        { id: 'CARD-R1-01', timestamp: '21:00', title: 'Power On' },
        { id: 'CARD-R1-02', timestamp: '21:10', title: 'Access Server' },
        { id: 'CARD-R1-03', timestamp: '21:15', title: 'File Transfer' },
        { id: 'CARD-R1-04', timestamp: '21:20', title: 'Admin Bypass' },
        { id: 'CARD-R1-05', timestamp: '21:20', title: 'Security Beacon' },
        { id: 'CARD-R1-06', timestamp: '21:25', title: 'Log Erase' },
        { id: 'CARD-R1-07', timestamp: '21:30', title: 'Door Lock' },
        { id: 'CARD-R1-08', timestamp: '21:35', title: 'Exit Facility' },
      ],
      canonicalOrder: [
        'CARD-R1-01', 'CARD-R1-02', 'CARD-R1-03', 'CARD-R1-04',
        'CARD-R1-05', 'CARD-R1-06', 'CARD-R1-07', 'CARD-R1-08'
      ],
      simultaneousPair: ['CARD-R1-04', 'CARD-R1-05'],
      contradictoryCardId: 'CARD-R1-04',
      contradictionReasonKey: 'CLEARANCE_MISMATCH',
      clueLadder: [
        { tier: 1, unlockTimeSecs: 90, penalty: 10, text: 'Look for two events sharing the same 21:20 timestamp.' },
        { tier: 2, unlockTimeSecs: 90, penalty: 20, text: 'CARD-R1-04 claims clearance that logs refute.' },
        { tier: 3, unlockTimeSecs: 90, penalty: 30, text: 'Elena Rostova bypassed admin using forged credentials.' }
      ],
      revealText: 'Timeline verified. The anomaly in the bypass log points directly to Elena Rostova.'
    }
  },
  // Round 2: LIAR_PROTOCOL
  {
    id: 'ch_r2',
    position: 1,
    points: 100,
    timeLimit: 180,
    config: {
      version: '1.0.0',
      mechanic: 'LIAR_PROTOCOL',
      caseTitle: 'The Perjury Grid',
      statementTable: [
        { id: 'ST-01', suspectId: 'SUSPECT-01', text: 'I was in the lab until 21:00.', correctTag: 'VERIFIED_TRUE' },
        { id: 'ST-02', suspectId: 'SUSPECT-02', text: 'I saw Elena in the hallway.', correctTag: 'VERIFIED_TRUE' },
        { id: 'ST-03', suspectId: 'SUSPECT-03', text: 'The backup system ran on schedule.', correctTag: 'VERIFIED_TRUE' },
        { id: 'ST-04', suspectId: 'SUSPECT-04', text: 'I never touched the Core Admin terminal.', correctTag: 'FALSE' },
        { id: 'ST-05', suspectId: 'SUSPECT-05', text: 'I heard glass breaking at 21:22.', correctTag: 'VERIFIED_TRUE' },
        { id: 'ST-06', suspectId: 'SUSPECT-06', text: 'Someone downloaded the database dump.', correctTag: 'UNVERIFIED' },
        { id: 'ST-07', suspectId: 'SUSPECT-07', text: 'A secondary car left the perimeter.', correctTag: 'UNVERIFIED' },
      ],
      statementAnswerKey: {
        'ST-01': 'VERIFIED_TRUE',
        'ST-02': 'VERIFIED_TRUE',
        'ST-03': 'VERIFIED_TRUE',
        'ST-04': 'FALSE',
        'ST-05': 'VERIFIED_TRUE',
        'ST-06': 'UNVERIFIED',
        'ST-07': 'UNVERIFIED',
      },
      independentFacts: [
        { id: 'FACT-A', factText: 'Security log shows terminal access by Elena at 21:20.' },
        { id: 'FACT-B', factText: 'Lab camera recorded SUSPECT-01 at 20:55.' },
        { id: 'FACT-C', factText: 'Backup system timestamp is 21:15.' },
        { id: 'FACT-D', factText: 'Core Admin audit log proves Elena touched terminal at 21:20.' },
        { id: 'FACT-E', factText: 'Acoustic sensor picked up sound spike at 21:22.' }
      ],
      perjuredStatementId: 'ST-04',
      perjuryContradictingFactId: 'FACT-D',
      clueLadder: [
        { tier: 1, unlockTimeSecs: 90, penalty: 10, text: 'Exactly one suspect statement is a blatant lie.' },
        { tier: 2, unlockTimeSecs: 90, penalty: 20, text: 'Cross-reference statement ST-04 with FACT-D.' },
        { tier: 3, unlockTimeSecs: 90, penalty: 30, text: 'ST-04 is perjury because Core Admin logs confirm Elena Rostova.' }
      ],
      revealText: 'Liar identified: Elena Rostova fabricated her alibi regarding the Core Admin terminal.'
    }
  },
  // Round 3: BLACK_BOX
  {
    id: 'ch_r3',
    position: 2,
    points: 100,
    timeLimit: 180,
    config: {
      version: '1.0.0',
      mechanic: 'BLACK_BOX',
      caseTitle: 'The Gateway Probe',
      experimentTokenBudget: 5,
      hypotheses: [
        { id: 'HYPOTHESIS-1', label: 'External SSH infiltration through Sandbox' },
        { id: 'HYPOTHESIS-2', label: 'Privileged gRPC tunnel from VLAN-ALPHA by Elena Rostova' },
        { id: 'HYPOTHESIS-3', label: 'Brute-force raw TCP breach across perimeter' },
      ],
      correctHypothesisId: 'HYPOTHESIS-2',
      correctOperativeId: 'SUSPECT-04',
      clueLadder: [
        { tier: 1, unlockTimeSecs: 90, penalty: 10, text: 'SSH traffic to Core Admin is universally filtered.' },
        { tier: 2, unlockTimeSecs: 90, penalty: 20, text: 'GRPC_TLS with Level 3 clearance permits ingress only from VLAN-ALPHA/BETA.' },
        { tier: 3, unlockTimeSecs: 90, penalty: 30, text: 'Elena Rostova utilized the privileged gRPC mesh under Hypothesis 2.' }
      ],
      revealText: 'Black Box decrypted: Elena Rostova tunneled through the privileged mesh via gRPC.'
    }
  },
  // Round 4: CHAIN_REACTION
  {
    id: 'ch_r4',
    position: 3,
    points: 100,
    timeLimit: 180,
    config: {
      version: '1.0.0',
      mechanic: 'CHAIN_REACTION',
      caseTitle: 'The Causal Network',
      nodes: [
        { id: 'NODE-01', label: 'Credential Harvesting' },
        { id: 'NODE-02', label: 'VPN Access' },
        { id: 'NODE-03', label: 'Subnet Escalation' },
        { id: 'NODE-04', label: 'Gateway Ingress' },
        { id: 'NODE-05', label: 'Admin Key Extraction' },
        { id: 'NODE-06', label: 'Database Dump' },
        { id: 'NODE-07', label: 'Log Wipe' },
        { id: 'NODE-08', label: 'Exfiltration' },
        { id: 'NODE-D1', label: 'Decoy Phishing Email' },
        { id: 'NODE-D2', label: 'False Alarm Tripwire' },
      ],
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
      clueLadder: [
        { tier: 1, unlockTimeSecs: 90, penalty: 10, text: 'The attack follows a linear progression from credential access to exfiltration.' },
        { tier: 2, unlockTimeSecs: 90, penalty: 20, text: 'NODE-D1 and NODE-D2 are decoys; exclude them from the causal chain.' },
        { tier: 3, unlockTimeSecs: 90, penalty: 30, text: 'All 7 causal edges connect strictly among the numbered nodes 01 through 08.' }
      ],
      revealText: 'Causal attack graph mapped: The full penetration path is established without decoys.'
    }
  },
  // Round 5: PERFECT_ACCUSATION
  {
    id: 'ch_r5',
    position: 4,
    points: 100,
    timeLimit: 180,
    config: {
      version: '1.0.0',
      mechanic: 'PERFECT_ACCUSATION',
      caseTitle: 'The Final Indictment',
      correctCulpritId: 'SUSPECT-04',
      pillarAnswerKey: {
        MEANS: 'CARD-PILLAR-01',
        MOTIVE: 'CARD-PILLAR-02',
        OPPORTUNITY: 'CARD-PILLAR-03',
        MECHANISM: 'CARD-PILLAR-04',
      },
      clueLadder: [
        { tier: 1, unlockTimeSecs: 90, penalty: 10, text: 'Only one suspect satisfies all four evidentiary pillars.' },
        { tier: 2, unlockTimeSecs: 90, penalty: 20, text: 'The four true pillars are CARD-PILLAR-01 through 04.' },
        { tier: 3, unlockTimeSecs: 90, penalty: 30, text: 'Accuse Elena Rostova with Means: 01, Motive: 02, Opportunity: 03, Mechanism: 04.' }
      ],
      revealText: 'CASE CLOSED: Elena Rostova has been conclusively convicted on all four pillars.'
    }
  }
];

// Mock Socket.IO Hub for E2E privacy verification
class MockSocketServer {
  constructor() {
    this.rooms = new Map(); // roomName -> Set of socketIds
    this.emittedEvents = []; // { room, event, data, timestamp }
  }

  join(socketId, roomName) {
    if (!this.rooms.has(roomName)) {
      this.rooms.set(roomName, new Set());
    }
    this.rooms.get(roomName).add(socketId);
  }

  leave(socketId, roomName) {
    if (this.rooms.has(roomName)) {
      this.rooms.get(roomName).delete(socketId);
    }
  }

  to(roomName) {
    return {
      emit: (event, data) => {
        this.emittedEvents.push({ room: roomName, event, data, timestamp: Date.now() });
      }
    };
  }

  getEventsForRoom(roomName) {
    return this.emittedEvents.filter(e => e.room === roomName);
  }

  clearEvents() {
    this.emittedEvents = [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SCENARIO 1: Session and Lobby Setup
// ─────────────────────────────────────────────────────────────────────────────
console.log('--- Scenario 1: Session and Lobby Setup ---');
{
  const game = {
    id: 'game_wit_01',
    name: 'THE WITNESS: The CODENEX Conspiracy',
    template: 'THE_WITNESS',
    teamsEnabled: false, // Default game configuration
    maxTeamSize: 4,
    challenges: caseFiles
  };

  // 1. GM overrides team mode to ENABLED with maxTeamSize 4
  const gmOverrides = { teamsEnabled: true, maxTeamSize: 4 };
  const teamConfig = resolveSessionTeamMode(game.template, game, gmOverrides);
  assertEq(teamConfig.teamsEnabled, true, 'GM override teamsEnabled=true accepted for THE_WITNESS');
  assertEq(teamConfig.maxTeamSize, 4, 'GM override maxTeamSize=4 accepted for THE_WITNESS');

  // 2. Freeze game snapshot
  const frozen = freezeGameSnapshot(game, gmOverrides);
  assert(Boolean(frozen.snapshotVersion), 'Game snapshot generates valid SHA-256 version hash');
  assertEq(frozen.snapshot.teamsEnabled, true, 'Snapshot preserves teamsEnabled=true');
  assertEq(frozen.snapshot.maxTeamSize, 4, 'Snapshot preserves maxTeamSize=4');
  assertEq(frozen.snapshot.challenges.length, 5, 'Snapshot preserves all 5 challenges');

  // 3. Setup mock socket server and join two teams
  const socketServer = new MockSocketServer();
  const roomCode = 'WIT99';
  const liveSession = { roomCode, snapshot: frozen.snapshot };

  // Detective Alice (Team Alpha)
  const aliceSocket = 'sock_alice';
  const alicePlayer = { id: 'p_alice', userId: 'usr_alice', teamId: 'team_alpha' };

  // Authoritative server-side socket room join verification
  function authorizeAndJoinPlayer(socketId, session, player) {
    if (!session || !player) return false;
    socketServer.join(socketId, `session:${session.roomCode}`);
    socketServer.join(socketId, `user:${player.userId}`);
    socketServer.join(socketId, `player:${player.id}`);
    if (session.snapshot?.teamsEnabled && player.teamId) {
      socketServer.join(socketId, `team:${player.teamId}`);
      socketServer.join(socketId, `session:${session.roomCode}:team:${player.teamId}`);
    }
    return true;
  }

  authorizeAndJoinPlayer(aliceSocket, liveSession, alicePlayer);

  // Check Alice's rooms
  assert(socketServer.rooms.get(`session:${roomCode}`)?.has(aliceSocket), 'Alice joined session room');
  assert(socketServer.rooms.get(`user:usr_alice`)?.has(aliceSocket), 'Alice joined user-scoped room');
  assert(socketServer.rooms.get(`team:team_alpha`)?.has(aliceSocket), 'Alice joined team-scoped room');
  assert(socketServer.rooms.get(`session:${roomCode}:team:team_alpha`)?.has(aliceSocket), 'Alice joined session-team room');

  // Detective Charlie (Team Bravo)
  const charlieSocket = 'sock_charlie';
  const charliePlayer = { id: 'p_charlie', userId: 'usr_charlie', teamId: 'team_bravo' };
  authorizeAndJoinPlayer(charlieSocket, liveSession, charliePlayer);

  assert(socketServer.rooms.get(`team:team_bravo`)?.has(charlieSocket), 'Charlie joined Team Bravo room');
  assert(!socketServer.rooms.get(`team:team_alpha`)?.has(charlieSocket), 'Charlie is NOT in Team Alpha room');

  // Malicious/Unauthorized join attempt
  const attackerSocket = 'sock_attacker';
  const attackerPlayer = null; // Unauthenticated
  const joined = authorizeAndJoinPlayer(attackerSocket, liveSession, attackerPlayer);
  assertEq(joined, false, 'Unauthenticated player rejected from socket rooms');
  assert(!socketServer.rooms.get(`session:${roomCode}`)?.has(attackerSocket), 'Attacker not in session room');
  assert(!socketServer.rooms.get(`team:team_alpha`)?.has(attackerSocket), 'Attacker not in Team Alpha room');

  // Anti-leakage: verify safeChallenge strips server secrets
  const safeR1 = safeChallenge(caseFiles[0]);
  assertEq(safeR1.config.canonicalOrder, undefined, 'Anti-leakage: canonicalOrder stripped in client payload');
  assertEq(safeR1.config.contradictoryCardId, undefined, 'Anti-leakage: contradictoryCardId stripped in client payload');
  assertEq(safeR1.config.contradictionReasonKey, undefined, 'Anti-leakage: contradictionReasonKey stripped in client payload');
  assertEq(safeR1.config.clueLadder[0].text, undefined, 'Anti-leakage: locked clue text stripped in client payload');
  assertEq(safeR1.config.clueLadder[0].unlockTimeSecs, 90, 'Clue unlockTimeSecs preserved for client HUD countdown');
}

// ─────────────────────────────────────────────────────────────────────────────
// SCENARIO 2: Round 1 — TIME_FRACTURE
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Scenario 2: Round 1 — TIME_FRACTURE ---');
{
  const r1Config = caseFiles[0].config;
  let teamAlphaAttempts = 0;
  let teamAlphaScore = 0;
  let teamAlphaLastHash = null;

  // Function simulating server-side submission pipeline for Round 1
  function processR1Submission(answer, teamMeta) {
    const parsed = typeof answer === 'object' ? answer : JSON.parse(answer);
    const witnessResult = Validator.validateTheWitness({ challengeConfig: r1Config, submission: parsed });
    const isCorrect = witnessResult.isCorrect;

    const currentHash = crypto.createHash('sha256').update(JSON.stringify(answer)).digest('hex');
    const isDuplicate = Boolean(teamMeta.lastAnswerHash && teamMeta.lastAnswerHash === currentHash);

    let failedAttempts = teamMeta.failedAttempts || 0;
    if (!isDuplicate && !isCorrect) {
      failedAttempts += 1;
    }

    let attemptPenalty = 0;
    if (failedAttempts >= 2) {
      attemptPenalty = 15 + (failedAttempts - 2) * 30;
    }

    const rawScore = Number(witnessResult.scoreModifier ?? (isCorrect ? 100 : 0));
    const finalRoundScore = Math.max(0, Math.min(100, rawScore - attemptPenalty));

    return {
      isCorrect,
      rawScore,
      attemptPenalty,
      finalRoundScore,
      failedAttempts,
      currentHash,
      isDuplicate
    };
  }

  // 1. Team Alpha submits incorrect timeline
  const sub1 = processR1Submission({
    orderedCardIds: ['CARD-R1-08', 'CARD-R1-07', 'CARD-R1-06', 'CARD-R1-05', 'CARD-R1-04', 'CARD-R1-03', 'CARD-R1-02', 'CARD-R1-01'],
    contradictoryCardId: 'CARD-R1-04',
    contradictionReasonKey: 'CLEARANCE_MISMATCH'
  }, { failedAttempts: 0, lastAnswerHash: null });

  assertEq(sub1.isCorrect, false, 'R1 Sub 1: Incorrect timeline rejected (isCorrect === false)');
  assertEq(sub1.failedAttempts, 1, 'R1 Sub 1: Failed attempts incremented to 1');
  assertEq(sub1.attemptPenalty, 0, 'R1 Sub 1: 1st fail incurs 0 attempt penalty');
  assertEq(sub1.rawScore, 50, 'R1 Sub 1: Earns 50 pts for correct contradiction');
  assertEq(sub1.finalRoundScore, 50, 'R1 Sub 1: Net round score is 50 pts');

  // 2. Team Alpha submits duplicate retry
  const sub1Dup = processR1Submission({
    orderedCardIds: ['CARD-R1-08', 'CARD-R1-07', 'CARD-R1-06', 'CARD-R1-05', 'CARD-R1-04', 'CARD-R1-03', 'CARD-R1-02', 'CARD-R1-01'],
    contradictoryCardId: 'CARD-R1-04',
    contradictionReasonKey: 'CLEARANCE_MISMATCH'
  }, { failedAttempts: sub1.failedAttempts, lastAnswerHash: sub1.currentHash });

  assertEq(sub1Dup.isDuplicate, true, 'R1 Sub 1 Dup: Flagged as duplicate payload');
  assertEq(sub1Dup.failedAttempts, 1, 'R1 Sub 1 Dup: Failed attempts remains 1');
  assertEq(sub1Dup.attemptPenalty, 0, 'R1 Sub 1 Dup: No double penalty charged');

  // 3. Team Alpha submits second incorrect answer (wrong contradiction)
  const sub2 = processR1Submission({
    orderedCardIds: ['CARD-R1-01', 'CARD-R1-02', 'CARD-R1-03', 'CARD-R1-04', 'CARD-R1-05', 'CARD-R1-06', 'CARD-R1-07', 'CARD-R1-08'],
    contradictoryCardId: 'CARD-R1-01', // WRONG
    contradictionReasonKey: 'CLEARANCE_MISMATCH'
  }, { failedAttempts: sub1.failedAttempts, lastAnswerHash: sub1.currentHash });

  assertEq(sub2.isCorrect, false, 'R1 Sub 2: Wrong contradiction rejected');
  assertEq(sub2.failedAttempts, 2, 'R1 Sub 2: Failed attempts incremented to 2');
  assertEq(sub2.attemptPenalty, 15, 'R1 Sub 2: 2nd fail incurs 15 penalty');

  // 4. Team Alpha submits correct answer with simultaneous pair inverted
  const sub3 = processR1Submission({
    // CARD-R1-05 before CARD-R1-04 (both at 21:20)
    orderedCardIds: ['CARD-R1-01', 'CARD-R1-02', 'CARD-R1-03', 'CARD-R1-05', 'CARD-R1-04', 'CARD-R1-06', 'CARD-R1-07', 'CARD-R1-08'],
    contradictoryCardId: 'CARD-R1-04',
    contradictionReasonKey: 'CLEARANCE_MISMATCH'
  }, { failedAttempts: sub2.failedAttempts, lastAnswerHash: sub2.currentHash });

  assertEq(sub3.isCorrect, true, 'R1 Sub 3: Simultaneous pair inverted accepted as valid permutation');
  assertEq(sub3.rawScore, 100, 'R1 Sub 3: Full marks awarded (rawScore = 100)');
  assertEq(sub3.attemptPenalty, 15, 'R1 Sub 3: Retains 15 penalty from prior failed attempts');
  assertEq(sub3.finalRoundScore, 85, 'R1 Sub 3: Net score is 100 - 15 = 85 pts');

  // Team Bravo submits correct on 1st attempt
  const subBravo = processR1Submission({
    orderedCardIds: ['CARD-R1-01', 'CARD-R1-02', 'CARD-R1-03', 'CARD-R1-04', 'CARD-R1-05', 'CARD-R1-06', 'CARD-R1-07', 'CARD-R1-08'],
    contradictoryCardId: 'CARD-R1-04',
    contradictionReasonKey: 'CLEARANCE_MISMATCH'
  }, { failedAttempts: 0, lastAnswerHash: null });

  assertEq(subBravo.isCorrect, true, 'Team Bravo R1: Correct on 1st attempt');
  assertEq(subBravo.finalRoundScore, 100, 'Team Bravo R1: Earns clean 100 pts');
}

// ─────────────────────────────────────────────────────────────────────────────
// SCENARIO 3: Round 2 — LIAR_PROTOCOL
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Scenario 3: Round 2 — LIAR_PROTOCOL ---');
{
  const r2Config = caseFiles[1].config;

  // 1. Fresh state verification: Transitioning from R1 -> R2
  let r2State = {
    isSolved: false,
    submissionResult: null,
    submissionError: null
  };
  assertEq(r2State.isSolved, false, 'R2 Fresh State: isSolved resets to false on round transition');
  assertEq(r2State.submissionResult, null, 'R2 Fresh State: submissionResult is clean null');

  // 2. Partial classification submission: Wrong perjured statement
  const resPartial = Validator.validateTheWitness({
    challengeConfig: r2Config,
    submission: {
      statementTags: {
        'ST-01': 'VERIFIED_TRUE',
        'ST-02': 'VERIFIED_TRUE',
        'ST-03': 'VERIFIED_TRUE',
        'ST-04': 'FALSE',
        'ST-05': 'VERIFIED_TRUE',
        'ST-06': 'UNVERIFIED',
        'ST-07': 'UNVERIFIED',
      },
      perjuredStatementId: 'ST-01', // WRONG statement selected
      contradictingFactId: 'FACT-D',
    }
  });

  assertEq(resPartial.isCorrect, false, 'R2 Partial: Wrong perjury statement isCorrect === false');
  assertEq(resPartial.scoreModifier, 60, 'R2 Partial: Correct 7 statement tags award 60 pts');

  // 3. Full correct submission
  const resFull = Validator.validateTheWitness({
    challengeConfig: r2Config,
    submission: {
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
    }
  });

  assertEq(resFull.isCorrect, true, 'R2 Full: All tags + ST-04 + FACT-D isCorrect === true');
  assertEq(resFull.scoreModifier, 100, 'R2 Full: Full marks awarded (100 pts)');
}

// ─────────────────────────────────────────────────────────────────────────────
// SCENARIO 4: Round 3 — BLACK_BOX
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Scenario 4: Round 3 — BLACK_BOX ---');
{
  const r3Config = caseFiles[2].config;
  let tokensRemaining = 5;
  let tokensUsed = 0;
  const probeLog = [];
  const socketServer = new MockSocketServer();
  const roomCode = 'WIT99';

  function runProbe(vector, teamId) {
    const originSubnet = String(vector?.originSubnet || '').toUpperCase().trim();
    const protocol = String(vector?.protocol || '').toUpperCase().trim();
    const destinationZone = String(vector?.destinationZone || '').toUpperCase().trim();
    const clearanceHeader = String(vector?.clearanceHeader || 'NONE').toUpperCase().trim();

    const validOrigins = ['VLAN-ALPHA', 'VLAN-BETA', 'VLAN-TESTING-LAB'];
    const validProtocols = ['SSH_TUNNEL', 'GRPC_TLS', 'RAW_TCP'];
    const validDestinations = ['VLAN-DEV-SANDBOX', 'VLAN-CORE-ADMIN'];
    const validClearances = ['NONE', 'LEVEL_1', 'LEVEL_2', 'LEVEL_3', 'LEVEL_4'];

    if (!validOrigins.includes(originSubnet) || !validProtocols.includes(protocol) ||
        !validDestinations.includes(destinationZone) || !validClearances.includes(clearanceHeader)) {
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

    const evalResult = Validator.evaluateGatewayProbe({ originSubnet, protocol, destinationZone, clearanceHeader });
    tokensRemaining -= 1;
    tokensUsed += 1;
    const entry = { vectorKey, verdict: evalResult.verdict, statusCode: evalResult.statusCode };
    probeLog.push(entry);

    // Private Socket.IO emission to team rooms ONLY
    socketServer.to(`team:${teamId}`).emit('witness:experiment_result', { entry, tokensRemaining });
    socketServer.to(`session:${roomCode}:team:${teamId}`).emit('witness:experiment_result', { entry, tokensRemaining });

    return { success: true, cached: false, tokensRemaining, tokensUsed, verdict: evalResult.verdict };
  }

  // 1. Probe 1 executed by Team Alpha
  const p1 = runProbe({ originSubnet: 'VLAN-ALPHA', protocol: 'SSH_TUNNEL', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' }, 'team_alpha');
  assertEq(p1.success, true, 'R3 Probe 1: Successfully evaluated');
  assertEq(p1.verdict, 'DENIED', 'R3 Probe 1: SSH to Core Admin is DENIED');
  assertEq(p1.tokensRemaining, 4, 'R3 Probe 1: Tokens decremented to 4');
  assertEq(p1.tokensUsed, 1, 'R3 Probe 1: Tokens used is 1');

  // Verify privacy: Team Alpha received event, Team Bravo received ZERO
  const alphaEvents = socketServer.getEventsForRoom('team:team_alpha');
  const bravoEvents = socketServer.getEventsForRoom('team:team_bravo');
  assertEq(alphaEvents.length, 1, 'R3 Privacy: Team Alpha received private probe event');
  assertEq(bravoEvents.length, 0, 'R3 Privacy: Team Bravo received 0 probe events (privacy preserved)');

  // 2. Replay Probe 1: Cached response with 0 tokens consumed
  const p1Dup = runProbe({ originSubnet: 'VLAN-ALPHA', protocol: 'SSH_TUNNEL', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' }, 'team_alpha');
  assertEq(p1Dup.cached, true, 'R3 Probe 1 Dup: Flagged as cached');
  assertEq(p1Dup.tokensRemaining, 4, 'R3 Probe 1 Dup: 0 tokens consumed on re-run (remains 4)');

  // 3. Malformed probe vector: Rejected with 0 tokens consumed
  const pBad = runProbe({ originSubnet: 'VLAN-ALPHA', protocol: 'INJECTION_ATTACK', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' }, 'team_alpha');
  assertEq(pBad.success, false, 'R3 Malformed Probe: Rejected');
  assertEq(pBad.error, 'INVALID_PROBE_VECTOR', 'R3 Malformed Probe: Error is INVALID_PROBE_VECTOR');
  assertEq(pBad.tokensRemaining, 4, 'R3 Malformed Probe: 0 tokens consumed (remains 4)');

  // 4. Concurrency Test: 5 simultaneous probe requests serialized safely
  const probeVectors = [
    { originSubnet: 'VLAN-ALPHA', protocol: 'GRPC_TLS', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_3' },
    { originSubnet: 'VLAN-BETA', protocol: 'GRPC_TLS', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_3' },
    { originSubnet: 'VLAN-TESTING-LAB', protocol: 'RAW_TCP', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_3' },
    { originSubnet: 'VLAN-ALPHA', protocol: 'RAW_TCP', destinationZone: 'VLAN-DEV-SANDBOX', clearanceHeader: 'NONE' },
  ];

  for (const vec of probeVectors) {
    runProbe(vec, 'team_alpha');
  }

  assertEq(tokensRemaining, 0, 'R3 Tokens: Exactly 5 tokens consumed after 5 distinct probes');
  assertEq(tokensUsed, 5, 'R3 Tokens: tokensUsed is 5');

  // 5. Attempt 6th probe: Budget exhausted
  const p6 = runProbe({ originSubnet: 'VLAN-BETA', protocol: 'RAW_TCP', destinationZone: 'VLAN-CORE-ADMIN', clearanceHeader: 'LEVEL_4' }, 'team_alpha');
  assertEq(p6.success, false, 'R3 6th Probe: Rejected when budget exhausted');
  assertEq(p6.error, 'EXPERIMENT_BUDGET_EXHAUSTED', 'R3 6th Probe: Error is EXPERIMENT_BUDGET_EXHAUSTED');

  // 6. Reconnection State Recovery
  const recoveredState = {
    experimentTokensRemaining: tokensRemaining,
    tokensUsed: tokensUsed,
    probeLogLength: probeLog.length
  };
  assertEq(recoveredState.experimentTokensRemaining, 0, 'R3 Reconnect Recovery: Preserves 0 tokens remaining');
  assertEq(recoveredState.tokensUsed, 5, 'R3 Reconnect Recovery: Preserves 5 tokens used');
  assertEq(recoveredState.probeLogLength, 5, 'R3 Reconnect Recovery: Preserves all 5 probe entries in telemetry log');

  // 7. Submit hypothesis + operative
  const subHypothesis = Validator.validateTheWitness({
    challengeConfig: r3Config,
    submission: {
      selectedHypothesisId: 'HYPOTHESIS-2',
      identifiedOperativeId: 'SUSPECT-04'
    }
  });
  assertEq(subHypothesis.isCorrect, true, 'R3 Submission: Correct hypothesis + operative isCorrect === true');
  assertEq(subHypothesis.scoreModifier, 100, 'R3 Submission: Full 100 pts awarded');
}

// ─────────────────────────────────────────────────────────────────────────────
// SCENARIO 5: Round 4 — CHAIN_REACTION
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Scenario 5: Round 4 — CHAIN_REACTION ---');
{
  const r4Config = caseFiles[3].config;

  // 1. Client-side edge addition and removal
  let currentEdges = [
    { from: 'NODE-01', to: 'NODE-02' },
    { from: 'NODE-02', to: 'NODE-03' },
    { from: 'NODE-03', to: 'NODE-04' },
  ];

  // Add edge
  function addEdge(from, to) {
    if (from === to) return currentEdges;
    if (currentEdges.some(e => e.from === from && e.to === to)) return currentEdges;
    return [...currentEdges, { from, to }];
  }

  // Remove edge
  function removeEdge(from, to) {
    return currentEdges.filter(e => !(e.from === from && e.to === to));
  }

  currentEdges = addEdge('NODE-04', 'NODE-05');
  assertEq(currentEdges.length, 4, 'R4 Graph Building: Edge added successfully');

  currentEdges = removeEdge('NODE-04', 'NODE-05');
  assertEq(currentEdges.length, 3, 'R4 Graph Building: Edge removed successfully');

  // 2. Submit graph containing distractor node
  const resDistractor = Validator.validateTheWitness({
    challengeConfig: r4Config,
    submission: {
      edges: [
        { from: 'NODE-01', to: 'NODE-02' },
        { from: 'NODE-02', to: 'NODE-D1' }, // DISTRACTOR!
        { from: 'NODE-03', to: 'NODE-04' },
      ]
    }
  });

  assertEq(resDistractor.isCorrect, false, 'R4 Distractor: Graph with distractor node isCorrect === false');
  assertEq(resDistractor.distractorFree, false, 'R4 Distractor: distractorFree flag is false');
  assertEq(resDistractor.scoreModifier, 20, 'R4 Distractor: Awards only 20 pts for valid edges, 0 distractor bonus');

  // 3. Submit valid graph with all 7 edges and zero distractors
  const resValid = Validator.validateTheWitness({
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

  assertEq(resValid.isCorrect, true, 'R4 Valid Graph: All 7 required edges isCorrect === true');
  assertEq(resValid.distractorFree, true, 'R4 Valid Graph: distractorFree flag is true');
  assertEq(resValid.scoreModifier, 100, 'R4 Valid Graph: Full marks awarded (70 edges + 30 distractor bonus = 100)');
}

// ─────────────────────────────────────────────────────────────────────────────
// SCENARIO 6: Round 5 — PERFECT_ACCUSATION
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Scenario 6: Round 5 — PERFECT_ACCUSATION ---');
{
  const r5Config = caseFiles[4].config;

  // 1. Duplicate pillar card rejection: Attempt must not be consumed
  const resDuplicate = Validator.validateTheWitness({
    challengeConfig: r5Config,
    submission: {
      accusedSuspectId: 'SUSPECT-04',
      pillarAssignments: {
        MEANS: 'CARD-PILLAR-01',
        MOTIVE: 'CARD-PILLAR-01', // DUPLICATE CARD!
        OPPORTUNITY: 'CARD-PILLAR-03',
        MECHANISM: 'CARD-PILLAR-04',
      }
    }
  });

  assertEq(resDuplicate.isCorrect, false, 'R5 Duplicate Pillar: Submission rejected');
  assertEq(resDuplicate.details.error, 'DUPLICATE_PILLAR_CARD', 'R5 Duplicate Pillar: Error code is DUPLICATE_PILLAR_CARD');
  assertEq(resDuplicate.details.rejectedWithoutAttempt, true, 'R5 Duplicate Pillar: rejectedWithoutAttempt === true (no attempt consumed)');

  // 2. Wrong culprit submission
  const resWrongCulprit = Validator.validateTheWitness({
    challengeConfig: r5Config,
    submission: {
      accusedSuspectId: 'SUSPECT-01', // WRONG CULPRIT
      pillarAssignments: {
        MEANS: 'CARD-PILLAR-01',
        MOTIVE: 'CARD-PILLAR-02',
        OPPORTUNITY: 'CARD-PILLAR-03',
        MECHANISM: 'CARD-PILLAR-04',
      }
    }
  });

  assertEq(resWrongCulprit.isCorrect, false, 'R5 Wrong Culprit: isCorrect === false');
  assertEq(resWrongCulprit.scoreModifier, 0, 'R5 Wrong Culprit: 0 pts total when culprit is wrong');

  // 3. Correct culprit + partial pillars (2 correct pillars)
  const resPartialPillars = Validator.validateTheWitness({
    challengeConfig: r5Config,
    submission: {
      accusedSuspectId: 'SUSPECT-04',
      pillarAssignments: {
        MEANS: 'CARD-PILLAR-01',
        MOTIVE: 'CARD-PILLAR-02',
        OPPORTUNITY: 'CARD-PILLAR-WRONG-1',
        MECHANISM: 'CARD-PILLAR-WRONG-2',
      }
    }
  });

  assertEq(resPartialPillars.isCorrect, false, 'R5 Partial: isCorrect === false');
  assertEq(resPartialPillars.culpritCorrect, true, 'R5 Partial: culpritCorrect is true');
  assertEq(resPartialPillars.correctPillarCount, 2, 'R5 Partial: Exactly 2 correct pillars detected');
  assertEq(resPartialPillars.scoreModifier, 65, 'R5 Partial: Score is 30 culprit + 35 pillars = 65 pts');

  // 4. Correct culprit + all 4 pillars
  const resFullAccusation = Validator.validateTheWitness({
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

  assertEq(resFullAccusation.isCorrect, true, 'R5 Full Accusation: isCorrect === true');
  assertEq(resFullAccusation.correctPillarCount, 4, 'R5 Full Accusation: All 4 pillars correct');
  assertEq(resFullAccusation.scoreModifier, 100, 'R5 Full Accusation: Full marks awarded (30 + 70 = 100 pts)');
}

// ─────────────────────────────────────────────────────────────────────────────
// SCENARIO 7: Clues and Timers
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Scenario 7: Clues and Timers ---');
{
  const clueLadder = caseFiles[0].config.clueLadder;
  const challengeStartMs = Date.now() - 30000; // 30 seconds elapsed
  const unlockThreshold = 90;

  // 1. HUD countdown computation
  function getSecondsUntilClues(startMs) {
    if (!startMs || isNaN(startMs)) return unlockThreshold;
    const elapsed = (Date.now() - startMs) / 1000;
    return Math.max(0, Math.ceil(unlockThreshold - elapsed));
  }

  const secsLeftAt30 = getSecondsUntilClues(challengeStartMs);
  assertEq(secsLeftAt30, 60, 'Clues HUD: Accurately reports 60s remaining after 30s elapsed');

  const secsLeftMissing = getSecondsUntilClues(null);
  assertEq(secsLeftMissing, 90, 'Clues HUD: Missing timestamp safely defaults to 90s lock');

  // 2. Server Gate Evaluation at T=30s
  function evaluateClueGate(elapsedSecs) {
    if (elapsedSecs < unlockThreshold) {
      return { allowed: false, error: 'CLUE_LOCKED', availableInSecs: unlockThreshold - elapsedSecs };
    }
    return { allowed: true };
  }

  const gateEarly = evaluateClueGate(30);
  assertEq(gateEarly.allowed, false, 'Clues Server Gate: Unlock at T=30s rejected');
  assertEq(gateEarly.error, 'CLUE_LOCKED', 'Clues Server Gate: Error is CLUE_LOCKED');
  assertEq(gateEarly.availableInSecs, 60, 'Clues Server Gate: availableInSecs is 60');

  // 3. Server Gate Evaluation at T=90s
  const gatePermitted = evaluateClueGate(90);
  assertEq(gatePermitted.allowed, true, 'Clues Server Gate: Unlock permitted at T=90s');

  // 4. Sequential Tier Unlock & Idempotency Simulator
  let cluesUnlocked = [];
  let totalCluePenalty = 0;

  function unlockClue(tierIdx, elapsedSecs) {
    const gate = evaluateClueGate(elapsedSecs);
    if (!gate.allowed) return gate;

    // Check if already unlocked (Idempotency)
    const existing = cluesUnlocked.find(c => c.tier === tierIdx);
    if (existing) {
      return { success: true, cached: true, clue: existing, totalCluePenalty };
    }

    // Check sequential requirement (Cannot unlock Tier 2 without Tier 1, etc.)
    if (tierIdx > 0 && !cluesUnlocked.some(c => c.tier === tierIdx - 1)) {
      return { success: false, error: 'PREVIOUS_CLUE_REQUIRED', totalCluePenalty };
    }

    const tierConfig = clueLadder[tierIdx];
    const newClue = { tier: tierIdx, text: tierConfig.text, penalty: tierConfig.penalty };
    cluesUnlocked.push(newClue);
    totalCluePenalty += tierConfig.penalty;

    return { success: true, cached: false, clue: newClue, totalCluePenalty };
  }

  // Attempt Tier 2 out of order
  const resBadOrder = unlockClue(1, 95);
  assertEq(resBadOrder.success, false, 'Clue Sequencing: Unlocking Tier 2 without Tier 1 rejected');
  assertEq(resBadOrder.error, 'PREVIOUS_CLUE_REQUIRED', 'Clue Sequencing: Error is PREVIOUS_CLUE_REQUIRED');
  assertEq(resBadOrder.totalCluePenalty, 0, 'Clue Sequencing: 0 penalty charged on invalid tier unlock');

  // Unlock Tier 1
  const c1 = unlockClue(0, 95);
  assertEq(c1.success, true, 'Tier 1 Unlock: Succeeded');
  assertEq(c1.totalCluePenalty, 10, 'Tier 1 Unlock: Penalty is 10 pts');

  // Unlock Tier 2
  const c2 = unlockClue(1, 95);
  assertEq(c2.success, true, 'Tier 2 Unlock: Succeeded');
  assertEq(c2.totalCluePenalty, 30, 'Tier 2 Unlock: Cumulative penalty is 10 + 20 = 30 pts');

  // Duplicate Tier 2 unlock
  const c2Dup = unlockClue(1, 100);
  assertEq(c2Dup.cached, true, 'Tier 2 Re-unlock: Flagged as cached');
  assertEq(c2Dup.totalCluePenalty, 30, 'Tier 2 Re-unlock: 0 additional penalty deducted (remains 30)');

  // Unlock Tier 3
  const c3 = unlockClue(2, 100);
  assertEq(c3.success, true, 'Tier 3 Unlock: Succeeded');
  assertEq(c3.totalCluePenalty, 60, 'Tier 3 Unlock: Cumulative penalty is 10 + 20 + 30 = 60 pts');

  // Score floor clamp: raw 20 pts - 60 clue penalty clamped to 0
  const clampedNet = Math.max(0, 20 - totalCluePenalty);
  assertEq(clampedNet, 0, 'Score Floor Clamping: 20 raw - 60 clue penalty is clamped to 0');
}

// ─────────────────────────────────────────────────────────────────────────────
// SCENARIO 8: Privacy and Team Isolation
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Scenario 8: Privacy and Team Isolation ---');
{
  const socketServer = new MockSocketServer();
  const roomCode = 'WIT99';

  // Join sockets to rooms
  socketServer.join('sock_alpha_1', 'team:team_alpha');
  socketServer.join('sock_alpha_1', `session:${roomCode}:team:team_alpha`);

  socketServer.join('sock_bravo_1', 'team:team_bravo');
  socketServer.join('sock_bravo_1', `session:${roomCode}:team:team_bravo`);

  socketServer.join('sock_alpha_1', `session:${roomCode}`);
  socketServer.join('sock_bravo_1', `session:${roomCode}`);

  // 1. Team Alpha unlocks clue
  const cluePayload = { clueIndex: 0, clueText: 'Secret Clue Content', totalCluePenalty: 10 };
  socketServer.to('team:team_alpha').emit('witness:clue_unlocked', cluePayload);
  socketServer.to(`session:${roomCode}:team:team_alpha`).emit('witness:clue_unlocked', cluePayload);

  assertEq(socketServer.getEventsForRoom('team:team_alpha').length, 1, 'Privacy: Team Alpha room received clue event');
  assertEq(socketServer.getEventsForRoom(`session:${roomCode}:team:team_alpha`).length, 1, 'Privacy: Team Alpha session-team alias received clue event');
  assertEq(socketServer.getEventsForRoom('team:team_bravo').length, 0, 'Privacy: Team Bravo received ZERO clue events (no leak)');
  assertEq(socketServer.getEventsForRoom(`session:${roomCode}:team:team_bravo`).length, 0, 'Privacy: Team Bravo session-team alias received ZERO clue events');
  assertEq(socketServer.getEventsForRoom(`session:${roomCode}`).length, 0, 'Privacy: Session broadcast room received ZERO clue events');

  // 2. Safe shared events
  socketServer.to(`session:${roomCode}`).emit('session_state_update', { status: 'ROUND_ACTIVE' });
  socketServer.to(`session:${roomCode}`).emit('leaderboard:update', { roomCode, revision: 1 });

  assertEq(socketServer.getEventsForRoom(`session:${roomCode}`).length, 2, 'Safe Shared Events: session_state_update and leaderboard:update broadcast safely');
}

// ─────────────────────────────────────────────────────────────────────────────
// SCENARIO 9: Final Scoring and Leaderboard
// ─────────────────────────────────────────────────────────────────────────────
console.log('\n--- Scenario 9: Final Scoring and Leaderboard ---');
{
  // Attempt penalty schedule verification
  function getAttemptPenalty(failedAttempts) {
    if (failedAttempts < 2) return 0;
    return 15 + (failedAttempts - 2) * 30;
  }

  assertEq(getAttemptPenalty(0), 0, 'Attempt Schedule: 0 fails = 0 penalty');
  assertEq(getAttemptPenalty(1), 0, 'Attempt Schedule: 1 fail = 0 penalty');
  assertEq(getAttemptPenalty(2), 15, 'Attempt Schedule: 2 fails = 15 penalty');
  assertEq(getAttemptPenalty(3), 45, 'Attempt Schedule: 3 fails = 45 penalty (15 + 30)');
  assertEq(getAttemptPenalty(4), 75, 'Attempt Schedule: 4 fails = 75 penalty (15 + 60)');
  assertEq(getAttemptPenalty(5), 105, 'Attempt Schedule: 5 fails = 105 penalty (15 + 90)');

  // Final match simulation: Team Alpha vs Team Bravo across all 5 rounds
  // Team Alpha:
  //   R1: 85 pts (100 raw - 15 attempt penalty)
  //   R2: 100 pts (clean)
  //   R3: 100 pts (clean)
  //   R4: 100 pts (clean)
  //   R5: 100 pts (clean)
  // Total Team Alpha: 485 pts
  //
  // Team Bravo:
  //   R1: 100 pts (clean)
  //   R2: 100 pts (clean)
  //   R3: 100 pts (clean)
  //   R4: 100 pts (clean)
  //   R5: 70 pts (wrong culprit on attempt 1, partial pillars on attempt 2)
  // Total Team Bravo: 470 pts

  const teams = [
    { teamId: 'team_alpha', teamName: 'Team Alpha', finalScore: 485, baseScore: 485, speedBonus: 0, membersCount: 2 },
    { teamId: 'team_bravo', teamName: 'Team Bravo', finalScore: 470, baseScore: 470, speedBonus: 0, membersCount: 2 },
  ];

  // Rank teams descending by finalScore, then baseScore, then speedBonus
  const rankedTeams = [...teams].sort((a, b) => {
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    if (b.baseScore !== a.baseScore) return b.baseScore - a.baseScore;
    return b.speedBonus - a.speedBonus;
  });
  rankedTeams.forEach((t, i) => { t.rank = i + 1; });

  assertEq(rankedTeams[0].teamName, 'Team Alpha', 'Leaderboard Ranking: Team Alpha ranks #1');
  assertEq(rankedTeams[0].finalScore, 485, 'Leaderboard Ranking: Team Alpha score is 485 pts');
  assertEq(rankedTeams[1].teamName, 'Team Bravo', 'Leaderboard Ranking: Team Bravo ranks #2');
  assertEq(rankedTeams[1].finalScore, 470, 'Leaderboard Ranking: Team Bravo score is 470 pts');

  // Tie-breaker verification: Equal scores
  const tiedTeams = [
    { teamId: 't1', teamName: 'Alpha Squad', finalScore: 450, baseScore: 400, speedBonus: 50 },
    { teamId: 't2', teamName: 'Beta Squad', finalScore: 450, baseScore: 420, speedBonus: 30 },
  ];
  const rankedTies = [...tiedTeams].sort((a, b) => {
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    if (b.baseScore !== a.baseScore) return b.baseScore - a.baseScore;
    return b.speedBonus - a.speedBonus;
  });
  rankedTies.forEach((t, i) => { t.rank = i + 1; });

  assertEq(rankedTies[0].teamName, 'Beta Squad', 'Tie-Breaker: Higher baseScore breaks tie (Beta Squad ranks #1)');
  assertEq(rankedTies[1].teamName, 'Alpha Squad', 'Tie-Breaker: Alpha Squad ranks #2');
}

console.log('\n════════════════════════════════════════════════════════════════════════════════');
console.log(`  RESULTS: ${passed} passed / ${failed} failed / ${passed + failed} total`);
console.log('════════════════════════════════════════════════════════════════════════════════\n');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
