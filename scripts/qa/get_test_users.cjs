/**
 * scripts/qa/get_test_users.cjs
 * Read-only inspection of test users in terminal_test
 * 
 * Enforces canonical database guard and credential safety.
 * Never outputs signed JWTs, passwords, or connection strings.
 */

'use strict';

const path = require('path');
const dotenv = require('dotenv');
const { PrismaClient } = require('@prisma/client');
const {
  getValidatedTestDatabaseUrl,
  verifyCurrentDatabase,
  isLoopbackHost
} = require('../../tests/helpers/testGuard.cjs');

const ROOT_DIR = path.resolve(__dirname, '../../');
const rootEnv = dotenv.config({ path: path.join(ROOT_DIR, '.env') }).parsed || {};
const serverEnv = dotenv.config({ path: path.join(ROOT_DIR, 'server/.env') }).parsed || {};

let candidateUrl = process.env.TEST_DATABASE_URL || serverEnv.TEST_DATABASE_URL || rootEnv.TEST_DATABASE_URL;

if (!candidateUrl) {
  const baseDbUrl = process.env.DATABASE_URL || serverEnv.DATABASE_URL || rootEnv.DATABASE_URL;
  if (!baseDbUrl) {
    throw new Error('[CRITICAL TEST GUARD] No DATABASE_URL or TEST_DATABASE_URL found in environment.');
  }

  const parsed = new URL(baseDbUrl);
  if (!isLoopbackHost(parsed.hostname)) {
    throw new Error(`[CRITICAL TEST GUARD] Database host "${parsed.hostname}" is not a local loopback address.`);
  }

  parsed.pathname = '/terminal_test';
  candidateUrl = parsed.toString();
}

process.env.TEST_DATABASE_URL = candidateUrl;
process.env.DATABASE_URL = candidateUrl;
const validatedDbUrl = getValidatedTestDatabaseUrl('terminal_test', { requireLoopback: true });

function redactUrl(raw) {
  try {
    const u = new URL(raw);
    const authPart = u.username ? `${u.username}:****@` : '';
    return `${u.protocol}//${authPart}${u.host}${u.pathname}`;
  } catch {
    return '[REDACTED_URL]';
  }
}

const prisma = new PrismaClient({ datasources: { db: { url: validatedDbUrl } } });

async function main() {
  await prisma.$connect();
  const dbName = await verifyCurrentDatabase(prisma, 'terminal_test');
  console.log(`[TEST USERS INSPECTION] Connected to verified database: "${dbName}" (${redactUrl(validatedDbUrl)})`);

  const users = await prisma.user.findMany({
    where: {
      role: { in: ['SUPER_ADMIN', 'ADMIN', 'GAME_MASTER', 'PLAYER'] }
    },
    select: {
      id: true,
      email: true,
      username: true,
      role: true,
      approvalStatus: true
    },
    take: 25
  });

  console.log(`Total test accounts found: ${users.length}`);

  // Print sanitized account metadata ONLY — NEVER output JWT signatures or secrets
  const accountSummary = users.map(u => ({
    id: u.id,
    email: u.email,
    role: u.role,
    approvalStatus: u.approvalStatus
  }));

  console.log('Available test roles:');
  console.table(accountSummary);

  const activeClubs = await prisma.club.findMany({
    where: { status: 'ACTIVE' },
    select: { id: true, name: true, slug: true }
  });
  console.log(`Active clubs in ${dbName}:`, activeClubs);
}

main()
  .catch((e) => {
    console.error('Inspection Error:', e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
