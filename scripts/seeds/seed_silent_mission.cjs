/**
 * scripts/seeds/seed_silent_mission.cjs
 *
 * Seeds official SILENT_MISSION game instance into terminal_test.
 */

'use strict';

const { getTestPrisma, verifyDatabaseSafeguard, getOrCreateDesigner } = require('./seed_helper.cjs');

const OP1_COLD_BOOT = {
  operationId: 'OP-01',
  scenarioTitle: 'OPERATION COLD BOOT: FACILITY INFILTRATION',
  missionBrief: 'Infiltrate the perimeter auxiliary substation. Power is restricted to 24V auxiliary bus. Route 480V three-phase power, calibrate optical fiber link, and decrypt access terminal to secure the forward staging outpost.',
  batteryCapacity: 40,
  initialState: {
    POWER_BUS: '24V_AUX',
    FIBER_LINK: 'OFFLINE',
    CIPHER_CORE: 'LOCKED',
    ACCESS_TERMINAL: 'UNAUTHENTICATED',
    COOLANT_LOOP: 'STABLE',
  },
  targetState: {
    ACCESS_TERMINAL: 'AUTHENTICATED',
  },
  actions: [
    {
      id: 'STEP_UP_TRANSFORMER',
      name: 'Step Up Substation Transformer',
      category: 'POWER',
      cost: 15,
      prerequisites: {},
      postconditions: { POWER_BUS: '480V_MAIN' },
      isIrreversible: false,
      description: 'Engages high-voltage coil switches to upgrade 24V auxiliary power to 480V industrial grid.',
    },
    {
      id: 'ALIGN_OPTICAL_FIBER',
      name: 'Calibrate Optical Link',
      category: 'NETWORK',
      cost: 10,
      prerequisites: { POWER_BUS: '480V_MAIN' },
      postconditions: { FIBER_LINK: 'ONLINE' },
      isIrreversible: false,
      description: 'Aligns laser collimator to the primary fiber trunk. Requires high-voltage power.',
    },
    {
      id: 'LOAD_CIPHER_KEYS',
      name: 'Inject Decryption Keys',
      category: 'CRYPTOGRAPHY',
      cost: 10,
      prerequisites: { FIBER_LINK: 'ONLINE' },
      postconditions: { CIPHER_CORE: 'READY' },
      isIrreversible: false,
      description: 'Streams one-time cryptographic pads across the verified optical line to prepare cipher core.',
    },
    {
      id: 'INITIALIZE_TERMINAL',
      name: 'Authenticate Terminal Session',
      category: 'ACCESS',
      cost: 5,
      prerequisites: { CIPHER_CORE: 'READY' },
      postconditions: { ACCESS_TERMINAL: 'AUTHENTICATED' },
      isIrreversible: false,
      description: 'Establishes authorized administrative console session.',
    },
    {
      id: 'PURGE_COOLANT_LOOP',
      name: 'Emergency Coolant Purge',
      category: 'THERMAL',
      cost: 20,
      prerequisites: {},
      postconditions: { COOLANT_LOOP: 'DRAINED' },
      isIrreversible: true,
      description: 'Dumps fluorocarbon coolant. Irreversible environmental state transition.',
    },
  ],
  scoring: {
    basePoints: 100,
    batteryBonusMultiplier: 10,
    firstRunBonus: 30,
    cleanSheetBonus: 20,
    retryPenalty: -15,
  },
};

async function seed() {
  const prisma = getTestPrisma();
  await verifyDatabaseSafeguard(prisma);

  const designer = await getOrCreateDesigner(prisma);

  const gameName = 'SILENT MISSION: OPERATION COLD BOOT';
  let game = await prisma.game.findFirst({
    where: { name: gameName }
  });

  if (!game) {
    game = await prisma.game.create({
      data: {
        name: gameName,
        description: 'Autonomous mission planning: sequence dependent actions under strict battery conservation constraints.',
        template: 'SILENT_MISSION',
        status: 'PUBLISHED',
        maxPlayers: 200,
        teamsEnabled: true,
        maxTeamSize: 4,
        allowLateJoin: true,
        leaderboardVisibility: 'LIVE',
        speedBonus: false,
        designerId: designer.id,
        config: OP1_COLD_BOOT,
      }
    });
    console.log(`✓ Created Game '${game.name}' (${game.id})`);
  } else {
    game = await prisma.game.update({
      where: { id: game.id },
      data: {
        status: 'PUBLISHED',
        template: 'SILENT_MISSION',
        config: OP1_COLD_BOOT,
      }
    });
    console.log(`✓ Updated Game '${game.name}' (${game.id})`);
  }

  // Upsert challenge
  let challenge = await prisma.challenge.findFirst({
    where: { gameId: game.id, type: 'MISSION_PLAN' }
  });

  if (!challenge) {
    challenge = await prisma.challenge.create({
      data: {
        gameId: game.id,
        position: 0,
        type: 'MISSION_PLAN',
        prompt: OP1_COLD_BOOT.missionBrief,
        config: OP1_COLD_BOOT,
        points: 100,
        timeLimit: 120,
      }
    });
    console.log(`✓ Created Challenge (${challenge.id})`);
  } else {
    challenge = await prisma.challenge.update({
      where: { id: challenge.id },
      data: {
        prompt: OP1_COLD_BOOT.missionBrief,
        config: OP1_COLD_BOOT,
        points: 100,
        timeLimit: 120,
      }
    });
    console.log(`✓ Updated Challenge (${challenge.id})`);
  }

  console.log(`[SEED COMPLETE] SILENT_MISSION gameId: ${game.id}`);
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

module.exports = { seed, OP1_COLD_BOOT };

