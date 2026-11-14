import { PrismaClient } from '@prisma/client';
import { PLATFORM_CLUBS } from '../../server/src/lib/platformClubs';

const prisma = new PrismaClient();

async function main() {
  const isConfirmed = process.env.CONFIRM_DESTRUCTIVE_CLEANUP === 'true';

  console.log('--- TERMINAL Maintenance: Club Cleanup ---');

  const allowedClubs = new Set(PLATFORM_CLUBS.map((c) => `${c.name}\0${c.slug}`));
  const existingClubs = await prisma.club.findMany({ select: { id: true, name: true, slug: true } });

  const unwantedClubs = existingClubs.filter(
    (club) => !allowedClubs.has(`${club.name}\0${club.slug}`)
  );

  if (unwantedClubs.length === 0) {
    console.log('✅ All clubs in the database match PLATFORM_CLUBS. No action needed.');
    return;
  }

  const unwantedIds = unwantedClubs.map((c) => c.id);

  const [affectedGames, affectedEvents] = await Promise.all([
    prisma.game.count({ where: { clubId: { in: unwantedIds } } }),
    prisma.event.count({ where: { clubId: { in: unwantedIds } } }),
  ]);

  console.log(`Found ${unwantedClubs.length} unsupported club(s):`);
  for (const c of unwantedClubs) {
    console.log(`  - [${c.id}] ${c.name} (${c.slug})`);
  }
  console.log(`Associated records that would be detached: ${affectedGames} game(s), ${affectedEvents} event(s).`);

  if (!isConfirmed) {
    console.log('\n🔒 [DRY-RUN MODE] No records were modified.');
    console.log('   To permanently remove these clubs and detach associated games/events, rerun with:');
    console.log('   CONFIRM_DESTRUCTIVE_CLEANUP=true npm run maintenance:cleanup-clubs\n');
    return;
  }

  console.log('\n⚠️ CONFIRM_DESTRUCTIVE_CLEANUP=true received. Executing transaction...');

  await prisma.$transaction([
    prisma.game.updateMany({
      where: { clubId: { in: unwantedIds } },
      data: { clubId: null },
    }),
    prisma.event.updateMany({
      where: { clubId: { in: unwantedIds } },
      data: { clubId: null },
    }),
    prisma.club.deleteMany({
      where: { id: { in: unwantedIds } },
    }),
  ]);

  console.log(`🧹 Successfully cleaned up ${unwantedClubs.length} unsupported club(s).`);
}

main()
  .catch((err) => {
    console.error('Club cleanup failed:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
