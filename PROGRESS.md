# CloudVault Progress

Last updated: 2026-12-25
Current phase: **Phase 1 — Foundation (in progress)**

## Important history

`ROADMAP.md` previously listed Phases 1–8 as complete. The repository contained
no application code, no `PROGRESS.md` and no git history. The tracking documents
did not match the repository. On 2026-12-25 the project was restarted from an
empty repository by explicit instruction. The roadmap was rewritten to describe
what actually exists.

## Phase 1 checklist

| Item | Status | Evidence |
|---|---|---|
| npm workspaces monorepo | Done | `package.json`, `apps/*`, `packages/*` |
| Shared package (types, constants, schemas) | Done | `packages/shared`, dual CJS/ESM build |
| Express + TypeScript API scaffold | Done | `apps/api/src/app.ts`, `server.ts` |
| Zod environment validation (fail fast) | Done | `apps/api/src/config/env.ts` |
| Pino logging with redaction | Done | `apps/api/src/config/logger.ts` |
| Central error handling + envelope | Done | `middleware/error-handler.ts`, `utils/app-error.ts` |
| React + Vite + TypeScript scaffold | Done | `apps/web` |
| Tailwind design tokens | Done | `tokens.css`, `tailwind.config.ts` |
| Application shell (sidebar, topbar, routes) | Done | `layouts/app-layout.tsx`, `components/layout/*` |
| Prisma schema + client generation | Done | `apps/api/prisma/schema.prisma`, `prisma generate` |
| Initial migration SQL | Written, not applied | `prisma/migrations/20261225120000_init` |
| Docker Compose for PostgreSQL | Written, not executed | `docker-compose.yml` |
| ESLint + typecheck + build | Done | see verification below |
| Vitest / Supertest / Playwright | Not started | Phase 9 |

## Verification evidence (2026-12-25)

| Command | Result |
|---|---|
| `npm install` | Passed (323 packages) |
| `npm run build:shared` | Passed (CJS + ESM + scope markers) |
| `npm run prisma:generate` | Passed (Prisma Client 6.19.3) |
| `npm run typecheck` | Passed (shared, api, web) |
| `npm run lint` | Passed (0 errors) |
| `npm run build` | Passed (API tsc, Vite build 1753 modules) |
| `npm run dev:api` + `GET /api/v1/health` | 200 with `success: true` envelope |
| `GET /api/v1/nope` | 404 with `NOT_FOUND` envelope |
| `npm run dev:web` + `GET :5173` | 200, HTML served |
| `GET :5173/api/v1/health` (proxy) | 200, proxied to API |
| Headless Chrome screenshot of `/` | App shell rendered with live API status |

## Known limitations

1. **No PostgreSQL available in this environment.** `docker` and `psql` are not
   installed, so the initial migration has not been applied and no database
   connectivity was verified. `docker compose up -d` must be run before
   `npm run prisma:migrate`.
2. **Prisma CLI advisories.** `npm audit` reports 4 high severity advisories in
   `prisma` 6.19.3 CLI dependencies (`effect`, `deepmerge-ts` via
   `@prisma/config`). They affect the developer CLI, not the runtime client.
   The fix requires a Prisma major upgrade (7.10+ or 8.x); tracked as a
   dedicated dependency-upgrade task, not done silently.
3. **No automated tests yet.** Test infrastructure is Phase 9 per PRD §20.
4. **Manual accessibility check only.** Keyboard and axe checks are not run;
   Phase 9 adds them to CI.
5. **No GitHub issues or CI.** The repository has no remote, so issue tracking
   and GitHub Actions are outstanding.

## Next task

Phase 2 — Authentication, starting with the full Prisma schema and migrations
(PRD §13), then registration with email verification (PRD §5.1).
