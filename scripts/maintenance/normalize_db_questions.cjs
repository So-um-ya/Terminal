const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  const isConfirmed = process.env.CONFIRM_NORMALIZE === 'true';
  console.log('--- DATABASE QUESTION AUDIT & NORMALIZATION ---');
  if (!isConfirmed) {
    console.log('🔒 Running in DRY-RUN mode. Set CONFIRM_NORMALIZE=true to apply updates.\n');
  }

  const challenges = await prisma.challenge.findMany();
  let normalizedCount = 0;
  const issuesFound = [];

  for (const c of challenges) {
    const config = c.config || {};
    let needsUpdate = false;
    let newConfig = { ...config };

    if (c.type === 'MULTIPLE_CHOICE' || c.type === 'MULTI_CHOICE') {
      if (typeof config.answer === 'string') {
        newConfig.answer = [config.answer];
        needsUpdate = true;
        issuesFound.push({
          id: c.id,
          type: c.type,
          issue: `Answer was string "${config.answer}", normalized to array ["${config.answer}"]`
        });
      }
    } else if (c.type === 'SINGLE_CHOICE' || c.type === 'CHOICE') {
      if (Array.isArray(config.answer)) {
        newConfig.answer = config.answer[0] || '';
        needsUpdate = true;
        issuesFound.push({
          id: c.id,
          type: c.type,
          issue: `Answer was array ${JSON.stringify(config.answer)}, normalized to string "${newConfig.answer}"`
        });
      }
    } else if (c.type === 'TRUE_FALSE') {
      const validOptions = ['True', 'False'];
      if (!Array.isArray(config.options) || config.options.length !== 2 || config.options[0] !== 'True' || config.options[1] !== 'False') {
        newConfig.options = validOptions;
        needsUpdate = true;
      }
      if (config.answer !== 'True' && config.answer !== 'False') {
        const lower = String(config.answer).toLowerCase();
        newConfig.answer = lower === 'false' ? 'False' : 'True';
        needsUpdate = true;
      }
      if (needsUpdate) {
        issuesFound.push({
          id: c.id,
          type: c.type,
          issue: `Normalized True/False options/answer for ${c.id}`
        });
      }
    }

    if (needsUpdate) {
      if (isConfirmed) {
        await prisma.challenge.update({
          where: { id: c.id },
          data: { config: newConfig }
        });
      }
      normalizedCount++;
    }
  }

  console.log(`Audit complete. Issues identified: ${issuesFound.length}`);
  if (isConfirmed) {
    console.log(`Challenges normalized in database: ${normalizedCount}`);
  } else {
    console.log(`[DRY-RUN] ${normalizedCount} challenge(s) would be updated. To apply: CONFIRM_NORMALIZE=true node scripts/maintenance/normalize_db_questions.cjs`);
  }
  if (issuesFound.length > 0) {
    console.log(JSON.stringify(issuesFound, null, 2));
  }
  await prisma.$disconnect();
}

run().catch(e => {
  console.error('Normalization script error:', e);
  process.exit(1);
});
