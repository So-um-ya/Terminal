/**
 * Test Safety Guard (CommonJS & ES compatible)
 * Prevents test suites from mutating databases unless explicitly permitted
 * and protects against accidental writes to production databases or the primary development database.
 */

const ALLOWED_LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function isLoopbackHost(hostname) {
  if (!hostname) return false;
  const cleanHost = String(hostname).toLowerCase().trim();
  return ALLOWED_LOOPBACK_HOSTS.has(cleanHost);
}

function parseDatabaseName(rawUrl) {
  if (!rawUrl) return null;
  try {
    const clean = String(rawUrl).trim().replace(/^["']|["']$/g, '');
    const u = new URL(clean);
    const name = u.pathname.replace(/^\//, '').split('?')[0].trim();
    return name || null;
  } catch {
    return null;
  }
}

function getValidatedTestDatabaseUrl(requiredDbName = 'terminal_test', options = {}) {
  const requireLoopback = options.requireLoopback !== false; // default true for isolated local testing
  const rawUrl = (process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || '').trim().replace(/^["']|["']$/g, '');
  if (!rawUrl) {
    throw new Error(
      `\n🚨 [CRITICAL TEST SAFETY GUARD BLOCKED]\n` +
      `   Explicit TEST_DATABASE_URL or DATABASE_URL environment variable is required.\n` +
      `   Target database must be strictly "${requiredDbName}".\n`
    );
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
  } catch (err) {
    throw new Error(
      `\n🚨 [CRITICAL TEST SAFETY GUARD BLOCKED]\n` +
      `   Provided database URL is malformed or unparseable. Refusing to connect.\n`
    );
  }

  const hostname = (parsedUrl.hostname || '').toLowerCase().trim();
  if (!hostname) {
    throw new Error(
      `\n🚨 [CRITICAL TEST SAFETY GUARD BLOCKED]\n` +
      `   Database URL contains no valid hostname. Refusing to connect.\n`
    );
  }

  if (requireLoopback && !isLoopbackHost(hostname)) {
    throw new Error(
      `\n🚨 [CRITICAL TEST SAFETY GUARD BLOCKED]\n` +
      `   Remote database host "${hostname}" is forbidden for local test suites.\n` +
      `   Target host must be an approved local loopback address (localhost, 127.0.0.1, or ::1).\n`
    );
  }

  const dbName = parsedUrl.pathname.replace(/^\//, '').split('?')[0].trim();
  if (!dbName) {
    throw new Error(
      `\n🚨 [CRITICAL TEST SAFETY GUARD BLOCKED]\n` +
      `   Database URL contains no target database pathname. Refusing to connect.\n`
    );
  }

  if (requiredDbName && dbName !== requiredDbName) {
    throw new Error(
      `\n🚨 [CRITICAL TEST SAFETY GUARD BLOCKED]\n` +
      `   Target database "${dbName}" is forbidden. Expected strictly "${requiredDbName}".\n`
    );
  }

  // Critical safeguard against mutating production Supabase instance
  if (parsedUrl.hostname.includes('supabase.com') && !dbName.includes('_test')) {
    throw new Error(
      `\n🚨 [CRITICAL TEST SAFETY GUARD BLOCKED]\n` +
      `   DATABASE_URL points to a production Supabase instance (${parsedUrl.hostname}).\n` +
      `   Test mutations against production databases are strictly forbidden.\n`
    );
  }

  return rawUrl;
}

function assertSafeTestEnvironment(operation = 'test database writes', requiredDbName = null, options = {}) {
  const allowWrites = process.env.ALLOW_TEST_WRITES === 'true';
  const rawUrl = (process.env.TEST_DATABASE_URL || process.env.DATABASE_URL || '').trim().replace(/^["']|["']$/g, '');

  if (!allowWrites) {
    const errorMsg =
      `\n❌ [TEST SAFETY GUARD BLOCKED]\n` +
      `   Operation: "${operation}" requires explicit write authorization.\n` +
      `   Set ALLOW_TEST_WRITES=true to run mutating tests against your local or test database.\n` +
      `   Example: ALLOW_TEST_WRITES=true node <test-script>\n`;
    console.error(errorMsg);
    throw new Error(errorMsg);
  }

  if (requiredDbName) {
    getValidatedTestDatabaseUrl(requiredDbName, options);
    return;
  }

  // Backward compatibility: If rawUrl is provided in caller environment, validate it now
  if (rawUrl) {
    let parsedUrl;
    try {
      parsedUrl = new URL(rawUrl);
    } catch (err) {
      const errorMsg =
        `\n🚨 [CRITICAL TEST SAFETY GUARD BLOCKED]\n` +
        `   Provided database URL is malformed or unparseable.\n`;
      console.error(errorMsg);
      throw new Error(errorMsg);
    }

    const dbName = parsedUrl.pathname.replace(/^\//, '').split('?')[0].trim();

    // Safeguard against targeting the primary development database
    if (dbName === 'terminal') {
      const errorMsg =
        `\n🚨 [CRITICAL TEST SAFETY GUARD BLOCKED]\n` +
        `   Target database "terminal" is the primary development database.\n` +
        `   Automated tests must NEVER mutate "terminal". Use "terminal_test".\n`;
      console.error(errorMsg);
      throw new Error(errorMsg);
    }

    // Critical safeguard against mutating production Supabase instance
    if (parsedUrl.hostname.includes('supabase.com') && !dbName.includes('_test')) {
      const errorMsg =
        `\n🚨 [CRITICAL TEST SAFETY GUARD BLOCKED]\n` +
        `   DATABASE_URL points to a production Supabase instance (${parsedUrl.hostname}).\n` +
        `   Test mutations against production databases are strictly forbidden.\n` +
        `   Please point DATABASE_URL or TEST_DATABASE_URL to a local/isolated database.\n`;
      console.error(errorMsg);
      throw new Error(errorMsg);
    }
  }
}

async function verifyCurrentDatabase(prismaClient, expectedDbName = 'terminal_test') {
  if (!prismaClient || typeof prismaClient.$queryRawUnsafe !== 'function') {
    throw new Error(
      `[CRITICAL DATABASE INVARIANT VIOLATION] Invalid PrismaClient instance provided to verifyCurrentDatabase.`
    );
  }

  const result = await prismaClient.$queryRawUnsafe('SELECT current_database() as db;');
  const dbName = result[0]?.db;

  if (!dbName || dbName !== expectedDbName) {
    throw new Error(
      `\n🚨 [CRITICAL DATABASE INVARIANT VIOLATION]\n` +
      `   Connected database is "${dbName || 'unknown'}", expected strictly "${expectedDbName}"!\n` +
      `   Aborting to prevent mutating unauthorized database.\n`
    );
  }

  return dbName;
}

module.exports = {
  ALLOWED_LOOPBACK_HOSTS,
  assertSafeTestEnvironment,
  getValidatedTestDatabaseUrl,
  isLoopbackHost,
  parseDatabaseName,
  verifyCurrentDatabase,
};
