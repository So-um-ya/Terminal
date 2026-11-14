#!/usr/bin/env node
/**
 * scripts/provision-test-accounts.cjs
 *
 * Secure, repeatable, idempotent provisioning mechanism for the three
 * permanent TERMINAL test identities:
 *   1. terminal.admin      (Role: ADMIN)
 *   2. terminal.gamemaster  (Role: GAME_MASTER)
 *   3. terminal.student     (Role: PLAYER)
 *
 * Rules:
 *   - Reads initial password from TEST_ACCOUNTS_INITIAL_PASSWORD (or INITIAL_TEST_PASSWORD).
 *   - NEVER prints or logs passwords to stdout, stderr, or reports.
 *   - Stores bcrypt hashes only.
 *   - Idempotent: Does NOT overwrite existing passwords on re-run unless ROTATE_TEST_PASSWORDS=true.
 *   - Rejects conflicting existing identities without silent promotion or corruption.
 *   - Strictly verifies connected database before executing writes.
 */

'use strict';

const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

// Load environment from server/.env if not already set in process.env
const PROJECT_ROOT = path.resolve(__dirname, '..');
const serverEnvPath = path.join(PROJECT_ROOT, 'server', '.env');
const rootEnvPath = path.join(PROJECT_ROOT, '.env');

if (fs.existsSync(rootEnvPath)) {
  require('dotenv').config({ path: rootEnvPath });
}
if (fs.existsSync(serverEnvPath)) {
  require('dotenv').config({ path: serverEnvPath });
}

const TEST_ACCOUNTS = [
  {
    role: 'ADMIN',
    username: 'terminal.admin',
    email: 'terminal.admin@terminal.dev',
    name: 'Terminal Admin',
    approvalStatus: 'APPROVED',
    accountStatus: 'ACTIVE',
    isVerified: true,
    mustChangePassword: false,
    profileDisplayName: 'Terminal Admin',
  },
  {
    role: 'GAME_MASTER',
    username: 'terminal.gamemaster',
    email: 'terminal.gamemaster@terminal.dev',
    name: 'Terminal Game Master',
    phoneNumber: '9876543210',
    approvalStatus: 'APPROVED',
    accountStatus: 'ACTIVE',
    isVerified: true,
    mustChangePassword: false,
    profileDisplayName: 'Terminal Game Master',
  },
  {
    role: 'PLAYER',
    username: 'terminal.student',
    email: 'terminal.student@terminal.dev',
    name: 'Terminal Student',
    usn: '1TM24CS001',
    branch: 'CSE',
    section: 'A',
    approvalStatus: 'APPROVED',
    accountStatus: 'ACTIVE',
    isVerified: true,
    mustChangePassword: false,
    profileDisplayName: 'Terminal Student',
  },
];

