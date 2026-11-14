import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';

import authRoutes from './routes/auth';
import adminRoutes from './routes/admin';
import gameRoutes from './routes/games';
import sessionRoutes from './routes/sessions';
import sessionReportRoutes from './routes/sessionReport';
import eventRoutes from './routes/events';
import clubRoutes from './routes/clubs';
import workspaceRoutes from './routes/workspace';
import messageRoutes from './routes/messages';
import reportRoutes from './routes/reports';
import teamRoutes from './routes/teams';
import collabRoutes from './routes/collab';
import { setupSocketHandlers } from './sockets';
import { errorHandler } from './middleware/errorHandler';
import { ensureAdminUser } from './lib/adminInit';
import { prisma } from './lib/prisma';
import { resolveAllowedOrigins, createCorsOrigin, getCorsOptions } from './config/cors';

dotenv.config();

const app = express();
const httpServer = createServer(app);

const { allowedOrigins, rawClientUrl } = resolveAllowedOrigins();
const corsOrigin = createCorsOrigin(allowedOrigins);
const corsOptions = getCorsOptions(allowedOrigins);

const io = new Server(httpServer, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// ── Remove Express fingerprint ────────────────────────────────────────────────
app.disable('x-powered-by');

// ── Security Headers ──────────────────────────────────────────────────────────
app.use((_req, res, next) => {
  // Prevent MIME-type sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Prevent clickjacking
  res.setHeader('X-Frame-Options', 'DENY');
  // Legacy XSS filter (IE/older Chrome)
  res.setHeader('X-XSS-Protection', '1; mode=block');
  // Strict referrer policy — no cross-origin leakage
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  // Minimal browser permissions
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=()'
  );
  // Content Security Policy
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "connect-src 'self'",
      "font-src 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ')
  );
  // HSTS — effective once served over HTTPS / behind TLS-terminating proxy
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains'
  );
  next();
});

app.use(cors(corsOptions));

// ── Body parsing — hard cap at 2 mb ──────────────────────────────────────────
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Make io accessible to routes
app.set('io', io);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/sessions', sessionReportRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/clubs', clubRoutes);
app.use('/api/workspace', workspaceRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/collab', collabRoutes);

// ── Health & Diagnostics Endpoints ──────────────────────────────────────────
// Lightweight liveness check (for Render / load balancer port binding verification)
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'terminal-api', timestamp: new Date().toISOString() });
});

// Comprehensive readiness & database diagnostics check (no secrets exposed)
app.get('/api/health', async (_req, res) => {
  const start = Date.now();
  let dbStatus = 'disconnected';
  let dbLatencyMs: number | null = null;
  let isHealthy = true;

  try {
    // 3-second safety timeout on database probe
    await Promise.race([
      prisma.$queryRaw`SELECT 1 as result`,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Database query timed out')), 3000)),
    ]);
    dbStatus = 'connected';
    dbLatencyMs = Date.now() - start;
  } catch (err: any) {
    isHealthy = false;
    dbStatus = 'error';
    console.error('❌ [/api/health] Database connectivity check failed:', err.message);
  }

  const payload = {
    status: isHealthy ? 'ok' : 'degraded',
    service: 'terminal-api',
    database: dbStatus,
    dbLatencyMs,
    environment: process.env.NODE_ENV || 'development',
    activeSockets: io.engine.clientsCount,
    timestamp: new Date().toISOString(),
  };

  res.status(isHealthy ? 200 : 503).json(payload);
});

// ── Socket handlers ───────────────────────────────────────────────────────────
setupSocketHandlers(io);

// ── Global error handler (must be last) ──────────────────────────────────────
app.use(errorHandler);

