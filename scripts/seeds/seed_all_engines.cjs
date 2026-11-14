/**
 * scripts/seeds/seed_all_engines.cjs
 *
 * Master Runner to seed all 5 operational specialized game engines into terminal_test:
 * - ROGUE_SCANNER
 * - SIGNAL_ROUTER
 * - SILENT_MISSION
 * - THE_THRESHOLD
 * - BUG_HUNT
 */

'use strict';

const { getTestPrisma, verifyDatabaseSafeguard } = require('./seed_helper.cjs');
const { seed: seedRogueScanner } = require('./seed_rogue_scanner.cjs');
const { seed: seedSignalRouter } = require('./seed_signal_router.cjs');
const { seed: seedSilentMission } = require('./seed_silent_mission.cjs');
const { seed: seedTheThreshold } = require('./seed_the_threshold.cjs');
const { seed: seedBugHunt } = require('./seed_bug_hunt.cjs');

async function main() {
  console.log('================================================================');
  console.log('TERMINAL — SEEDING OPERATIONAL GAME ENGINES (TEST ENVIRONMENT)');
  console.log('================================================================\n');

  const prisma = getTestPrisma();
  await verifyDatabaseSafeguard(prisma);

  const results = {};

  console.log('\n[1/5] Seeding ROGUE_SCANNER...');
  results.rogueScanner = await seedRogueScanner();

  console.log('\n[2/5] Seeding SIGNAL_ROUTER...');
  results.signalRouter = await seedSignalRouter();

  console.log('\n[3/5] Seeding SILENT_MISSION...');
  results.silentMission = await seedSilentMission();

  console.log('\n[4/5] Seeding THE_THRESHOLD...');
  results.theThreshold = await seedTheThreshold();

  console.log('\n[5/5] Seeding BUG_HUNT...');
  results.bugHunt = await seedBugHunt();

  console.log('\n================================================================');
  console.log('✓ ALL OPERATIONAL GAME ENGINES SUCCESSFULLY SEEDED');
  console.log('================================================================');
  console.table(results);
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch(err => {
      console.error('\n❌ SEEDING FAILED:', err.message || err);
      process.exit(1);
    })
    .finally(async () => {
      const prisma = getTestPrisma();
      await prisma.$disconnect();
    });
}

module.exports = { main };

