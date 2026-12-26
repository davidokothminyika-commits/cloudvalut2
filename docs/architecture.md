# CloudVault Architecture

Version 1.0 deployment: single instance, persistent disk at `UPLOAD_DIR`.
Horizontal scaling is not supported until object storage is introduced
(PRD §2.4).

## Current state (Phases 1–2 verified)

The foundation and the authentication system exist and are verified against
PostgreSQL. There is no file storage, no payment code and no background jobs
yet. The sections below describe what is in the repository today; later phases
extend it in place.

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
  with credentials, JSON/urlencoded body limit (100 kb), `pino-http`, global
  CSRF middleware, `/api/v1` router, 404 handler, central error handler.
- `src/server.ts` starts the HTTP server, logs the port, disconnects Prisma and
  exits cleanly on `SIGINT`/`SIGTERM`.
- `src/config/env.ts` validates `process.env` with Zod at import time and exits
  with a clear message when configuration is missing or invalid. It requires
  JWT secrets of at least 32 characters, requires `ADMIN_*` values in
  production, and refuses `MOCK_PAYMENTS_ENABLED=true` in production.
- `src/config/logger.ts` configures Pino with redaction of cookies,
  authorization headers, CSRF headers, passwords and tokens.
- `src/utils/app-error.ts` defines `AppError` with a status code and a stable
  error code from `@cloudvault/shared`. `middleware/error-handler.ts` maps
  thrown errors (including `ZodError`) to the response envelope.
- `src/config/prisma.ts` exports the single `PrismaClient`.
- `src/routes/readiness.routes.ts` exposes `GET /api/v1/readyz`, which runs
  `SELECT 1` with a 2 s timeout and returns `503` when PostgreSQL is down.

Layering rule: routes wire middleware only, controllers handle HTTP, services
hold business logic, repositories hold database access.

#### Authentication and sessions (Phase 2)

- **Passwords:** bcrypt with the PRD cost factor (`hashPassword` /
  `verifyPassword`). Login always runs a bcrypt comparison (including a dummy
  hash when the account is missing) so timing does not reveal whether an
  account exists.
- **Access token:** HS256 JWT signed with `JWT_ACCESS_SECRET`. Claims include
  `sub`, `av` (user `authVersion`), `sid` (refresh-token row id) and `jti`;
  expiry comes from `ACCESS_TOKEN_EXPIRES_IN`. Delivered in the HttpOnly
  `cv_access` cookie.
- **Refresh token:** opaque 256-bit random value, SHA-256 hashed at rest in
  `refresh_tokens`, grouped by `familyId`. Each refresh revokes the presented
  row and issues a new row in the same family. Reuse of an already revoked
  token revokes the whole family and creates a `SECURITY_ALERT` notification.
  Delivered in the HttpOnly `cv_refresh` cookie scoped to `/api/v1/auth`.
- **Revocation:** password change and reset, logout-all and email change
  increment `users.authVersion`, which invalidates outstanding access tokens on
  the next request. `middleware/authenticate.ts` reads the user from the
  database on every protected request, so status, role and `authVersion` are
  always current (ADR 0002, ADR 0004). It also checks that the access token's
  session row (`sid`) still exists and is neither revoked nor expired, so
  logout and single-session revocation take effect at once.
- **Account management (PRD §5.4):** pending email changes are stored in
  `email_change_tokens` (hashed single-use token, 24 h TTL) and applied only on
  confirmation; the old address receives a notice and a `SECURITY_ALERT`
  notification. Account deletion requires the password and username, sets
  status `DELETED`, revokes sessions, deactivates share links, soft-deletes
  files and folders, and moves payment records to a tombstone user
  (`00000000-0000-0000-0000-000000000001`) because `User -> Payment` is
  RESTRICT. Physical purge 30 days after deletion and financial-record retention
  are implemented with the Phase 9 background jobs.
- **Email verification and password reset:** single-use opaque tokens, hashed
  at rest, 24 h and 1 h expiry. Consumption uses a conditional `updateMany`
  (`consumedAt IS NULL AND expiresAt > now`) so concurrent requests cannot both
  succeed.
- **CSRF:** global middleware checks the `Origin` header (when present) against
  `CLIENT_URL` and requires `X-CSRF-Token` to equal the signed `cv_csrf`
  cookie on every state-changing request (ADR 0003).
- **Rate limits:** `express-rate-limit` per IP on auth routes plus an
  in-process failed-login budget (5 per identifier and per IP per 15 minutes).