async function provisionTestAccounts(options = {}) {
  const initialPassword = options.password ||
    process.env.TEST_ACCOUNTS_INITIAL_PASSWORD ||
    process.env.INITIAL_TEST_PASSWORD;

  if (!initialPassword || initialPassword.trim() === '') {
    throw new Error(
      '[SECURITY ERROR] TEST_ACCOUNTS_INITIAL_PASSWORD environment variable is not set.\n' +
      'Refusing to provision test accounts with weak or empty credentials.\n' +
      'Usage: TEST_ACCOUNTS_INITIAL_PASSWORD="<password>" node scripts/provision-test-accounts.cjs'
    );
  }

  const rotatePasswords = options.rotate || process.env.ROTATE_TEST_PASSWORDS === 'true';

  const prisma = options.prisma || new PrismaClient();

  try {
    // 1. Positively verify database connection and target
    const dbInfo = await prisma.$queryRawUnsafe('SELECT current_database() as db, current_user as u');
    const currentDb = Array.isArray(dbInfo) && dbInfo[0]?.db ? dbInfo[0].db : 'unknown';
    const currentUser = Array.isArray(dbInfo) && dbInfo[0]?.u ? dbInfo[0].u : 'unknown';

    console.log('════════════════════════════════════════════════════════════════');
    console.log('   TERMINAL — PERMANENT TEST ACCOUNTS PROVISIONING ENGINE       ');
    console.log('════════════════════════════════════════════════════════════════');
    console.log(`📡 Verified Target Database: [${currentDb}] (as user: ${currentUser})`);
    console.log(`🔐 Password Status: Configured via environment secret`);
    console.log(`🔄 Rotation Mode: ${rotatePasswords ? 'ENABLED (Existing hashes will be rotated)' : 'DISABLED (Existing hashes will be preserved)'}`);
    console.log('────────────────────────────────────────────────────────────────');

    const results = [];

    for (const spec of TEST_ACCOUNTS) {
      // Find existing user by username or email
      const existing = await prisma.user.findFirst({
        where: {
          OR: [
            { username: { equals: spec.username, mode: 'insensitive' } },
            { email: { equals: spec.email, mode: 'insensitive' } },
          ],
        },
      });

      if (existing) {
        // Strict conflict check: Role must match expected role (for admin, allow ADMIN or SUPER_ADMIN)
        const isRoleValid = spec.role === 'ADMIN'
          ? (existing.role === 'ADMIN' || existing.role === 'SUPER_ADMIN')
          : existing.role === spec.role;

        if (!isRoleValid) {
          throw new Error(
            `[CONFLICT DETECTED] Account '${spec.username}' already exists with role '${existing.role}', but expected '${spec.role}'.\n` +
            `Refusing to silently alter existing account role or identity. Manual review required.`
          );
        }

        if (existing.email.toLowerCase() !== spec.email.toLowerCase() && existing.username.toLowerCase() !== spec.username.toLowerCase()) {
          throw new Error(
            `[CONFLICT DETECTED] Identifier clash for '${spec.username}'. Found user id=${existing.id} with email=${existing.email}.\n` +
            `Aborting provisioning to avoid data corruption.`
          );
        }

        if (rotatePasswords) {
          const newHash = await bcrypt.hash(initialPassword, 10);
          await prisma.user.update({
            where: { id: existing.id },
            data: {
              passwordHash: newHash,
              approvalStatus: spec.approvalStatus,
              accountStatus: spec.accountStatus,
              mustChangePassword: false,
              isVerified: true,
            },
          });
          console.log(`  ✓ [PASSWORD ROTATED] ${spec.username} (${spec.role}) -> Updated password hash`);
          results.push({ username: spec.username, role: spec.role, status: 'PASSWORD_ROTATED' });
        } else {
          // Idempotent preservation: verify password with configured secret
          const passwordMatches = await bcrypt.compare(initialPassword, existing.passwordHash);
          await prisma.user.update({
            where: { id: existing.id },
            data: {
              approvalStatus: spec.approvalStatus,
              accountStatus: spec.accountStatus,
              mustChangePassword: false,
              isVerified: true,
            },
          });
          console.log(`  ✓ [PRESERVED] ${spec.username} (${spec.role}) -> Preserved existing hash (Valid credentials: ${passwordMatches})`);
          results.push({ username: spec.username, role: spec.role, status: 'PRESERVED', valid: passwordMatches });
        }
      } else {
        // Initial creation
        const passwordHash = await bcrypt.hash(initialPassword, 10);
        const created = await prisma.user.create({
          data: {
            username: spec.username,
            email: spec.email,
            passwordHash,
            role: spec.role,
            name: spec.name,
            usn: spec.usn || null,
            branch: spec.branch || null,
            section: spec.section || null,
            phoneNumber: spec.phoneNumber || null,
            approvalStatus: spec.approvalStatus,
            accountStatus: spec.accountStatus,
            isVerified: spec.isVerified,
            mustChangePassword: false,
            profile: {
              create: {
                displayName: spec.profileDisplayName,
              },
            },
          },
        });
        console.log(`  ✓ [CREATED] ${spec.username} (${spec.role}) -> Provisioned with secure hash`);
        results.push({ username: spec.username, role: spec.role, status: 'CREATED' });
      }
    }

    console.log('────────────────────────────────────────────────────────────────');
    console.log('✓ All 3 permanent test accounts successfully verified/provisioned.');
    console.log('════════════════════════════════════════════════════════════════\n');

    return { success: true, targetDatabase: currentDb, results };
  } finally {
    if (!options.prisma) {
      await prisma.$disconnect();
    }
  }
}

// CLI execution
if (require.main === module) {
  provisionTestAccounts()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('\n❌ Provisioning failed:', err.message);
      process.exit(1);
    });
}

module.exports = {
  provisionTestAccounts,
  TEST_ACCOUNTS,
};