const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '0.0.0.0';
const serverInstance = httpServer.listen(Number(PORT), HOST, async () => {
  console.log(`\n========================================================`);
  console.log(`🚀 TERMINAL server running on http://${HOST}:${PORT}`);
  console.log(`📡 Socket.IO initialized`);
  console.log(`🌐 Configured CLIENT_URL: ${rawClientUrl}`);
  console.log(`🛡️ Allowed CORS origins: ${allowedOrigins.join(', ')}`);
  console.log(`⚙️ Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔑 DATABASE_URL: ${process.env.DATABASE_URL ? '✓ configured' : '✗ MISSING'}`);
  console.log(`🔑 DIRECT_URL: ${process.env.DIRECT_URL ? '✓ configured' : '✗ NOT SET (needed for migrations)'}`);
  console.log(`🔑 JWT_SECRET: ${process.env.JWT_SECRET ? '✓ configured' : '✗ USING FALLBACK (insecure for prod)'}`);
  console.log(`========================================================\n`);

  try {
    // 1. Verify database connection and validate connected database identity
    const dbResult = await prisma.$queryRaw<Array<{ current_db: string }>>`SELECT current_database() as current_db`;
    const connectedDb = dbResult[0]?.current_db;
    if (!connectedDb) {
      throw new Error('Database identity check failed: query returned no result.');
    }

    // 2. Extract configured database name from DATABASE_URL if present
    let configuredDb: string | null = null;
    const rawDbUrl = (process.env.DATABASE_URL || '').trim().replace(/^["']|["']$/g, '');
    if (rawDbUrl) {
      try {
        const u = new URL(rawDbUrl);
        configuredDb = u.pathname.replace(/^\//, '').split('?')[0].trim() || null;
      } catch {
        configuredDb = null;
      }
    }

    // 3. Ensure connected database strictly matches the configured target
    if (configuredDb && connectedDb !== configuredDb) {
      throw new Error(
        `Database identity mismatch: connected to "${connectedDb}", but DATABASE_URL targets "${configuredDb}".`
      );
    }

    // 4. In test mode, strictly reject primary development database
    const isTestMode = process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_WRITES === 'true';
    if (isTestMode && connectedDb === 'terminal') {
      throw new Error(
        `CRITICAL SAFETY ABORT: Server started in test mode with connected database "terminal". Automated tests must never mutate "terminal".`
      );
    }

    console.log(`🗄️ Database connection and identity verified successfully ("${connectedDb}").`);
    if (process.env.TERMINAL_QA_READ_ONLY_MODE === 'true' && process.env.NODE_ENV !== 'production') {
      console.log('🛡️ [QA Isolation] TERMINAL_QA_READ_ONLY_MODE is enabled. Skipping ensureAdminUser() initialization.');
    } else {
      await ensureAdminUser();
    }
  } catch (dbErr: any) {
    console.warn(`⚠️ [Database Warning] Initial database connection check failed: ${dbErr.message}`);
    console.warn(`   Startup database mutations (ensureAdminUser) aborted. Database routes will return 500 until a valid DATABASE_URL is provided.\n`);
    if (process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_WRITES === 'true') {
      console.error(`🚨 Fatal startup abort in test environment: Database verification failed:`, dbErr.message);
      process.exit(1);
    }
  }
});

// ── Graceful Shutdown ────────────────────────────────────────────────────────
const handleShutdown = async (signal: string) => {
  console.log(`\n🛑 [Server] Received ${signal}. Initiating graceful shutdown...`);
  serverInstance.close(async () => {
    console.log('🔌 [Server] HTTP server closed.');
    try {
      await prisma.$disconnect();
      console.log('🗄️ [Server] Database client disconnected cleanly.');
    } catch (err) {
      console.error('❌ [Server] Error disconnecting database client:', err);
    }
    process.exit(0);
  });

  // Force exit after 10s if graceful drain times out
  setTimeout(() => {
    console.error('⚠️ [Server] Graceful shutdown timed out. Forcing process exit.');
    process.exit(1);
  }, 10000).unref();
};

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('🚨 [Server] Unhandled Promise Rejection:', reason);
});

export { io };
