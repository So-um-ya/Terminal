/**
 * scripts/seeds/seed_the_threshold.cjs
 *
 * Seeds official THE_THRESHOLD game instance into terminal_test.
 */

'use strict';

const { getTestPrisma, verifyDatabaseSafeguard, getOrCreateDesigner } = require('./seed_helper.cjs');

const THRESHOLD_CONFIG = {
  scenarioId: 'THRESHOLD-QA-01',
  scenarioTitle: 'OPERATION SENTINEL TRIAGE: ACUTE CARDIAC ISCHEMIA',
  system: 'Apex Emergency Triage Network',
  missionBrief: 'Calibrate the diagnostic risk threshold for acute ischemia alerts under asymmetric loss.',
  costMatrix: {
    falseNegativeCost: 10000,
    falsePositiveCost: 500,
    maxIncidentBudget: 25000,
  },
  phase1Baseline: {
    populationName: 'Standard Municipal Admissions (N=100)',
    benignDistribution: { mean: 32, stdDev: 10, count: 75 },
    criticalDistribution: { mean: 68, stdDev: 11, count: 25 },
    optimalThresholdRange: [50, 56],
  },
  phase2Shift: {
    shiftName: 'Geriatric Sub-Cohort Surge (Distribution Drift)',
    benignDistribution: { mean: 42, stdDev: 12, count: 60 },
    criticalDistribution: { mean: 54, stdDev: 12, count: 40 },
    maxIncidentBudget: 35000,
    optimalThresholdRange: [22, 28],
  },
  probeTokens: 3,
  scoring: {
    basePoints: 100,
    optimalBonus: 50,
    zeroLossBonus: 30,
    shiftResilienceBonus: 30,
    unusedProbeBonus: 10,
    cleanSheetBonus: 20,
    retryPenalty: -15,
  },
};

async function seed() {
  const prisma = getTestPrisma();
  await verifyDatabaseSafeguard(prisma);

  const designer = await getOrCreateDesigner(prisma);

  const gameName = 'THE THRESHOLD: OPERATION SENTINEL TRIAGE';
  let game = await prisma.game.findFirst({
    where: { name: gameName }
  });

  if (!game) {
    game = await prisma.game.create({
      data: {
        name: gameName,
        description: 'Asymmetric classification and population drift triage: calibrate risk decision boundaries under financial loss matrices.',
        template: 'THE_THRESHOLD',
        status: 'PUBLISHED',
        maxPlayers: 200,
        teamsEnabled: true,
        maxTeamSize: 4,
        allowLateJoin: true,
        leaderboardVisibility: 'LIVE',
        speedBonus: false,
        designerId: designer.id,
        config: THRESHOLD_CONFIG,
      }
    });
    console.log(`✓ Created Game '${game.name}' (${game.id})`);
  } else {
    game = await prisma.game.update({
      where: { id: game.id },
      data: {
        status: 'PUBLISHED',
        template: 'THE_THRESHOLD',
        config: THRESHOLD_CONFIG,
      }
    });
    console.log(`✓ Updated Game '${game.name}' (${game.id})`);
  }

  // Upsert challenge
  let challenge = await prisma.challenge.findFirst({
    where: { gameId: game.id, type: 'THRESHOLD_CALIBRATION' }
  });

  if (!challenge) {
    challenge = await prisma.challenge.create({
      data: {
        gameId: game.id,
        position: 0,
        type: 'THRESHOLD_CALIBRATION',
        prompt: THRESHOLD_CONFIG.missionBrief,
        config: THRESHOLD_CONFIG,
        points: 100,
        timeLimit: 180,
      }
    });
    console.log(`✓ Created Challenge (${challenge.id})`);
  } else {
    challenge = await prisma.challenge.update({
      where: { id: challenge.id },
      data: {
        prompt: THRESHOLD_CONFIG.missionBrief,
        config: THRESHOLD_CONFIG,
        points: 100,
        timeLimit: 180,
      }
    });
    console.log(`✓ Updated Challenge (${challenge.id})`);
  }

  console.log(`[SEED COMPLETE] THE_THRESHOLD gameId: ${game.id}`);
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

module.exports = { seed, THRESHOLD_CONFIG };

