import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { PLATFORM_CLUBS } from '../server/src/lib/platformClubs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding TERMINAL database...');

  // 1. Seed Platform Clubs (Idempotent)
  const clubs = PLATFORM_CLUBS;
  for (const clubData of clubs) {
    await prisma.club.upsert({
      where: { slug: clubData.slug },
      update: {
        name: clubData.name,
        focus: clubData.focus,
      },
      create: {
        name: clubData.name,
        slug: clubData.slug,
        focus: clubData.focus,
      },
    });
  }
  console.log(`✅ Seeded ${clubs.length} platform club(s)`);

  // 2. Ensure Root Administrator (No hard-coded fallbacks)
  const bootstrapPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD || process.env.ADMIN_PASSWORD;
  const adminUsername = process.env.ADMIN_USERNAME || 'root';
  const adminEmail = process.env.ADMIN_EMAIL || 'root@terminal.lan';

  const existingRoot = await prisma.user.findFirst({
    where: {
      OR: [
        { username: { equals: adminUsername, mode: 'insensitive' } },
        { email: { equals: adminEmail, mode: 'insensitive' } },
        { role: 'SUPER_ADMIN' },
        { role: 'ADMIN' },
      ],
    },
  });

  if (existingRoot) {
    // Preserve existing credentials
    await prisma.user.update({
      where: { id: existingRoot.id },
      data: {
        role: existingRoot.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'ADMIN',
        approvalStatus: 'APPROVED',
        accountStatus: 'ACTIVE',
        name: existingRoot.name || 'Root Administrator',
      },
    });
    console.log(`✅ Root administrator account verified: ${existingRoot.username}`);
  } else if (bootstrapPassword && bootstrapPassword.trim() !== '') {
    const rootPasswordHash = await bcrypt.hash(bootstrapPassword, 10);
    const newRoot = await prisma.user.create({
      data: {
        username: adminUsername,
        email: adminEmail,
        passwordHash: rootPasswordHash,
        role: 'ADMIN',
        approvalStatus: 'APPROVED',
        accountStatus: 'ACTIVE',
        name: 'Root Administrator',
        profile: {
          create: {
            displayName: 'Root Administrator',
          },
        },
      },
    });
    console.log(`✅ Root administrator created: ${newRoot.username}`);
  } else {
    console.log(
      'ℹ️ No administrator exists and neither ADMIN_BOOTSTRAP_PASSWORD nor ADMIN_PASSWORD is set.\n' +
      '   Skipped administrator creation to avoid weak fallback credentials.\n' +
      '   See docs/ADMIN_BOOTSTRAP.md to provision the initial administrator.'
    );
  }

  // 2b. Seed Permanent Test Accounts (if configured)
  const testAccountPassword = process.env.TEST_ACCOUNTS_INITIAL_PASSWORD || process.env.INITIAL_TEST_PASSWORD;
  if (testAccountPassword && testAccountPassword.trim() !== '') {
    const { provisionTestAccounts } = require('../scripts/provision-test-accounts.cjs');
    await provisionTestAccounts({ prisma, password: testAccountPassword });
  } else {
    console.log(
      'ℹ️ TEST_ACCOUNTS_INITIAL_PASSWORD not set. Permanent test accounts were not seeded.\n' +
      '   To provision test accounts, set TEST_ACCOUNTS_INITIAL_PASSWORD or run:\n' +
      '   npm run provision:test-accounts'
    );
  }

  // 3. Demo Data (Gated strictly behind SEED_DEMO_DATA=true)
  if (process.env.SEED_DEMO_DATA !== 'true') {
    console.log('ℹ️ Demo data seeding skipped (set SEED_DEMO_DATA=true to seed demo game and accounts).');
    return;
  }

  console.log('📦 SEED_DEMO_DATA=true detected. Seeding demo content...');

  const demoPassword = process.env.DEMO_PASSWORD || crypto.randomBytes(16).toString('hex');
  const demoPasswordHash = await bcrypt.hash(demoPassword, 10);

  const designer = await prisma.user.upsert({
    where: { email: 'demo@terminal.dev' },
    update: {},
    create: {
      username: 'demo_designer',
      email: 'demo@terminal.dev',
      passwordHash: demoPasswordHash,
      role: 'GAME_MASTER',
      approvalStatus: 'APPROVED',
      accountStatus: 'ACTIVE',
      name: 'Demo Game Master',
    },
  });

  console.log(`✅ Demo Game Master ensured: ${designer.email}`);
  if (!process.env.DEMO_PASSWORD) {
    console.log(`🔑 Generated ephemeral password for demo_designer: ${demoPassword}`);
  }

  // Create Git Battle — Beginner game
  const codenexClub = await prisma.club.findUnique({ where: { slug: 'codenex' } });

  const game = await prisma.game.upsert({
    where: { id: 'game-git-battle' },
    update: {},
    create: {
      id: 'game-git-battle',
      name: 'Git Battle — Beginner',
      description: 'Test your Git knowledge! Perfect for first-year CS students.',
      template: 'QUIZ',
      status: 'PUBLISHED',
      designerId: designer.id,
      clubId: codenexClub?.id || null,
      maxPlayers: 200,
      teamsEnabled: false,
      leaderboardVisibility: 'LIVE',
      allowLateJoin: true,
      speedBonus: true,
    },
  });

  // Check if challenge already exists
  const existingChallenge = await prisma.challenge.findFirst({ where: { gameId: game.id } });
  if (existingChallenge) {
    console.log('✅ Demo challenges already exist, skipping question insertion.');
    return;
  }

  const questions = [
    {
      order: 0,
      prompt: 'What is Git?',
      type: 'SINGLE_CHOICE' as const,
      options: [
        'A programming language',
        'A distributed version control system',
        'A code editor',
        'A cloud storage service',
      ],
      answer: 'A distributed version control system',
      explanation: 'Git is a distributed version control system created by Linus Torvalds in 2005.',
      points: 10,
      timerSecs: 20,
      difficulty: 'EASY' as const,
    },
    {
      order: 1,
      prompt: 'Which command initializes a new Git repository?',
      type: 'SINGLE_CHOICE' as const,
      options: ['git start', 'git create', 'git init', 'git new'],
      answer: 'git init',
      explanation: '`git init` creates a new empty Git repository or reinitializes an existing one.',
      points: 10,
      timerSecs: 20,
      difficulty: 'EASY' as const,
    },
    {
      order: 2,
      prompt: 'What does `git status` show?',
      type: 'SINGLE_CHOICE' as const,
      options: [
        'The commit history',
        'The working tree status — staged, unstaged, and untracked files',
        'The current branch name only',
        'The remote repository URL',
      ],
      answer: 'The working tree status — staged, unstaged, and untracked files',
      explanation: '`git status` shows the state of your working directory and staging area.',
      points: 10,
      timerSecs: 20,
      difficulty: 'EASY' as const,
    },
    {
      order: 3,
      prompt: 'Which command stages all changes in the current directory?',
      type: 'SINGLE_CHOICE' as const,
      options: ['git save .', 'git stage all', 'git add .', 'git commit .'],
      answer: 'git add .',
      explanation: '`git add .` stages all changes (new files, modifications, deletions) in the current directory.',
      points: 10,
      timerSecs: 20,
      difficulty: 'EASY' as const,
    },
    {
      order: 4,
      prompt: 'What does `git commit -m "message"` do?',
      type: 'SINGLE_CHOICE' as const,
      options: [
        'Sends changes to the remote repository',
        'Creates a new branch',
        'Saves the staged changes as a snapshot in the project history',
        'Merges two branches',
      ],
      answer: 'Saves the staged changes as a snapshot in the project history',
      explanation: '`git commit` records your staged changes permanently in the repository history with a descriptive message.',
      points: 10,
      timerSecs: 20,
      difficulty: 'EASY' as const,
    },
    {
      order: 5,
      prompt: 'Which command copies a remote repository to your local machine?',
      type: 'SINGLE_CHOICE' as const,
      options: ['git copy', 'git clone', 'git pull', 'git fetch'],
      answer: 'git clone',
      explanation: '`git clone` creates a local copy of a remote repository, including all history.',
      points: 10,
      timerSecs: 20,
      difficulty: 'EASY' as const,
    },
    {
      order: 6,
      prompt: 'What is the difference between `git pull` and `git fetch`?',
      type: 'SINGLE_CHOICE' as const,
      options: [
        'There is no difference',
        '`git fetch` downloads changes but does not merge; `git pull` downloads AND merges',
        '`git pull` downloads changes but does not merge; `git fetch` downloads AND merges',
        '`git fetch` only works with private repos',
      ],
      answer: '`git fetch` downloads changes but does not merge; `git pull` downloads AND merges',
      explanation: '`git fetch` is safer — it lets you review changes before integrating them. `git pull` = fetch + merge.',
      points: 15,
      timerSecs: 25,
      difficulty: 'MEDIUM' as const,
    },
    {
      order: 7,
      prompt: 'What does `git push origin main` do?',
      type: 'SINGLE_CHOICE' as const,
      options: [
        'Pulls from the main branch',
        'Creates a new branch called main',
        'Sends your committed changes on the main branch to the remote called origin',
        'Merges origin into main',
      ],
      answer: 'Sends your committed changes on the main branch to the remote called origin',
      explanation: '`git push` uploads local commits to the remote repository.',
      points: 10,
      timerSecs: 20,
      difficulty: 'EASY' as const,
    },
    {
      order: 8,
      prompt: 'In Git, a "repository" is:',
      type: 'SINGLE_CHOICE' as const,
      options: [
        'A folder where you store files only',
        'A container that stores the complete history and all versions of your project',
        'A branch of code',
        'A remote server',
      ],
      answer: 'A container that stores the complete history and all versions of your project',
      explanation: 'A Git repository is a data structure that tracks file changes across time.',
      points: 10,
      timerSecs: 20,
      difficulty: 'EASY' as const,
    },
    {
      order: 9,
      prompt: 'True or False: Multiple developers can work on the same Git repository simultaneously.',
      type: 'TRUE_FALSE' as const,
      options: ['True', 'False'],
      answer: 'True',
      explanation: 'This is one of Git\'s greatest strengths — it enables seamless collaboration with branching, merging, and pull requests.',
      points: 10,
      timerSecs: 15,
      difficulty: 'EASY' as const,
    },
  ];

  for (const q of questions) {
    await prisma.challenge.create({
      data: {
        gameId: game.id,
        position: q.order,
        type: q.type,
        prompt: q.prompt,
        timeLimit: q.timerSecs,
        config: {
          options: q.options,
          answer: q.answer,
          explanation: q.explanation,
        },
        points: q.points,
      },
    });
  }

  console.log(`✅ Git Battle seeded with ${questions.length} questions`);
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
