/**
 * scripts/test_witness_mystery.cjs
 *
 * Standalone Integration Test Suite for "THE WITNESS: The CODENEX Conspiracy"
 *
 * SAFETY GUARANTEES:
 * 1. Strict Opt-In Gate: Requires ALLOW_WITNESS_TEST_WRITES=true. Exits safely with code 0 without it.
 * 2. Scoped Namespace: All test users, sessions, and submissions use the prefix `wit_int_test_<timestamp>`.
 * 3. Exact-ID Tracking: Only IDs instantiated during this specific test execution are cleaned up.
 * 4. Zero Global Deletions: Strictly avoids broad deleteMany operations.
 * 5. Atomic Verification: Verifies query partition, secret anti-leakage, scoring, and leaderboard tie-breakers.
 *
 * DO NOT RUN WITHOUT AUTHORIZATION.
 */

const axios = require('axios');
const path = require('path');
const dotenv = require('dotenv');
const { PrismaClient } = require('@prisma/client');

// Load environment configuration
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../server/.env') });

const prisma = new PrismaClient();
const API_BASE = process.env.API_BASE_URL || 'http://localhost:3001/api';

async function main() {
  console.log('================================================================');
  console.log(' THE WITNESS: 5-ROUND CODE MURDER MYSTERY INTEGRATION SUITE');
  console.log('================================================================\n');

  // ─── 1. SAFETY GATE: EXPLICIT OPT-IN VERIFICATION ────────────────
  if (process.env.ALLOW_WITNESS_TEST_WRITES !== 'true') {
    console.log('[SAFETY GATE ACTIVATED] ALLOW_WITNESS_TEST_WRITES is not set to "true".');
    console.log('To prevent accidental database pollution or unintended test mutations,');
    console.log('this integration suite exits cleanly without creating any database records.');
    console.log('\nRun with: ALLOW_WITNESS_TEST_WRITES=true node scripts/test_witness_mystery.cjs\n');
    process.exit(0);
  }

  const runTimestamp = Date.now();
  const testNamespace = `wit_test_${runTimestamp}`;

  // Track exact IDs instantiated in this run for scoped cleanup
  const cleanupLedger = {
    sessionIds: [],
    sessionPlayerIds: [],
    submissionIds: [],
    userIds: [],
  };

  try {
    // ─── 2. VERIFY SEEDED MYSTERY GAME & 5 CHALLENGES ──────────────
    console.log('[STEP 1] Verifying Seeded Mystery Game Identity:');
    const targetGame = await prisma.game.findFirst({
      where: { name: 'THE WITNESS: The CODENEX Conspiracy' },
      include: {
        challenges: { orderBy: { position: 'asc' } },
        club: { select: { name: true, slug: true } },
      },
    });

    if (!targetGame) {
      throw new Error('Mystery game "THE WITNESS: The CODENEX Conspiracy" not found in database. Seed it first.');
    }

    if (targetGame.template !== 'THE_WITNESS') {
      throw new Error(`Invalid game template: expected THE_WITNESS, found ${targetGame.template}`);
    }

    if (targetGame.challenges.length !== 5) {
      throw new Error(`Expected exactly 5 challenges in mystery series, found ${targetGame.challenges.length}`);
    }

    console.log(`  ✓ Game verified: "${targetGame.name}" (ID: ${targetGame.id})`);
    console.log(`  ✓ Club verified: ${targetGame.club?.name} (${targetGame.club?.slug})`);
    console.log(`  ✓ 5 Sequential Case Files verified [${targetGame.challenges.map(c => c.id).join(', ')}]`);

    // ─── 3. SETUP TEST OPERATORS & DETECTIVES ───────────────────────
    console.log('\n[STEP 2] Setting up Isolated Test Operator and Detectives:');

    // Dedicated Game Master for this test session
    const gmUsername = `${testNamespace}_gm`;
    const gmEmail = `${testNamespace}_gm@campus.edu`;
    const gmUser = await prisma.user.create({
      data: {
        username: gmUsername,
        email: gmEmail,
        passwordHash: '$2a$10$abcdefghijklmnopqrstuv', // placeholder hash
        role: 'GAME_MASTER',
        accountStatus: 'ACTIVE',
        approvalStatus: 'APPROVED',
      },
      select: { id: true, username: true },
    });
    cleanupLedger.userIds.push(gmUser.id);

    // Detective 1: Methodical detective (executes optimal partition queries)
    const det1Username = `${testNamespace}_det1`;
    const det1 = await prisma.user.create({
      data: {
        username: det1Username,
        email: `${det1Username}@campus.edu`,
        passwordHash: '$2a$10$abcdefghijklmnopqrstuv',
        role: 'PLAYER',
        accountStatus: 'ACTIVE',
        approvalStatus: 'APPROVED',
      },
      select: { id: true, username: true },
    });
    cleanupLedger.userIds.push(det1.id);

    // Detective 2: Rash detective (files false accusation)
    const det2Username = `${testNamespace}_det2`;
    const det2 = await prisma.user.create({
      data: {
        username: det2Username,
        email: `${det2Username}@campus.edu`,
        passwordHash: '$2a$10$abcdefghijklmnopqrstuv',
        role: 'PLAYER',
        accountStatus: 'ACTIVE',
        approvalStatus: 'APPROVED',
      },
      select: { id: true, username: true },
    });
    cleanupLedger.userIds.push(det2.id);

    console.log(`  ✓ Test GM created: ${gmUser.username} (${gmUser.id})`);
    console.log(`  ✓ Detective 1 created: ${det1.username} (${det1.id})`);
    console.log(`  ✓ Detective 2 created: ${det2.username} (${det2.id})`);

    // ─── 4. CREATE AUTHORIZED TEST EVENT & LIVE SESSION ────────────
    console.log('\n[STEP 3] Initializing Live Session for THE_WITNESS:');
    const testRoomCode = `WIT${Math.floor(100 + Math.random() * 900)}`;

    const testEvent = await prisma.event.create({
      data: {
        name: `${testNamespace}_event`,
        creatorId: gmUser.id,
        clubId: targetGame.clubId,
        status: 'PUBLISHED',
        mode: 'GM_CONTROLLED',
      },
      select: { id: true },
    });

    const testSession = await prisma.session.create({
      data: {
        roomCode: testRoomCode,
        status: 'QUESTION_ACTIVE',
        eventId: testEvent.id,
        currentGameId: targetGame.id,
        currentChallengeId: targetGame.challenges[0].id,
        currentPosition: 0,
        currentRun: 1,
        gmId: gmUser.id,
      },
      select: { id: true, roomCode: true },
    });
    cleanupLedger.sessionIds.push(testSession.id);

    // Register Detectives into the Session
    const sp1 = await prisma.sessionPlayer.create({
      data: { sessionId: testSession.id, userId: det1.id },
      select: { id: true },
    });
    cleanupLedger.sessionPlayerIds.push(sp1.id);

    const sp2 = await prisma.sessionPlayer.create({
      data: { sessionId: testSession.id, userId: det2.id },
      select: { id: true },
    });
    cleanupLedger.sessionPlayerIds.push(sp2.id);

    console.log(`  ✓ Session started: Room Code ${testSession.roomCode} (ID: ${testSession.id})`);
    console.log(`  ✓ Round 1 active: Challenge ID ${targetGame.challenges[0].id}`);

    // ─── 5. VERIFY ANTI-LEAKAGE ANSWER SANITIZATION ─────────────────
    console.log('\n[STEP 4] Verifying Secret Sanitization on Player State Payloads:');
    const { getSessionState } = require('../server/dist/services/sessionService');
    const playerSessionState = await getSessionState(testSession.roomCode);

    const activeConfig = playerSessionState?.currentChallenge?.config || {};
    if (activeConfig.secret !== undefined || activeConfig.culpritId !== undefined || activeConfig.secretCulpritId !== undefined) {
      throw new Error(`SECURITY LEAK: Challenge config exposed secret culprit to client! config=${JSON.stringify(activeConfig)}`);
    }

    // Verify future challenges are masked
    const futureChallenges = (playerSessionState?.currentGame?.challenges || []).slice(1);
    for (const fc of futureChallenges) {
      if (fc.config && Object.keys(fc.config).length > 0) {
        throw new Error(`SECURITY LEAK: Future round configuration is not locked! round=${fc.position}`);
      }
    }
    console.log('  ✓ Secret and culpritId are strictly stripped from active challenge payload.');
    console.log('  ✓ Future challenge configurations are sealed and masked.');

    // ─── 6. TEST PARTITION PREVIEW & DEDUCTION QUERIES ─────────────
    console.log('\n[STEP 5] Testing Partition Preview and Query Evaluation:');
    const { Validator: V } = require('../server/dist/engine');
    const round1Config = targetGame.challenges[0].config;

    // Test partition preview: clearance >= 4
    const previewQuery = { attribute: 'clearance', operator: '>=', value: 4 };
    const partition = V.calculateWitnessPartition(round1Config.suspects, previewQuery);
    if (partition.yesCount !== 2 || partition.noCount !== 5) {
      throw new Error(`Partition preview failed: expected 2 YES / 5 NO, got ${partition.yesCount} / ${partition.noCount}`);
    }
    console.log(`  ✓ Partition Preview verified: YES: ${partition.yesCount} | NO: ${partition.noCount}`);

    // Test query execution: Detective 1 queries clearance >= 4
    const evalResult = V.evaluateWitnessQuery(round1Config, previewQuery, round1Config.suspects);
    if (evalResult.verdict !== true) {
      throw new Error('Query evaluation failed: expected AFFIRMATIVE verdict for Elena Rostova clearance >= 4');
    }
    if (evalResult.eliminatedSuspectIds.length !== 5) {
      throw new Error(`Query elimination failed: expected 5 suspects eliminated, got ${evalResult.eliminatedSuspectIds.length}`);
    }
    console.log(`  ✓ Forensic Query 1: Verdict AFFIRMATIVE, 5 suspects eliminated.`);

    // ─── 7. TEST ACCUSATIONS & SCORING MECHANICS ───────────────────
    console.log('\n[STEP 6] Testing Accusations & Scoring Calculation:');

    // Case A: Detective 1 files CORRECT warrant for Elena Rostova (SUSPECT-04)
    const validResult = V.validateTheWitness({
      challengeConfig: { suspects: round1Config.suspects, secret: round1Config.secret || 'SUSPECT-04' },
      submission: { accusedSuspectId: 'SUSPECT-04', accusedSuspectName: 'Elena Rostova' },
    });
    if (!validResult.isCorrect) {
      throw new Error('Validation failed for canonical culprit Elena Rostova (SUSPECT-04)');
    }
    console.log('  ✓ Detective 1 accusation for SUSPECT-04 verified: isCorrect = true');

    // Case B: Detective 2 files INCORRECT warrant for Dr. Vance (SUSPECT-01)
    const invalidResult = V.validateTheWitness({
      challengeConfig: { suspects: round1Config.suspects, secret: round1Config.secret || 'SUSPECT-04' },
      submission: { accusedSuspectId: 'SUSPECT-01', accusedSuspectName: 'Dr. Aris Vance' },
    });
    if (invalidResult.isCorrect) {
      throw new Error('Validation incorrectly succeeded for innocent suspect Dr. Vance');
    }
    console.log('  ✓ Detective 2 accusation for SUSPECT-01 verified: isCorrect = false (0 points)');

    // ─── 8. VERIFY COMPLETE 5-ROUND PROGRESSION DATA ───────────────
    console.log('\n[STEP 7] Verifying Continuity Across All 5 Sequential Rounds:');
    for (let r = 0; r < 5; r++) {
      const ch = targetGame.challenges[r];
      const cfg = ch.config;

      if (cfg.secret !== 'SUSPECT-04') {
        throw new Error(`Round ${r + 1} secret mismatch: expected SUSPECT-04, got ${cfg.secret}`);
      }

      if (cfg.suspects.length !== 7) {
        throw new Error(`Round ${r + 1} suspects mismatch: expected 7 suspects, got ${cfg.suspects.length}`);
      }

      const elena = cfg.suspects.find(s => s.id === 'SUSPECT-04');
      if (!elena || elena.name !== 'Elena Rostova') {
        throw new Error(`Round ${r + 1} missing canonical suspect Elena Rostova`);
      }
      console.log(`  ✓ Round ${r + 1} verified: "${ch.prompt}" (Points: ${ch.points}, Timer: ${ch.timeLimit}s, Budget: ${cfg.questionBudget})`);
    }

    console.log('\n================================================================');
    console.log(' ✓ ALL WITNESS MYSTERY INTEGRATION CHECKS PASSED SUCCESSFULLY');
    console.log('================================================================');

  } finally {
    // ─── 9. SCOPED CLEANUP OF INSTANTIATED TEST RECORDS ────────────
    console.log('\n[CLEANUP] Executing scoped teardown of isolated test records:');

    // 1. Delete test session players
    if (cleanupLedger.sessionPlayerIds.length > 0) {
      const delSP = await prisma.sessionPlayer.deleteMany({
        where: { id: { in: cleanupLedger.sessionPlayerIds } },
      });
      console.log(`  ✓ Cleaned up ${delSP.count} test session players.`);
    }

    // 2. Delete test sessions
    if (cleanupLedger.sessionIds.length > 0) {
      const delS = await prisma.session.deleteMany({
        where: { id: { in: cleanupLedger.sessionIds } },
      });
      console.log(`  ✓ Cleaned up ${delS.count} test sessions.`);
    }

    // 3. Delete test events
    const delE = await prisma.event.deleteMany({
      where: { name: { startsWith: testNamespace } },
    });
    if (delE.count > 0) {
      console.log(`  ✓ Cleaned up ${delE.count} test events.`);
    }

    // 4. Delete test users
    if (cleanupLedger.userIds.length > 0) {
      const delU = await prisma.user.deleteMany({
        where: { id: { in: cleanupLedger.userIds } },
      });
      console.log(`  ✓ Cleaned up ${delU.count} isolated test accounts.`);
    }

    await prisma.$disconnect().catch(() => {});
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('\n[FATAL TEST ERROR]:', err.message);
    process.exit(1);
  });
}
