/**
 * scripts/deployment_smoke_test.cjs
 * Comprehensive deployment verification and connection smoke-test.
 *
 * Usage:
 *   node scripts/deployment_smoke_test.cjs [BACKEND_URL] [FRONTEND_ORIGIN]
 *
 * Examples:
 *   node scripts/deployment_smoke_test.cjs
 *   node scripts/deployment_smoke_test.cjs http://localhost:3001 http://localhost:5173
 *   node scripts/deployment_smoke_test.cjs https://terminal-api.onrender.com https://terminal-two-gilt.vercel.app
 */

const http = require('http');
const https = require('https');
const io = require('socket.io-client');

const BACKEND_URL = (process.argv[2] || process.env.BACKEND_URL || 'http://localhost:3001').replace(/\/+$/, '');
const FRONTEND_ORIGIN = (process.argv[3] || process.env.FRONTEND_ORIGIN || 'http://localhost:5173').replace(/\/+$/, '');

console.log('================================================================');
console.log('🔍 TERMINAL DEPLOYMENT & CONNECTION SMOKE TEST');
console.log('================================================================');
console.log(`📡 Target Backend URL:   ${BACKEND_URL}`);
console.log(`🌐 Test Frontend Origin: ${FRONTEND_ORIGIN}`);
console.log('----------------------------------------------------------------\n');

let passCount = 0;
let failCount = 0;

function report(status, testName, detail = '') {
  if (status) {
    passCount++;
    console.log(`  ✓ PASS: ${testName} ${detail ? '(' + detail + ')' : ''}`);
  } else {
    failCount++;
    console.error(`  ❌ FAIL: ${testName} ${detail ? '— ' + detail : ''}`);
  }
}

function request(urlStr, options = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr);
    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.request(parsed, {
      method: options.method || 'GET',
      headers: options.headers || {},
      timeout: options.timeout || 8000,
    }, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(body); } catch (_) {}
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body,
          json
        });
      });
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error(`Request timed out after ${options.timeout || 8000}ms`));
    });

    req.on('error', reject);
    req.end();
  });
}

async function runSmokeTests() {
  // ── TEST 1: Lightweight Liveness Check ──
  console.log('[1/5] Testing /health (Liveness Probe)...');
  try {
    const res = await request(`${BACKEND_URL}/health`);
    report(
      res.statusCode === 200 && res.json?.status === 'ok',
      'GET /health liveness probe',
      `HTTP ${res.statusCode}, status: ${res.json?.status}`
    );
  } catch (err) {
    report(false, 'GET /health liveness probe', err.message);
  }

  // ── TEST 2: Readiness & Database Diagnostics ──
  console.log('\n[2/5] Testing /api/health (Readiness & DB Diagnostics)...');
  try {
    const res = await request(`${BACKEND_URL}/api/health`);
    const dbStatus = res.json?.database;
    const latency = res.json?.dbLatencyMs !== null ? `${res.json?.dbLatencyMs}ms` : 'N/A';
    report(
      res.statusCode === 200 && dbStatus === 'connected',
      'GET /api/health database connectivity',
      `HTTP ${res.statusCode}, DB: ${dbStatus}, Latency: ${latency}`
    );
  } catch (err) {
    report(false, 'GET /api/health probe', err.message);
  }

  // ── TEST 3: Production CORS Preflight & Credentials ──
  console.log('\n[3/5] Testing CORS headers from origin...');
  try {
    const res = await request(`${BACKEND_URL}/health`, {
      method: 'GET',
      headers: { Origin: FRONTEND_ORIGIN },
    });
    const allowOrigin = res.headers['access-control-allow-origin'];
    const allowCreds = res.headers['access-control-allow-credentials'];
    const originMatched = allowOrigin === FRONTEND_ORIGIN;
    const credsOk = allowCreds === 'true';

    report(
      originMatched && credsOk,
      'CORS headers match target origin',
      `Allow-Origin: ${allowOrigin || 'none'}, Allow-Credentials: ${allowCreds || 'none'}`
    );
  } catch (err) {
    report(false, 'CORS header check', err.message);
  }

  // ── TEST 4: API Route Protection & Accessibility ──
  console.log('\n[4/5] Testing API route (/api/clubs)...');
  try {
    const headers = { Origin: FRONTEND_ORIGIN };
    if (process.env.QA_TOKEN) {
      headers['Authorization'] = `Bearer ${process.env.QA_TOKEN}`;
    }
    const res = await request(`${BACKEND_URL}/api/clubs`, { headers });
    if (process.env.QA_TOKEN) {
      report(
        res.statusCode === 200 && Array.isArray(res.json),
        'GET /api/clubs authenticated catalog',
        `HTTP ${res.statusCode}, ${Array.isArray(res.json) ? res.json.length + ' clubs returned' : 'no clubs array'}`
      );
    } else {
      report(
        res.statusCode === 401,
        'GET /api/clubs route guard (401 Unauthorized without token)',
        `HTTP ${res.statusCode} (auth guard verified)`
      );
    }
  } catch (err) {
    report(false, 'GET /api/clubs route check', err.message);
  }

  // ── TEST 5: Real-time Socket.IO Connection ──
  console.log('\n[5/5] Testing Socket.IO handshake and real-time engine...');
  await new Promise((resolve) => {
    const socket = io(BACKEND_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 1,
      timeout: 6000,
      extraHeaders: {
        Origin: FRONTEND_ORIGIN,
      },
    });

    const timer = setTimeout(() => {
      socket.disconnect();
      report(false, 'Socket.IO handshake', 'Timed out after 6000ms');
      resolve();
    }, 6000);

    socket.on('connect', () => {
      clearTimeout(timer);
      report(true, 'Socket.IO bidirectional handshake connected', `Socket ID: ${socket.id}`);
      socket.disconnect();
      resolve();
    });

    socket.on('connect_error', (err) => {
      clearTimeout(timer);
      // Reaching authentication check means transport + CORS passed cleanly
      if (err.message.includes('Authentication') || err.message.includes('token') || err.message.includes('auth')) {
        report(true, 'Socket.IO transport & CORS handshake passed (reached auth barrier)', err.message);
      } else {
        report(false, 'Socket.IO connection', err.message);
      }
      socket.disconnect();
      resolve();
    });
  });

  // ── SUMMARY ──
  console.log('\n================================================================');
  console.log(`SMOKE TEST RESULTS: ${passCount} PASSED, ${failCount} FAILED`);
  console.log('================================================================');

  if (failCount > 0) {
    console.error('⚠️ Verification finished with issues. Consult docs/DEPLOYMENT_TROUBLESHOOTING.md.');
    process.exit(1);
  } else {
    console.log('🎉 ALL SMOKE TESTS PASSED! Backend is ready for live production traffic.\n');
    process.exit(0);
  }
}

runSmokeTests().catch((err) => {
  console.error('[FATAL] Smoke test runner failed:', err);
  process.exit(1);
});
