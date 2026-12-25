# CloudVault Architecture

Version 1.0 deployment: single instance, persistent disk at `UPLOAD_DIR`.
Horizontal scaling is not supported until object storage is introduced
(PRD §2.4).

## Current state (Phase 1)

Only the foundation exists. There is no authentication, no file storage, no
payment code and no background jobs yet. The sections below describe what is in
the repository today; later phases extend it in place.

### Workspace packages

`@cloudvault/shared` (`packages/shared`) holds cross-app constants, types and Zod
schemas. It is a built package: `npm run build --workspace=@cloudvault/shared`
emits `dist/cjs` (CommonJS + `.d.ts`) and `dist/esm` (ESM + `.d.ts`), each with a
package-scope marker. `package.json` exposes them through conditional `exports`,
so the CommonJS API (`require`) and the Vite/ESM frontend (`import`) resolve
built output. Consumers must never resolve the package to `packages/shared/src`.
Relative specifiers in shared source use explicit `.js` extensions so emitted
files are Node-resolvable.

Build order matters: build `@cloudvault/shared` before typechecking, linting
(with types), building or starting `apps/api` and `apps/web`. Root scripts do
this automatically.

### API (`apps/api`)

- `src/app.ts` builds the Express app: Helmet, explicit CORS for `CLIENT_URL`
  with credentials, JSON body limit, `pino-http`, `/api/v1` router, 404 handler,
  central error handler.
- `src/server.ts` starts the HTTP server, logs the port, disconnects Prisma and
  exits cleanly on `SIGINT`/`SIGTERM`.
- `src/config/env.ts` validates `process.env` with Zod at import time and exits
  with a clear message when configuration is missing or invalid. It refuses
  `MOCK_PAYMENTS_ENABLED=true` in production.
- `src/config/logger.ts` configures Pino with redaction of cookies,
  authorization headers, passwords and tokens.
- `src/utils/app-error.ts` defines `AppError` with a status code and a stable
  error code from `@cloudvault/shared`. `middleware/error-handler.ts` maps
  thrown errors (including `ZodError`) to the response envelope.
- `src/config/prisma.ts` exports the single `PrismaClient`.

Layering rule for later phases: routes wire middleware only, controllers handle
HTTP, services hold business logic, repositories hold database access.

### Web (`apps/web`)

- Vite dev server on port 5173 proxies `/api` to `http://localhost:5000`.
- `src/lib/api-client.ts` is the only place that calls `fetch`. It sends
  cookies, parses the envelope and throws `ApiRequestError` on failure.
- TanStack Query manages server state; `QueryClient` retries only 5xx errors.
- `src/layouts/app-layout.tsx` provides the shell: skip link, collapsible
  sidebar drawer below `lg`, sticky topbar, main landmark.
- Design tokens are CSS variables in `src/styles/tokens.css`, mapped in
  `tailwind.config.ts`.
- Routing is declared in `src/app/router.tsx`.

### Database

Prisma with PostgreSQL. Only the baseline `User` model exists; see
`docs/database.md`. The initial migration is written but has not been applied.

### Storage, quota and jobs (design agreed, not implemented)

- `StorageService` abstraction with a filesystem implementation in Phase 3.
  Storage keys are server-generated and never exposed.
- `storageUsedBytes` is denormalised on `User` and maintained inside
  transactions that lock the user row (PRD §7.1).
- Background jobs will use an in-process scheduler with a PostgreSQL advisory
  lock (PRD §18): trash purge and subscription expiry hourly; orphan
  reconciliation nightly; notification, share-log and share-expiry retention
  daily.

### Not present yet

No Dockerfile, no CI workflow, no test suite, no `/readyz` database check.
These are tracked in `ROADMAP.md`.
