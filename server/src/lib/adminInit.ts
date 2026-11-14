import bcrypt from 'bcryptjs';
import { prisma } from './prisma';

export async function ensureAdminUser(): Promise<void> {
  // Defense-in-depth: Completely bypass admin bootstrap during dedicated QA read-only mode
  if (process.env.TERMINAL_QA_READ_ONLY_MODE === 'true' && process.env.NODE_ENV !== 'production') {
    console.log('🛡️ [QA Isolation] TERMINAL_QA_READ_ONLY_MODE is enabled. Admin user creation and updates are bypassed.');
    return;
  }

  const adminUsername = process.env.ADMIN_USERNAME || 'root';
  const adminEmail = process.env.ADMIN_EMAIL || 'root@terminal.lan';
  const adminPassword = process.env.ADMIN_BOOTSTRAP_PASSWORD || process.env.ADMIN_PASSWORD;

  try {
    // Defense-in-depth: Validate connected database identity before any query or mutation
    const dbRows = await prisma.$queryRaw<Array<{ db: string }>>`SELECT current_database() as db`;
    const currentDb = dbRows[0]?.db;
    const isTestMode = process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_WRITES === 'true';
    if (isTestMode && currentDb === 'terminal') {
      throw new Error('CRITICAL SAFETY ABORT: Refusing to create/update admin user on primary database "terminal" during test mode.');
    }

    // Check if root administrator or any super admin account already exists
    const existingRoot = await prisma.user.findFirst({
      where: {
        OR: [
          { username: { equals: adminUsername, mode: 'insensitive' } },
          { email: { equals: adminEmail, mode: 'insensitive' } },
          { role: 'SUPER_ADMIN' },
          { role: 'ADMIN' }
        ]
      }
    });

    if (existingRoot) {
      // Preserve existing credentials — DO NOT overwrite passwordHash or user-configured credentials
      await prisma.user.update({
        where: { id: existingRoot.id },
        data: {
          role: existingRoot.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'ADMIN',
          approvalStatus: 'APPROVED',
          accountStatus: 'ACTIVE',
          name: existingRoot.name || 'Root Administrator'
        }
      });
      console.log(`🛡️ Verified singleton Root Administrator account (username: ${existingRoot.username})`);
      return;
    }

    // No administrator exists in database — require explicit bootstrap credentials
    if (!adminPassword || adminPassword.trim() === '') {
      console.error(
        '⚠️ [SECURITY NOTICE] No administrator account found in the database, and neither ADMIN_BOOTSTRAP_PASSWORD nor ADMIN_PASSWORD is set.\n' +
        '   Initial root admin bootstrap was skipped to prevent insecure fallback credentials.\n' +
        '   To create the initial administrator, set ADMIN_BOOTSTRAP_PASSWORD in your environment.\n' +
        '   Refer to docs/ADMIN_BOOTSTRAP.md for secure setup procedures.'
      );
      return;
    }

    // Initial creation on first bootstrap only with provided secret
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await prisma.user.create({
      data: {
        username: adminUsername,
        email: adminEmail,
        passwordHash,
        role: 'ADMIN',
        approvalStatus: 'APPROVED',
        accountStatus: 'ACTIVE',
        name: 'Root Administrator',
        profile: {
          create: { displayName: 'Root Administrator' }
        }
      }
    });
    console.log(`🛡️ Initialized singleton Root Administrator account (username: ${adminUsername})`);
  } catch (error: any) {
    console.error('Failed to verify or initialize root administrator user:', error?.message || error);
    if (process.env.NODE_ENV === 'test' || process.env.ALLOW_TEST_WRITES === 'true') {
      throw error;
    }
  }
}
