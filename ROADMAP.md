# CloudVault Roadmap

Phase sequence follows PRD §20. A phase starts only after the previous phase is
verified and reported (AGENTS.md §20).

Status key: `[x]` done and verified · `[~]` written but not verified · `[ ]` not started.

## Phase 1 — Foundation [IN PROGRESS]

- [x] npm workspaces monorepo (`apps/web`, `apps/api`, `packages/shared`)
- [x] Shared package: constants, types, Zod schemas, dual CJS/ESM build
- [x] Express + TypeScript API scaffold
- [x] Zod environment validation that fails startup on bad configuration
- [x] Pino logger with secret redaction
- [x] Central error handler and standard response envelope
- [x] Health endpoint `GET /api/v1/health`
- [x] React + Vite + TypeScript frontend scaffold
- [x] Tailwind design tokens (PRD §16.6)
- [x] Application shell: sidebar, topbar, responsive drawer, routing, 404
- [x] Prisma schema (baseline `User` model) and client generation
- [~] Initial migration SQL (written, never applied — no PostgreSQL available)
- [~] Docker Compose PostgreSQL service (written, never executed)
- [x] ESLint, typecheck and production build pass
- [ ] Apply the initial migration against a real PostgreSQL instance
- [ ] Confirm database connectivity from the API

**Blocker:** no PostgreSQL server, Docker or psql in the current environment.

## Phase 2 — Authentication [NOT STARTED]

Full Prisma schema (all PRD §13 models, indexes, cascade rules), registration and
email verification, login, refresh rotation, logout, password recovery, profile
management, role middleware and idempotent admin seed.

## Phase 3 — Core File Storage [NOT STARTED]

StorageService abstraction and filesystem implementation, validated uploads with
quota row lock, listing, download with Range support, preview, details, deletion.

## Phase 4 — File Organization [NOT STARTED]

Folders (max depth 20), rename, move, favorites, recent, search, sorting, trash,
restore, permanent deletion, folder cascade rules.

## Phase 5 — Plans and Subscriptions [NOT STARTED]

Plan seed (Free, Starter, Professional, Business), plan listing, subscription
lifecycle, quota enforcement, upgrade and downgrade rules.

## Phase 6 — Mock Payments [NOT STARTED]

Checkout, pending/settled transactions, payment history, subscription activation,
idempotent confirmation, development-only simulation controls.

## Phase 7 — Sharing and Notifications [NOT STARTED]

Share links with password, expiry, download limits, revocation and access logs;
in-app notifications; activity history.

## Phase 8 — Administration [NOT STARTED]

Admin dashboard, user, plan, subscription and transaction management, platform
statistics, activity and audit logs.

## Phase 9 — Quality and Deployment [NOT STARTED]

Vitest/Supertest/Playwright suites, security audit, performance work, background
jobs, monitoring, backups, deployment configuration and release documentation.

## Backlog / technical debt

- Prisma CLI dependency advisories: upgrade to Prisma 7.10+ or 8.x and re-check
  `npm audit` (runtime client is not affected).
- Add a `/readyz` endpoint that checks database connectivity before deployment.
- Create a GitHub remote and move these phase items into issues; wire CI to run
  lint, typecheck, tests and builds.
