/**
 * scripts/qa/check_builtin_inventory.cjs
 * Read-only inspection of built-in game instances in terminal_test
 * 
 * Enforces canonical database guard and credential safety.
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

const prisma = new PrismaClient({ datasources: { db: { url: validatedDbUrl } } });

const BUILTIN_TEMPLATES = [
  'THE_WITNESS',
  'ROGUE_SCANNER',
  'SIGNAL_ROUTER',
  'SILENT_MISSION',
  'LOGIC_HEIST',
  'THE_THRESHOLD',
  'BUG_HUNT',
  'DATA_HUNT'
];

async function main() {
  await prisma.$connect();
  await verifyCurrentDatabase(prisma, 'terminal_test');

  console.log('[BUILT-IN INVENTORY] Inspecting published templates in terminal_test...');
  for (const t of BUILTIN_TEMPLATES) {
    const games = await prisma.game.findMany({
      where: { template: t, status: 'PUBLISHED' },
      select: { id: true, name: true, template: true, clubId: true },
      take: 2
    });
    console.log(`  Template: ${t.padEnd(16)} -> Available: ${games.length}`);
  }
}

main()
  .catch((e) => {
    console.error('Inventory Error:', e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