- **Email:** `services/email/email.service.ts` sends through nodemailer when
  `SMTP_HOST` is set; otherwise development writes messages to files under
  `MAIL_DIR` so tokens never appear in logs. The API refuses to start in
  production without `SMTP_HOST`.
- **Admin seed:** `prisma/seed.ts` creates the first administrator from
  `ADMIN_EMAIL`, `ADMIN_USERNAME` and `ADMIN_PASSWORD`. It is idempotent and
  never changes an existing account.
- **RBAC:** `middleware/authorize.ts` checks the database-backed role;
  `/api/v1/admin/*` requires the `ADMIN` role.

### Web (`apps/web`)

- Vite dev server on port 5173 proxies `/api` to `http://localhost:5000`.
- `src/lib/api-client.ts` is the only place that calls `fetch`. It sends
  cookies, fetches the CSRF cookie before state-changing requests, parses the
  envelope, retries once after refreshing an expired access token and throws
  `ApiRequestError` on failure.
- TanStack Query manages server state; `QueryClient` retries only 5xx errors.
- `src/layouts/app-layout.tsx` provides the shell: skip link, collapsible
  sidebar drawer below `lg`, sticky topbar, main landmark.
- Auth pages: login, register, verify email, forgot password, reset password.
  `AuthGuard` blocks the app shell until `/auth/me` succeeds and remembers the
  intended path. Account settings covers profile, password and session
  management.
- Design tokens are CSS variables in `src/styles/tokens.css`, mapped in
  `tailwind.config.ts`. This includes the motion tokens (`--ease-out`,
  `--ease-in-out`, `--ease-drawer`, duration tokens) from the vendored
  `docs/skills/animate` skill.
- Motion and responsiveness follow PRD §16.8 and §16.12, `docs/Design.md`
  §3.7 and §10, and `docs/skills/animate/SKILL.md`. Button press feedback,
  the account-menu popover and the mobile sidebar drawer use the skill tokens; 
  reduced motion keeps opacity transitions and removes movement; mobile
  layouts use 44px touch targets, 16px inputs and 375px-safe wrapping.
- Routing is declared in `src/app/router.tsx`.
- The Files page is still a placeholder until the Phase 4 file browser UI.

### Database

Prisma with PostgreSQL. The full Phase 2 schema is defined and all migrations
are applied to the development database; see `docs/database.md`. Tests use an
isolated `cloudvault_test` database created and migrated by
`apps/api/scripts/test.mjs`.

### Testing

Vitest + Supertest live in `apps/api/tests`. `npm test` from the repository
root builds the shared package, creates/migrates `cloudvault_test`, and runs
the integration and security suite. Rate-limit stores and the failed-login
store expose test-only reset hooks so cases stay isolated without weakening
production limits.

### Storage, quota and avatars (Phase 3)

- `StorageService` (`apps/api/src/services/storage/storage.interface.ts`) is
  implemented by `LocalStorageService`, which resolves every key inside the
  configured `UPLOAD_DIR` root, rejects invalid keys and path traversal, and
  writes through a sibling temp file plus rename so aborted uploads leave no
  partial object. Business logic never uses filesystem paths or storage keys
  externally.
- Files are validated before storage: extension allowlist and blocklist,
  executable signatures, and a content signature that must match the
  extension. The type and category always come from the validated content.
  The browser-supplied MIME type is ignored.
- Multer writes uploads to `UPLOAD_DIR/.tmp`; temporary files are removed on
  success, failure and connection close.
- `storageUsedBytes` is denormalised on `User` and changed inside transactions
  that lock the user row with `SELECT ... FOR UPDATE` (PRD §7.1). Uploads
  write objects first, then commit the rows and quota together; the written
  objects are deleted if the transaction fails. Trashing a file keeps the
  storage charge.
- Avatars are stored under `avatars/<userId>/<uuid>.<ext>` and served only to
  their owner through `GET /users/me/avatar`. They are not `File` rows and do
  not count toward `storageUsedBytes`.
- `resolveStorageLimitBytes` is the single place that resolves a user limit
  (active subscription plan, then the active Free plan, then the PRD §9.1
  default).
- Background jobs will use an in-process scheduler with a PostgreSQL advisory
  lock (PRD §18): trash purge and subscription expiry hourly; orphan
  reconciliation nightly; notification, share-log and share-expiry retention
  daily. They are not implemented yet.

### Not present yet

No Dockerfile and no CI workflow. The web file browser and avatar settings UI
are not built (the Files page is a placeholder). Background jobs that purge
deleted accounts, remove trashed files and retain financial records are part
of Phase 9. These are tracked in `ROADMAP.md` and `PROGRESS.md`.
