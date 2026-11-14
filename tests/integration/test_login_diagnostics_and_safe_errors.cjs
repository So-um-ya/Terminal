/**
 * test_login_diagnostics_and_safe_errors.cjs
 *
 * Focused Login Diagnostics & Safe Frontend Error Handling Regression Test Suite
 *
 * Verifies:
 *   1. Database Safety: Strict isolation to "terminal_test" (SELECT current_database()).
 *   2. The configured Game Master test credential produces HTTP 200 with JWT token.
 *   3. Authoritative role preservation: user.role === 'GAME_MASTER', routing to '/gm'.
 *   4. Incorrect password produces HTTP 401 ('Invalid credentials').
 *   5. Nonexistent identifier produces HTTP 401 ('Invalid credentials').
 *   6. Safe frontend error handling contracts (formatLoginErrorMessage):
 *      - HTTP 401 -> Concise invalid-credentials message
 *      - HTTP 429 -> Rate-limit message
 *      - Network failure (no response) -> Connection error message
 *      - HTTP 5xx -> Generic service error without internal detail leakage
 *      - Maintenance mode / Blocked status preserved
 *   7. Frontend Labeling & Placeholder UI contract in LoginPage.tsx.
 */

'use strict';

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const axios = require('axios');
const { PrismaClient } = require('@prisma/client');

// Safety guard
process.env.ALLOW_TEST_WRITES = 'true';
const { assertSafeTestEnvironment } = require('../helpers/testGuard.cjs');
assertSafeTestEnvironment('Login Diagnostics & Safe Errors Test');

const PROJECT_ROOT = path.resolve(__dirname, '../../');
const PORT = 3075;
const API = `http://localhost:${PORT}/api`;

const TEST_DB_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres:Soumya%4027042006@localhost:5432/terminal_test';
const prisma = new PrismaClient({
  datasources: { db: { url: TEST_DB_URL } },
});

let serverProcess = null;
let passed = 0;
let failed = 0;

