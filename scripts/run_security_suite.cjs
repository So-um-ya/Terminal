/**
 * scripts/run_security_suite.cjs
 * Comprehensive Orchestrator for All TERMINAL Security Test Suites
 * Strictly adheres to Database Safety Invariants:
 *  - Enforces isolated database "terminal_test" (SELECT current_database())
 *  - Boots isolated test backend on port 3001
 *  - Executes security suites:
 *      1. test_auth_roles.js
 *      2. test_socket_auth.js
 *      3. test_multiplayer_isolation.js
 *      4. test_cross_club.js
 *      5. test_security_audit.js
 *  - Tears down cleanly on completion or error
 */

'use strict';

const path = require('path');
const { spawn, execSync } = require('child_process');
const { PrismaClient } = require('@prisma/client');
const axios = require('axios');

process.env.ALLOW_TEST_WRITES = 'true';
const { assertSafeTestEnvironment } = require('../tests/helpers/testGuard.cjs');
assertSafeTestEnvironment('Security verification runner');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const PORT = 3001;
const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres:Soumya%4027042006@localhost:5432/terminal_test';

const prisma = new PrismaClient({
  datasources: { db: { url: TEST_DB_URL } },
});

let serverProcess = null;

async function checkDatabaseSafety() {
  console.log('================================================================');
  console.log('🛡️ [DATABASE SAFETY GATE] Verifying Target Database Invariant...');
  console.log('================================================================');

  const result = await prisma.$queryRawUnsafe('SELECT current_database() as db;');
  const dbName = result[0]?.db;
  console.log(`  → Current connected database: "${dbName}"`);

  if (dbName !== 'terminal_test') {
    throw new Error(`CRITICAL INVARIANT VIOLATION: Connected to "${dbName}", expected "terminal_test"! Aborting.`);
  }
  console.log('  ✓ Verified: Target database is strictly "terminal_test". Safe to proceed.\n');
}

function startBackend() {
  return new Promise((resolve, reject) => {
    console.log(`[BOOT] Launching isolated backend on port ${PORT}...`);
    serverProcess = spawn(process.execPath, ['dist/index.js'], {
      cwd: path.join(PROJECT_ROOT, 'server'),
      env: {
        ...process.env,
        PORT: String(PORT),
        DATABASE_URL: TEST_DB_URL,
        TEST_DATABASE_URL: TEST_DB_URL,
        ALLOW_TEST_WRITES: 'true',
        NODE_ENV: 'test',
        JWT_SECRET: 'test-jwt-secret-sec-suite-12345',
        CLIENT_URL: 'http://localhost:5173',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdoutData = '';
    let stderrData = '';

    serverProcess.stdout.on('data', (d) => {
      stdoutData += d.toString();
      if (stdoutData.includes(`running on port ${PORT}`) || stdoutData.includes(`Port ${PORT}`)) {
        resolve();
      }
    });

    serverProcess.stderr.on('data', (d) => {
      stderrData += d.toString();
    });

    serverProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`Server exited prematurely with code ${code}\nStderr: ${stderrData}\nStdout: ${stdoutData}`));
      }
    });

    // Fallback polling
    const pollInterval = setInterval(async () => {
      try {
        const res = await axios.get(`http://localhost:${PORT}/api/health`, { timeout: 1000 });
        if (res.status === 200) {
          clearInterval(pollInterval);
          resolve();
        }
      } catch {}
    }, 500);

    setTimeout(() => {
      clearInterval(pollInterval);
      resolve();
    }, 7000);
  });
}

function runScript(relPath) {
  const fullPath = path.join(PROJECT_ROOT, relPath);
  console.log(`\n────────────────────────────────────────────────────────────────`);
  console.log(`▶ RUNNING SUITE: ${relPath}`);
  console.log(`────────────────────────────────────────────────────────────────`);
  try {
    execSync(`node "${fullPath}"`, {
      cwd: PROJECT_ROOT,
      stdio: 'inherit',
      env: {
        ...process.env,
        ALLOW_TEST_WRITES: 'true',
        DATABASE_URL: TEST_DB_URL,
        TEST_DATABASE_URL: TEST_DB_URL,
      },
    });
    console.log(`✓ ${relPath} PASSED`);
    return true;
  } catch (err) {
    console.error(`✗ ${relPath} FAILED with exit code:`, err.status);
    return false;
  }
}

async function main() {
  const summary = [];
  try {
    await checkDatabaseSafety();
    await startBackend();
    console.log(`✓ Server ready and accepting requests on port ${PORT}\n`);

    const suites = [
      'tests/security/test_auth_roles.js',
      'tests/security/test_socket_auth.js',
      'tests/security/test_multiplayer_isolation.js',
      'tests/security/test_cross_club.js',
      'tests/security/test_security_audit.js',
    ];

    for (const suite of suites) {
      const ok = runScript(suite);
      summary.push({ suite, ok });
    }
  } finally {
    if (serverProcess) {
      console.log('\n[TEARDOWN] Stopping test backend server...');
      serverProcess.kill('SIGTERM');
      setTimeout(() => {
        try { serverProcess.kill('SIGKILL'); } catch {}
      }, 1000);
    }
    await prisma.$disconnect();
  }

  console.log('\n================================================================');
  console.log('📊 SECURITY SUITES EXECUTION SUMMARY');
  console.log('================================================================');
  let allPassed = true;
  for (const { suite, ok } of summary) {
    console.log(`  ${ok ? '✓ PASS' : '✗ FAIL'} : ${suite}`);
    if (!ok) allPassed = false;
  }
  console.log('================================================================\n');

  if (!allPassed) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Security runner failure:', err);
  process.exit(1);
});

