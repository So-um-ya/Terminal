#!/usr/bin/env node
/**
 * test_permanent_test_accounts.cjs
 *
 * Comprehensive, deterministic integration test suite for:
 * 1. Permanent Test Account Provisioning (terminal.admin, terminal.gamemaster, terminal.student)
 * 2. Role-Based Access Control and Privilege Elevation Immunity
 * 3. Routine Cleanup Protection (safeDataCleanup exclusions)
 * 4. Admin API Protection (DELETE /api/admin/users/:id rejection)
 * 5. Database Connection Safety & Target Isolation
 *
 * Runs exclusively against isolated database: terminal_test.
 * Zero mutations to primary development database.
 */

'use strict';

const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const axios = require('axios');
const { spawn } = require('child_process');
const { PrismaClient } = require('@prisma/client');
const { assertSafeTestEnvironment } = require('../helpers/testGuard.cjs');

assertSafeTestEnvironment('Permanent Test Accounts & Admin Audit Test Suite');

// Verify database target strictly
const dbUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || '';
if (!dbUrl.includes('terminal_test')) {
  throw new Error(`CRITICAL ABORT: DATABASE_URL must point to terminal_test! Found: ${dbUrl}`);
}

const PROJECT_ROOT = path.resolve(__dirname, '../../');
const API_PORT = 3019;
const API = `http://localhost:${API_PORT}/api`;

const TEST_PASSWORD_SECRET = 'Soumya@27042006';

const prisma = new PrismaClient({
  datasources: { db: { url: dbUrl } }
});

const { provisionTestAccounts, TEST_ACCOUNTS } = require('../../scripts/provision-test-accounts.cjs');

let passed = 0;
let failed = 0;
const failures = [];

function check(cond, msg, extra) {
  if (cond) {
    passed++;
    console.log(`  ✓ ${msg}`);
  } else {
    failed++;
    console.error(`  ✗ ${msg} ${extra ? JSON.stringify(extra) : ''}`);
    failures.push({ msg, extra });
  }
}

let serverProcess = null;

