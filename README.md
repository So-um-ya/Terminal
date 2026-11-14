# TERMINAL — Campus Game & Interactive Assessment Platform

High-performance, esports-grade campus gaming platform powering live terminal battles, interactive puzzle scenarios (such as *THE WITNESS*), and real-time multiplayer competitions.

## 🚀 Architecture & Monorepo Structure

```
Terminal/
├── client/                     # React 19 + TypeScript + Vite + Tailwind CSS frontend
│   ├── src/                    # Components, hooks, pages, features, and design tokens
│   └── dist/                   # Production build outputs
├── server/                     # Express + Socket.IO + Prisma backend
│   ├── src/                    # Controllers, engine validators, services, sockets
│   └── dist/                   # Compiled CommonJS JavaScript
├── prisma/                     # Database schema and seed scripts
├── docs/                       # Architecture, game design, deployment, and bootstrap docs
├── scripts/
│   ├── maintenance/            # Operational scripts (club cleanup, question normalizers)
│   └── qa/                     # Automated QA & browser smoke test runners
└── tests/
    ├── helpers/                # Shared test guards and assertions
    ├── unit/                   # Fast non-mutating unit tests
    ├── security/               # CORS, auth, and network security suites
    ├── integration/            # Multi-component lifecycle and database integration tests
    ├── e2e/                    # Playwright end-to-end browser tests
    └── legacy/                 # Preserved scenario tests (The Threshold, Silent Mission, etc.)
```

## 🛠️ Verification & Quality Commands

```bash
# Full static verification (Typecheck + Lint)
npm run check

# Type checks
npm run typecheck           # Runs both server and client type checks
npm run typecheck:server    # Server TypeScript check (npx tsc --noEmit --project server)
npm run typecheck:client    # Client TypeScript check (npx tsc -b client)

# Linting
npm run lint                # High-speed Oxlint check across client codebase (0 warnings target)

# Testing
npm run test:unit           # Fast unit tests (CORS resolution, token logic)
npm run test:security       # Security test suites
npm run test:integration    # Sequential question flow & lifecycle tests (requires local server)
npm run test:e2e            # End-to-end stage and projector tests
npm run test:legacy         # Preserved historical game-mode scenario tests
```

## 🛡️ Database Safety Guards & Testing Policy

Mutating tests require explicit authorization to prevent accidental data modifications:
```bash
ALLOW_TEST_WRITES=true node tests/integration/<test-file>.cjs
```
The test guard verifies that tests cannot run against remote production databases.

## 🧹 Maintenance Scripts

```bash
# Audit challenges for structural inconsistencies:
npm run maintenance:audit-challenges

# Normalize questions (default: dry run mode):
npm run maintenance:normalize-questions
# To apply updates:
CONFIRM_NORMALIZE=true npm run maintenance:normalize-questions

# Clean up unsupported clubs (default: dry run mode):
npm run maintenance:cleanup-clubs
# To apply updates:
CONFIRM_DESTRUCTIVE_CLEANUP=true npm run maintenance:cleanup-clubs
```

## 🔑 Initial Administrator Setup

Refer to [`docs/ADMIN_BOOTSTRAP.md`](docs/ADMIN_BOOTSTRAP.md) for the complete procedure to securely provision the initial root administrator without fallback passwords.
