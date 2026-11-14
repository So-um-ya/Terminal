# Permanent Test Identities & Database Provisioning Guide

## Overview

TERMINAL provides three permanent, fixed test identities for development, QA, and operator testing across local and hosted PostgreSQL environments:

| Role | Login ID | Default Username | Target Workspace | Description |
|---|---|---|---|---|
| **Administrator** | `terminal.admin` | `terminal.admin` | `/admin` | Root system administration, statistics, user management, audit logs |
| **Game Master** | `terminal.gamemaster` | `terminal.gamemaster` | `/gm` | Game design, session hosting, question authoring, tournament control |
| **Student (Player)** | `terminal.student` | `terminal.student` | `/terminal` | Student gameplay, terminal commands, squad battle participation |

> [!IMPORTANT]
> The initial test password is configured via an environment variable (`TEST_ACCOUNTS_INITIAL_PASSWORD`). It is never stored in plaintext, hardcoded into source code, committed to Git, or exposed in logs. Because this initial credential is shared across testing roles, **it is intended strictly for development and staging environments and must be rotated prior to public production use.**

---

## 1. Secure Credential Configuration

Set the initial password in your local `.env` (or environment variables) using the placeholder name defined in `.env.example`:

```bash
# In .env (ignored by Git)
TEST_ACCOUNTS_INITIAL_PASSWORD="<YourSecurePasswordHere>"
```

The provisioning engine uses **bcrypt** with 10 salt rounds to generate cryptographically secure password hashes. Only the hashes are written to the database.

---

## 2. Provisioning Test Accounts

### Local Database Provisioning

To provision the accounts in your local database:

```bash
# Using npm script:
TEST_ACCOUNTS_INITIAL_PASSWORD="<password>" npm run provision:test-accounts

# Or directly with node:
TEST_ACCOUNTS_INITIAL_PASSWORD="<password>" node scripts/provision-test-accounts.cjs
```

The script will:
1. Positively verify the connected database and user.
2. Check for existing accounts with matching usernames.
3. If missing: hash the password and create the account with its proper role (`ADMIN`, `GAME_MASTER`, or `PLAYER`).
4. If already present with the correct role: **preserve the existing password hash** without overwriting it (idempotent).
5. If an existing account has an unexpected or conflicting role: **halt immediately** with a conflict error rather than silently modifying it.

### Hosted / Online Database Provisioning (e.g. Supabase, AWS RDS, Render)

When switching to a fresh online database, the schema must first be created via Prisma migrations, followed by explicit account provisioning:

```bash
# Step 1: Ensure online database schema is up-to-date (using direct connection):
DATABASE_URL="<hosted_connection_string>" DIRECT_URL="<hosted_direct_string>" npx prisma migrate deploy

# Step 2: Explicitly provision test accounts against the hosted database:
DATABASE_URL="<hosted_connection_string>" TEST_ACCOUNTS_INITIAL_PASSWORD="<password>" npm run provision:test-accounts
```

The script will report the exact target database name and confirm provisioning without printing credentials or passwords.

---

## 3. Deliberate Password Rotation

By default, re-running `npm run provision:test-accounts` leaves existing credentials unchanged. If you need to deliberately update or rotate the test account passwords:

```bash
ROTATE_TEST_PASSWORDS=true TEST_ACCOUNTS_INITIAL_PASSWORD="<NewPassword>" npm run provision:test-accounts
```

---

## 4. Cleanup & Retention Protections

These three identities are permanently protected against routine data purges:

1. **Automated Cleanup Protection (`scripts/safeDataCleanup.cjs`)**:
   - `terminal.admin`, `terminal.gamemaster`, and `terminal.student` are explicitly registered in `RETAINED_ACCOUNTS` and `SYSTEM_CORE_USERNAMES`.
   - Any username or email beginning with `terminal.` is immune to automated test debris deletion.

2. **Backend API Protection (`server/src/routes/admin.ts`)**:
   - Any attempt by an administrator to delete a protected account via `DELETE /api/admin/users/:id` is strictly rejected with **HTTP 403 Forbidden** (`code: PROTECTED_ACCOUNT_DELETION_DENIED`).
   - A security audit log entry (`USER_DELETE_PREVENTED`) is written to `AuditLog`.
   - Destructive bulk actions (block, suspend, reject) automatically filter out protected test accounts.

---

## 5. Full Database Reset Limitation

A complete database deletion (e.g., `DROP DATABASE` or `npx prisma migrate reset`) will delete all database rows. When resetting or provisioning a new database, simply re-run the provisioning script:

```bash
TEST_ACCOUNTS_INITIAL_PASSWORD="<password>" npm run provision:test-accounts
```