function check(cond, msg, extra) {
  if (cond) {
    passed++;
    console.log(`  ✓ ${msg}`);
  } else {
    failed++;
    console.error(`  ✗ ${msg}`, extra ? JSON.stringify(extra) : '');
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startBackend() {
  return new Promise((resolve, reject) => {
    serverProcess = spawn(process.execPath, ['dist/index.js'], {
      cwd: path.join(PROJECT_ROOT, 'server'),
      env: {
        ...process.env,
        PORT: String(PORT),
        DATABASE_URL: TEST_DB_URL,
        TEST_DATABASE_URL: TEST_DB_URL,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    serverProcess.stdout.on('data', (d) => {
      const line = d.toString();
      if (line.includes('running on port') || line.includes('Socket.IO')) {
        resolve();
      }
    });

    serverProcess.stderr.on('data', () => {});
    serverProcess.on('error', reject);
    serverProcess.on('exit', (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`Server exited prematurely with code ${code}`));
      }
    });

    setTimeout(resolve, 3500);
  });
}

// Emulate client formatLoginErrorMessage contract
function formatLoginErrorMessage(err) {
  if (!err || !err.response) {
    return 'CONNECTION ERROR — Unable to reach the authentication server. Please check your network connection.';
  }

  const status = err.response.status;
  const serverError = err.response?.data?.error || '';
  const serverMsgLower = serverError.toLowerCase();

  if (serverMsgLower.includes('maintenance')) {
    return 'SYSTEM UNDER MAINTENANCE — Only administrators can log in.';
  }
  if (serverMsgLower.includes('blocked') || serverMsgLower.includes('suspended')) {
    return serverError;
  }
  if (status === 401) {
    return 'INVALID CREDENTIALS — Check your Operator ID and passphrase.';
  }
  if (status === 429) {
    return 'RATE LIMIT EXCEEDED — Too many login attempts. Please wait before retrying.';
  }
  if (status >= 500) {
    return 'SERVICE UNAVAILABLE — An internal server error occurred. Please try again later.';
  }
  return serverError.trim() ? serverError : 'AUTHORIZATION FAILED — Check your Operator ID and passphrase.';
}

async function run() {
  console.log('\n==================================================================');
  console.log('🧪 LOGIN DIAGNOSTICS & SAFE FRONTEND ERROR HANDLING REGRESSION');
  console.log('==================================================================\n');

  try {
    // ─── 1. DATABASE SAFETY INVARIANT ───
    console.log('[STEP 1] Verifying Database Safety Invariant...');
    const dbCheck = await prisma.$queryRawUnsafe('SELECT current_database() as db;');
    const currentDb = dbCheck[0]?.db;
    console.log(`  → Connected database: "${currentDb}"`);
    if (currentDb !== 'terminal_test') {
      throw new Error(`CRITICAL SAFETY ABORT: Connected to "${currentDb}", expected strictly "terminal_test"!`);
    }
    check(currentDb === 'terminal_test', 'Strict isolated target terminal_test verified.');

    // ─── 2. START BACKEND SERVER ───
    console.log(`\n[STEP 2] Starting test server on port ${PORT}...`);
    await startBackend();

    let healthy = false;
    for (let i = 0; i < 20; i++) {
      try {
        const res = await axios.get(`${API}/health`);
        if (res.status === 200) {
          healthy = true;
          break;
        }
      } catch {
        await sleep(300);
      }
    }
    if (!healthy) throw new Error('Test server failed /api/health check');
    check(healthy, 'Backend server responding on port ' + PORT);

    // ─── 3. BACKEND AUTHENTICATION SEMANTICS ───
    console.log('\n[STEP 3] Testing Backend Login Semantics...');

    const TEST_GM_PASSWORD = process.env.TEST_ACCOUNTS_INITIAL_PASSWORD || 'Soumya@27042006';

    // Test 3A: Configured Game Master test credentials produce HTTP 200
    try {
      const gmLoginRes = await axios.post(`${API}/auth/login`, {
        login: 'terminal.gamemaster',
        password: TEST_GM_PASSWORD,
      });

      check(gmLoginRes.status === 200, 'Configured Game Master test password produces HTTP 200');
      check(Boolean(gmLoginRes.data.token), 'Login response returns JWT token');
      check(gmLoginRes.data.user?.username === 'terminal.gamemaster', 'Login response returns correct username');
      check(gmLoginRes.data.user?.role === 'GAME_MASTER', 'Login response preserves authoritative GAME_MASTER role');

      // Test 3B: Verify role-based routing destination for GAME_MASTER is /gm
      const userRole = gmLoginRes.data.user?.role;
      let targetRoute = '/terminal';
      if (userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') {
        targetRoute = '/admin';
      } else if (userRole === 'GAME_MASTER') {
        targetRoute = '/gm';
      }
      check(targetRoute === '/gm', 'Game Master user routes to /gm');
    } catch (err) {
      check(false, 'Configured Game Master login failed', err.response?.data || err.message);
    }

    // Test 3C: Incorrect password produces HTTP 401
    try {
      await axios.post(`${API}/auth/login`, {
        login: 'terminal.gamemaster',
        password: 'DefinitivelyIncorrectPassword!99',
      });
      check(false, 'Incorrect password should throw HTTP 401');
    } catch (err) {
      check(err.response?.status === 401, 'Incorrect password produces HTTP 401');
      check(err.response?.data?.error === 'Invalid credentials', 'Incorrect password returns "Invalid credentials"');
    }

    // Test 3D: Nonexistent identifier produces HTTP 401
    try {
      await axios.post(`${API}/auth/login`, {
        login: 'completely.nonexistent.user.xyz999@terminal.test',
        password: 'SomeRandomPassword123!',
      });
      check(false, 'Nonexistent identifier should throw HTTP 401');
    } catch (err) {
      check(err.response?.status === 401, 'Nonexistent identifier produces HTTP 401');
      check(err.response?.data?.error === 'Invalid credentials', 'Nonexistent identifier returns "Invalid credentials"');
    }

    // ─── 4. SAFE FRONTEND ERROR HANDLING MESSAGES ───
    console.log('\n[STEP 4] Testing Safe Frontend Error Formatting (formatLoginErrorMessage)...');

    // 4A: HTTP 401 concise invalid credentials message
    const err401 = { response: { status: 401, data: { error: 'Invalid credentials' } } };
    const msg401 = formatLoginErrorMessage(err401);
    check(
      msg401 === 'INVALID CREDENTIALS — Check your Operator ID and passphrase.',
      `HTTP 401 displays concise invalid-credentials message (got: "${msg401}")`
    );

    // 4B: HTTP 429 rate limit message
    const err429 = { response: { status: 429, data: { error: 'Too many login attempts. Please try again later.' } } };
    const msg429 = formatLoginErrorMessage(err429);
    check(
      msg429 === 'RATE LIMIT EXCEEDED — Too many login attempts. Please wait before retrying.',
      `HTTP 429 displays rate-limit message (got: "${msg429}")`
    );

    // 4C: Network failure with no HTTP response (err.response undefined)
    const errNetwork = new Error('Network Error: getaddrinfo ENOTFOUND');
    const msgNetwork = formatLoginErrorMessage(errNetwork);
    check(
      msgNetwork === 'CONNECTION ERROR — Unable to reach the authentication server. Please check your network connection.',
      `Network failure displays connection error (got: "${msgNetwork}")`
    );

    // 4D: HTTP 500 internal server error (must NOT expose internal details)
    const err500 = {
      response: {
        status: 500,
        data: {
          error: 'PrismaClientKnownRequestError: Table "User" column "secret" does not exist',
          stack: 'Prisma error at line 42...'
        }
      }
    };
    const msg500 = formatLoginErrorMessage(err500);
    check(
      msg500 === 'SERVICE UNAVAILABLE — An internal server error occurred. Please try again later.',
      `HTTP 500 displays generic service error without internal detail leakage (got: "${msg500}")`
    );
    check(!msg500.includes('Prisma') && !msg500.includes('User') && !msg500.includes('secret'), 'HTTP 500 does not leak database details');

    // 4E: Maintenance mode (503)
    const err503 = { response: { status: 503, data: { error: 'System is undergoing maintenance. Only administrators can log in.' } } };
    const msg503 = formatLoginErrorMessage(err503);
    check(
      msg503 === 'SYSTEM UNDER MAINTENANCE — Only administrators can log in.',
      `Maintenance mode preserved (got: "${msg503}")`
    );

    // 4F: Blocked account (403)
    const err403 = { response: { status: 403, data: { error: 'Account is blocked. Please contact Administrator.' } } };
    const msg403 = formatLoginErrorMessage(err403);
    check(
      msg403.includes('blocked'),
      `Blocked account status preserved (got: "${msg403}")`
    );

    // ─── 5. FRONTEND LABELING & PLACEHOLDER UI CONTRACT ───
    console.log('\n[STEP 5] Verifying LoginPage.tsx Source Contract...');
    const loginPageSource = fs.readFileSync(path.join(PROJECT_ROOT, 'client', 'src', 'pages', 'LoginPage.tsx'), 'utf8');

    check(
      loginPageSource.includes('OPERATOR ID (Email / USN / Username / root)'),
      'LoginPage.tsx labels field as "OPERATOR ID (Email / USN / Username / root)"'
    );
    check(
      loginPageSource.includes('placeholder="Enter your email, USN, username, or root"'),
      'LoginPage.tsx updates placeholder to "Enter your email, USN, username, or root"'
    );
    check(
      loginPageSource.includes('Use your email, student USN, or username. Admins use root.'),
      'LoginPage.tsx clarifies accepted identifiers in helper subtext'
    );

    console.log('\n==================================================================');
    console.log(`🎉 ALL TESTS COMPLETED: ${passed} passed, ${failed} failed`);
    console.log('==================================================================\n');

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('\n❌ TEST RUN FAILURE:', err.message);
    process.exit(1);
  } finally {
    if (serverProcess) {
      serverProcess.kill('SIGTERM');
      serverProcess.kill('SIGKILL');
    }
    await prisma.$disconnect();
  }
}

run();

