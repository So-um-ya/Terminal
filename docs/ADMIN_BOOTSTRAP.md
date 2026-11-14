# TERMINAL — Administrator Bootstrap & Authentication Hardening

## Overview

TERMINAL enforces a zero-default credential policy. No default passwords, static test credentials, or fallback administrator tokens are built into the codebase or production binaries.

## 1. Initial Root Administrator Bootstrap

When deploying a new TERMINAL instance with an empty database:

1. Set the bootstrap environment variable in your production deployment environment (e.g. Render Dashboard, Docker secret, or `.env`):
   ```bash
   ADMIN_BOOTSTRAP_PASSWORD="<generate-a-strong-random-password-32-chars>"
   ```
   *Optional configuration:*
   - `ADMIN_USERNAME`: Defaults to `root` if omitted.
   - `ADMIN_EMAIL`: Defaults to `root@terminal.lan` if omitted.

2. Start the TERMINAL server.
   On initial database connection, `server/src/lib/adminInit.ts` checks whether any administrator exists. If none is found:
   - It hashes the password using bcrypt (`saltRounds: 10`).
   - It creates the singleton Root Administrator account with `role: 'ADMIN'`, `approvalStatus: 'APPROVED'`, and `accountStatus: 'ACTIVE'`.
   - Logs: `🛡️ Initialized singleton Root Administrator account (username: root)`

3. Once initialized, remove or rotate the bootstrap environment variable:
   - Because existing administrators are never overwritten, leaving `ADMIN_BOOTSTRAP_PASSWORD` unset on subsequent boots is safe and recommended.
   - If no administrator exists and neither `ADMIN_BOOTSTRAP_PASSWORD` nor `ADMIN_PASSWORD` is supplied, server initialization prints a security notice and cleanly aborts bootstrap without crashing other endpoints or creating weak fallback accounts.

## 2. Seeding Policy

The database seed script (`prisma/seed.ts` via `npm run db:seed`):
- **Clubs**: Seeds the official standard campus clubs from `PLATFORM_CLUBS` idempotently.
- **Root Admin**: Only provisions the root admin if `ADMIN_BOOTSTRAP_PASSWORD` or `ADMIN_PASSWORD` is provided and no administrator currently exists. Never uses hardcoded fallback credentials.
- **Demo Data**: Gated behind `SEED_DEMO_DATA=true`. If enabled, requires `DEMO_PASSWORD` (or generates an ephemeral password in development). Demo accounts are assigned `GAME_MASTER` rather than `SUPER_ADMIN`.
- **Destructive Cleanup**: Club cleanup is no longer executed during `db:seed`. Use the dedicated maintenance script `scripts/maintenance/cleanup-clubs.ts`.

## 3. Maintenance: Club Cleanup

To remove unsupported clubs without risking data loss:
```bash
# Dry run (safe inspection):
npm run maintenance:cleanup-clubs

# Live execution:
CONFIRM_DESTRUCTIVE_CLEANUP=true npm run maintenance:cleanup-clubs
```

## 4. Manual Rotation Advisory

Any tokens or passwords previously committed or exposed in test/playtest artifacts must be rotated immediately in production databases and environment stores. Never reuse test credentials in production.
