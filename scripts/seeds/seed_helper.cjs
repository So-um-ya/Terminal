/**
 * scripts/seeds/seed_helper.cjs
 *
 * Dedicated Database Isolation Guard & Shared Seeding Utilities.
 * Strictly forbids execution against any database other than `terminal_test`.
 */

'use strict';

const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const { PrismaClient } = require('@prisma/client');

// Load environment
const PROJECT_ROOT = path.resolve(__dirname, '../..');
const serverEnvPath = path.join(PROJECT_ROOT, 'server', '.env');
const rootEnvPath = path.join(PROJECT_ROOT, '.env');

if (fs.existsSync(rootEnvPath)) dotenv.config({ path: rootEnvPath });
if (fs.existsSync(serverEnvPath)) dotenv.config({ path: serverEnvPath });

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres:Soumya%4027042006@localhost:5432/terminal_test';

let prismaInstance = null;

function getTestPrisma() {
  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      datasources: {
        db: {
          url: TEST_DB_URL,
        },
      },
    });
  }
  return prismaInstance;
}

async function verifyDatabaseSafeguard(prisma) {
  const allowWrites = process.env.ALLOW_SEED_WRITES === 'true' || process.env.ALLOW_TEST_WRITES === 'true';
  if (!allowWrites) {
    throw new Error(
      '\n🚨 [TERMINAL DATABASE SAFEGUARD BLOCKED]\n' +
      '   Explicit write authorization required. Set ALLOW_SEED_WRITES=true or ALLOW_TEST_WRITES=true.\n'
    );
  }

  const result = await prisma.$queryRawUnsafe('SELECT current_database();');
  const dbName = result && result[0] ? (result[0].current_database || Object.values(result[0])[0]) : null;

  if (dbName !== 'terminal_test') {
    throw new Error(
      `\n🚨 [CRITICAL DATABASE SAFETY VIOLATION]\n` +
      `   Attempted write operation against database: "${dbName}".\n` +
      `   Seed scripts and tests are STRICTLY RESTRICTED to "terminal_test".\n` +
      `   Aborting immediately to protect primary database integrity.\n`
    );
  }

  console.log(`✓ Database safeguard verified: target is strictly '${dbName}'`);
  return dbName;
}

async function getOrCreateDesigner(prisma) {
  let gm = await prisma.user.findFirst({
    where: {
      OR: [
        { username: 'terminal.gamemaster' },
        { email: 'terminal.gamemaster@terminal.dev' },
        { role: 'GAME_MASTER' },
        { role: 'ADMIN' },
      ],
    },
  });

  if (!gm) {
    gm = await prisma.user.create({
      data: {
        username: 'terminal.gamemaster',
        email: 'terminal.gamemaster@terminal.dev',
        role: 'GAME_MASTER',
        passwordHash: '$2a$10$wT0qQGqZfC0vWvJ0.E3Gq.aG0yU4nKk5Vp9v6.YqA1a1b1c1d1e1', // Mock hash
        approvalStatus: 'APPROVED',
        accountStatus: 'ACTIVE',
        isVerified: true,
      },
    });
    console.log(`✓ Created fallback Game Master: ${gm.username} (${gm.id})`);
  }

  return gm;
}

module.exports = {
  getTestPrisma,
  verifyDatabaseSafeguard,
  getOrCreateDesigner,
  TEST_DB_URL,
};