function startBackend() {
  return new Promise((resolve, reject) => {
    serverProcess = spawn(process.execPath, ['dist/index.js'], {
      cwd: path.join(PROJECT_ROOT, 'server'),
      env: {
        ...process.env,
        PORT: String(API_PORT),
        DATABASE_URL: dbUrl,
        TEST_DATABASE_URL: dbUrl,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    serverProcess.stdout.on('data', (d) => {
      const line = d.toString();
      if (line.includes('running on port') || line.includes('Socket.IO')) {
        resolve();
      }
    });

    serverProcess.on('error', reject);
    serverProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`Server exited prematurely with code ${code}`));
      }
    });

    setTimeout(resolve, 4000);
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  console.log('════════════════════════════════════════════════════════════════════════════════');
  console.log('  TERMINAL — PERMANENT TEST ACCOUNTS & ADMIN PROTECTION VERIFICATION SUITE');
  console.log('════════════════════════════════════════════════════════════════════════════════\n');

  try {
    // 0. Positive Target Verification
    const dbInfo = await prisma.$queryRawUnsafe('SELECT current_database() as db');
    const targetDb = dbInfo[0]?.db;
    check(targetDb === 'terminal_test', `Verified connected target database is strictly 'terminal_test' (${targetDb})`);

    // Clean up any stale test accounts from previous runs in terminal_test to start from known state
    await prisma.user.deleteMany({
      where: {
        username: { in: ['terminal.admin', 'terminal.gamemaster', 'terminal.student', 'temp_disposable_user'] }
      }
    });

    // ─── PART 1: SECURE CREDENTIAL CONFIGURATION & PROVISIONING ───
    console.log('\n--- Part 1: Provisioning Engine & Idempotency Contracts ---');

    // Test 1: Refuses provisioning if password environment secret is missing
    let missingPasswordThrew = false;
    try {
      await provisionTestAccounts({ prisma, password: '' });
    } catch (err) {
      if (err.message.includes('TEST_ACCOUNTS_INITIAL_PASSWORD environment variable is not set')) {
        missingPasswordThrew = true;
      }
    }
    check(missingPasswordThrew, 'Provisioning strictly refuses to run without password configuration');

    // Test 2: Provision all three accounts with valid secret
    const prov1 = await provisionTestAccounts({ prisma, password: TEST_PASSWORD_SECRET });
    check(prov1.success && prov1.results.length === 3, 'Provisioning executed successfully for all 3 identities');

    // Test 3: Inspect database records for each account
    const adminUser = await prisma.user.findUnique({ where: { username: 'terminal.admin' } });
    const gmUser = await prisma.user.findUnique({ where: { username: 'terminal.gamemaster' } });
    const studentUser = await prisma.user.findUnique({ where: { username: 'terminal.student' } });

    check(adminUser && adminUser.role === 'ADMIN', 'terminal.admin provisioned with role ADMIN');
    check(gmUser && gmUser.role === 'GAME_MASTER', 'terminal.gamemaster provisioned with role GAME_MASTER');
    check(studentUser && studentUser.role === 'PLAYER', 'terminal.student provisioned with role PLAYER');

    // Test 4: Password hashes stored, NEVER plaintext
    check(adminUser.passwordHash.startsWith('$2'), 'terminal.admin password stored as bcrypt hash, never plaintext');
    check(!adminUser.passwordHash.includes(TEST_PASSWORD_SECRET), 'Plaintext password absent from admin database record');
    check(await bcrypt.compare(TEST_PASSWORD_SECRET, adminUser.passwordHash), 'bcrypt verification succeeds for configured admin password');
    check(await bcrypt.compare(TEST_PASSWORD_SECRET, gmUser.passwordHash), 'bcrypt verification succeeds for configured gamemaster password');
    check(await bcrypt.compare(TEST_PASSWORD_SECRET, studentUser.passwordHash), 'bcrypt verification succeeds for configured student password');

    // Test 5: Idempotency — re-running provisioning does not duplicate or reset password hashes
    const originalAdminHash = adminUser.passwordHash;
    const prov2 = await provisionTestAccounts({ prisma, password: TEST_PASSWORD_SECRET, rotate: false });
    const recheckedAdmin = await prisma.user.findUnique({ where: { username: 'terminal.admin' } });
    check(recheckedAdmin.passwordHash === originalAdminHash, 'Idempotent re-run preserved existing password hash without overwriting');
    const totalMatchingUsers = await prisma.user.count({
      where: { username: { in: ['terminal.admin', 'terminal.gamemaster', 'terminal.student'] } }
    });
    check(totalMatchingUsers === 3, 'Re-running provisioning produced zero duplicate user accounts');

    // Test 6: Conflict detection — refuses to overwrite if account has conflicting role
    await prisma.user.update({
      where: { username: 'terminal.student' },
      data: { role: 'SUPER_ADMIN' } // Simulate malicious or corrupted role conflict
    });
    let conflictDetected = false;
    try {
      await provisionTestAccounts({ prisma, password: TEST_PASSWORD_SECRET });
    } catch (err) {
      if (err.message.includes('[CONFLICT DETECTED]')) {
        conflictDetected = true;
      }
    }
    check(conflictDetected, 'Conflict detection halts provisioning when existing identity has unexpected role');
    // Restore proper role for remaining tests
    await prisma.user.update({
      where: { username: 'terminal.student' },
      data: { role: 'PLAYER' }
    });

    // ─── PART 2: AUTHENTICATION, LOGIN & ROLE-BASED ACCESS CONTROL ───
    console.log('\n--- Part 2: Authentication & Role Authorization ---');

    console.log('[SETUP] Starting test backend server on port ' + API_PORT + '...');
    await startBackend();

    let backendReady = false;
    for (let i = 0; i < 25; i++) {
      try {
        const res = await axios.get(`${API}/health`);
        if (res.status === 200) {
          backendReady = true;
          break;
        }
      } catch {
        await sleep(500);
      }
    }
    if (!backendReady) throw new Error('Test backend failed to respond on /api/health');
    check(true, 'Test backend server healthy on port ' + API_PORT);

    // Test 7: Login as terminal.admin with Login ID
    const adminLoginRes = await axios.post(`${API}/auth/login`, {
      login: 'terminal.admin',
      password: TEST_PASSWORD_SECRET
    });
    check(adminLoginRes.status === 200 && adminLoginRes.data.token, 'Login succeeded for terminal.admin using Login ID');
    check(adminLoginRes.data.user.role === 'ADMIN', 'terminal.admin session authoritative role is ADMIN');
    const adminToken = adminLoginRes.data.token;

    // Test 8: Admin token can access protected admin routes
    const adminStatsRes = await axios.get(`${API}/admin/stats`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    check(adminStatsRes.status === 200 && adminStatsRes.data.totalStudents !== undefined, 'terminal.admin successfully authorized on GET /api/admin/stats');

    // Test 9: Login as terminal.gamemaster
    const gmLoginRes = await axios.post(`${API}/auth/login`, {
      login: 'terminal.gamemaster',
      password: TEST_PASSWORD_SECRET
    });
    check(gmLoginRes.status === 200 && gmLoginRes.data.token, 'Login succeeded for terminal.gamemaster using Login ID');
    check(gmLoginRes.data.user.role === 'GAME_MASTER', 'terminal.gamemaster session authoritative role is GAME_MASTER');
    const gmToken = gmLoginRes.data.token;

    // Test 10: Game Master is strictly forbidden from admin routes
    let gmAdminBlocked = false;
    try {
      await axios.get(`${API}/admin/stats`, {
        headers: { Authorization: `Bearer ${gmToken}` }
      });
    } catch (err) {
      if (err.response?.status === 403) gmAdminBlocked = true;
    }
    check(gmAdminBlocked, 'terminal.gamemaster is strictly blocked from GET /api/admin/stats (HTTP 403)');

    // Test 11: Login as terminal.student
    const studentLoginRes = await axios.post(`${API}/auth/login`, {
      login: 'terminal.student',
      password: TEST_PASSWORD_SECRET
    });
    check(studentLoginRes.status === 200 && studentLoginRes.data.token, 'Login succeeded for terminal.student using Login ID');
    check(studentLoginRes.data.user.role === 'PLAYER', 'terminal.student session authoritative role is PLAYER');
    const studentToken = studentLoginRes.data.token;

    // Test 12: Student is strictly forbidden from admin routes
    let studentAdminBlocked = false;
    try {
      await axios.get(`${API}/admin/stats`, {
        headers: { Authorization: `Bearer ${studentToken}` }
      });
    } catch (err) {
      if (err.response?.status === 403) studentAdminBlocked = true;
    }
    check(studentAdminBlocked, 'terminal.student is strictly blocked from GET /api/admin/stats (HTTP 403)');

    // Test 13: Student cannot elevate role during registration
    const rogueReg = await axios.post(`${API}/auth/register`, {
      username: `hacker_${Date.now()}`,
      email: `hacker_${Date.now()}@test.com`,
      password: 'password123',
      role: 'ADMIN' // Malicious attempt to self-assign ADMIN
    });
    check(rogueReg.data.user.role === 'PLAYER', 'Registration self-assignment of elevated role clamped to PLAYER');

    // ─── PART 3: CLEANUP PROTECTION & ADMIN DELETION IMMUNITY ───
    console.log('\n--- Part 3: Permanent Account Retention & Deletion Immunity ---');

    // Test 14: Inspect safeDataCleanup logic
    const cleanupInspection = (() => {
      const cleanupSource = fs.readFileSync(path.join(PROJECT_ROOT, 'scripts', 'safeDataCleanup.cjs'), 'utf8');
      return {
        hasAdmin: cleanupSource.includes("'terminal.admin'"),
        hasGM: cleanupSource.includes("'terminal.gamemaster'"),
        hasStudent: cleanupSource.includes("'terminal.student'"),
        hasTerminalPrefixCheck: cleanupSource.includes("username.startsWith('terminal.')")
      };
    })();
    check(cleanupInspection.hasAdmin && cleanupInspection.hasGM && cleanupInspection.hasStudent, 'scripts/safeDataCleanup.cjs explicitly retains all three test identities');
    check(cleanupInspection.hasTerminalPrefixCheck, 'scripts/safeDataCleanup.cjs excludes terminal.* prefix from automated test debris deletion');

    // Test 15: Admin attempt to delete terminal.admin is rejected with 403
    let deleteAdminBlocked = false;
    try {
      await axios.delete(`${API}/admin/users/${adminUser.id}`, {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
    } catch (err) {
      if (err.response?.status === 403 && err.response?.data?.code === 'PROTECTED_ACCOUNT_DELETION_DENIED') {
        deleteAdminBlocked = true;
      }
    }
    check(deleteAdminBlocked, 'DELETE /api/admin/users/:id strictly rejects deleting terminal.admin (HTTP 403)');

    // Test 16: Admin attempt to delete terminal.gamemaster is rejected with 403
    let deleteGMBlocked = false;
    try {
      await axios.delete(`${API}/admin/users/${gmUser.id}`, {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
    } catch (err) {
      if (err.response?.status === 403 && err.response?.data?.code === 'PROTECTED_ACCOUNT_DELETION_DENIED') {
        deleteGMBlocked = true;
      }
    }
    check(deleteGMBlocked, 'DELETE /api/admin/users/:id strictly rejects deleting terminal.gamemaster (HTTP 403)');

    // Test 17: Admin attempt to delete terminal.student is rejected with 403
    let deleteStudentBlocked = false;
    try {
      await axios.delete(`${API}/admin/users/${studentUser.id}`, {
        headers: { Authorization: `Bearer ${adminToken}` }
      });
    } catch (err) {
      if (err.response?.status === 403 && err.response?.data?.code === 'PROTECTED_ACCOUNT_DELETION_DENIED') {
        deleteStudentBlocked = true;
      }
    }
    check(deleteStudentBlocked, 'DELETE /api/admin/users/:id strictly rejects deleting terminal.student (HTTP 403)');

    // Test 18: Audit log was created for prevented deletion attempts
    const auditLogs = await prisma.auditLog.findMany({
      where: { action: 'USER_DELETE_PREVENTED' },
      orderBy: { createdAt: 'desc' }
    });
    check(auditLogs.length >= 3, 'Audit logs recorded for prevented deletion attempts on protected identities');

    // Test 19: Ordinary disposable accounts CAN be safely deleted
    const tempUser = await prisma.user.create({
      data: {
        username: 'temp_disposable_user',
        email: 'temp_disposable@test.dev',
        passwordHash: await bcrypt.hash('password123', 10),
        role: 'PLAYER'
      }
    });
    const deleteTempRes = await axios.delete(`${API}/admin/users/${tempUser.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    check(deleteTempRes.status === 200 && deleteTempRes.data.success, 'Ordinary disposable users can still be deleted by authorized admin');
    const checkDeleted = await prisma.user.findUnique({ where: { id: tempUser.id } });
    check(checkDeleted === null, 'Disposable user verified deleted from database');

    // Test 20: Bulk action protection — blocking protected accounts in bulk is prevented
    let bulkBlockedDenied = false;
    try {
      await axios.post(`${API}/admin/users/bulk-action`, {
        userIds: [adminUser.id, gmUser.id, studentUser.id],
        action: 'block'
      }, { headers: { Authorization: `Bearer ${adminToken}` } });
    } catch (err) {
      if (err.response?.status === 403 && err.response?.data?.code === 'PROTECTED_ACCOUNT_BULK_DENIED') {
        bulkBlockedDenied = true;
      }
    }
    check(bulkBlockedDenied, 'Bulk destructive action against protected test accounts is strictly rejected (HTTP 403)');

    console.log('\n════════════════════════════════════════════════════════════════════════════════');
    console.log(`  PERMANENT TEST ACCOUNTS & ADMIN AUDIT: ${passed} PASSED, ${failed} FAILED`);
    console.log('════════════════════════════════════════════════════════════════════════════════\n');

    if (failed > 0) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('\n❌ TEST RUNNER FATAL ERROR:', err.message);
    if (err.stack) console.error(err.stack);
    process.exitCode = 1;
  } finally {
    if (serverProcess) {
      try { serverProcess.kill('SIGTERM'); } catch {}
    }
    try { await prisma.$disconnect(); } catch {}
  }
}

main();
