/**
 * scripts/seeds/seed_bug_hunt.cjs
 *
 * Seeds official BUG_HUNT game instance into terminal_test.
 */

'use strict';

const { getTestPrisma, verifyDatabaseSafeguard, getOrCreateDesigner } = require('./seed_helper.cjs');

const CASE_17_SCHOLARSHIP = {
  title: 'CASE #17: THE MISSING SCHOLARSHIP',
  system: 'Campus Scholarship Eligibility Engine',
  narrative: 'The scholarship engine is marking students incorrectly. A student with 72% attendance was marked ELIGIBLE when university policy requires at least 75%.',
  reproduction: {
    input: { attendance: 72 },
    expected: 'NOT ELIGIBLE',
    actual: 'ELIGIBLE',
    description: 'Enter attendance 72% to reproduce the faulty behavior.',
  },
  rules: [
    {
      id: 'rule_a',
      label: 'RULE A',
      description: 'Attendance is 75% or above → Mark ELIGIBLE',
      field: 'attendance',
      operator: '>=',
      threshold: 75,
      output: 'ELIGIBLE',
    },
    {
      id: 'rule_b',
      label: 'RULE B',
      description: 'Attendance is 50% or above → Mark ELIGIBLE',
      field: 'attendance',
      operator: '>=',
      threshold: 50,
      output: 'ELIGIBLE',
      hasBug: true,
    },
    {
      id: 'rule_c',
      label: 'RULE C',
      description: 'Attendance is below 50% → Mark NOT ELIGIBLE',
      field: 'attendance',
      operator: '<',
      threshold: 50,
      output: 'NOT ELIGIBLE',
    },
  ],
  defaultOutput: 'NOT ELIGIBLE',
  bug: {
    ruleId: 'rule_b',
    type: 'WRONG_THRESHOLD',
    description: 'Rule B premature threshold marks 50-74% as ELIGIBLE.',
  },
  regressionTests: [
    { input: { attendance: 72 }, expected: 'NOT ELIGIBLE', description: 'Borderline failing student' },
    { input: { attendance: 49 }, expected: 'NOT ELIGIBLE', description: 'Failing student' },
    { input: { attendance: 75 }, expected: 'ELIGIBLE', description: 'Exact threshold passing student' },
    { input: { attendance: 91 }, expected: 'ELIGIBLE', description: 'High attendance passing student' },
  ],
  allowedAttempts: 5,
  storyClue: 'Scholarship registry unlocked. Sector clue: CIPHER-99.',
  difficulty: 'MEDIUM',
};

async function seed() {
  const prisma = getTestPrisma();
  await verifyDatabaseSafeguard(prisma);

  const designer = await getOrCreateDesigner(prisma);

  const gameName = 'DEAD CODE: THE BUG HUNT';
  let game = await prisma.game.findFirst({
    where: { name: gameName }
  });

  if (!game) {
    game = await prisma.game.create({
      data: {
        name: gameName,
        description: 'Triage software logic defects: reproduce errors with test inputs, diagnose flawed decision rules, and patch bugs with regression suites.',
        template: 'BUG_HUNT',
        status: 'PUBLISHED',
        maxPlayers: 200,
        teamsEnabled: true,
        maxTeamSize: 4,
        allowLateJoin: true,
        leaderboardVisibility: 'LIVE',
        speedBonus: false,
        designerId: designer.id,
        config: CASE_17_SCHOLARSHIP,
      }
    });
    console.log(`✓ Created Game '${game.name}' (${game.id})`);
  } else {
    game = await prisma.game.update({
      where: { id: game.id },
      data: {
        status: 'PUBLISHED',
        template: 'BUG_HUNT',
        config: CASE_17_SCHOLARSHIP,
      }
    });
    console.log(`✓ Updated Game '${game.name}' (${game.id})`);
  }

  // Upsert challenge
  let challenge = await prisma.challenge.findFirst({
    where: { gameId: game.id, type: 'DECISION' }
  });

  if (!challenge) {
    challenge = await prisma.challenge.create({
      data: {
        gameId: game.id,
        position: 0,
        type: 'DECISION',
        prompt: CASE_17_SCHOLARSHIP.narrative,
        config: CASE_17_SCHOLARSHIP,
        points: 150,
        timeLimit: 120,
      }
    });
    console.log(`✓ Created Challenge (${challenge.id})`);
  } else {
    challenge = await prisma.challenge.update({
      where: { id: challenge.id },
      data: {
        prompt: CASE_17_SCHOLARSHIP.narrative,
        config: CASE_17_SCHOLARSHIP,
        points: 150,
        timeLimit: 120,
      }
    });
    console.log(`✓ Updated Challenge (${challenge.id})`);
  }

  console.log(`[SEED COMPLETE] BUG_HUNT gameId: ${game.id}`);
  return { gameId: game.id, challengeId: challenge.id };
}

if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch(err => {
      console.error('Seed Error:', err);
      process.exit(1);
    })
    .finally(async () => {
      const prisma = getTestPrisma();
      await prisma.$disconnect();
    });
}

module.exports = { seed, CASE_17_SCHOLARSHIP };

