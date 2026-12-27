# CloudVault Roadmap

Phase sequence follows PRD §20. A phase starts only after the previous phase is
verified and reported (AGENTS.md §20).

Status key: `[x]` done and verified · `[~]` written but not verified · `[ ]` not started.

## Phase 1 — Foundation [COMPLETE]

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
- [x] Prisma schema (full Phase 2 schema) and client generation
- [x] Migrations applied to PostgreSQL (all 4)
- [x] Docker Compose PostgreSQL service written (local PostgreSQL used)
- [x] ESLint, typecheck and production build pass
- [x] Readiness endpoint `GET /api/v1/readyz` (200 with database up)
- [x] Database connectivity from the API and admin seed verified

## Phase 2 — Authentication [COMPLETE]

- [x] Full Prisma schema (all PRD §13 models, indexes, cascade rules)
- [x] Registration and email verification (24 h, single use)
- [x] Login with email or username and failed-login budget
- [x] Access/refresh cookies, rotation and reuse detection
- [x] Logout and logout-all
- [x] Password recovery
- [x] Profile management (read, update, password change, sessions)
- [x] CSRF double-submit and Origin checks
- [x] Rate limiting
- [x] Role middleware and protected `/api/v1/admin/*` (currently `/admin/ping`)
- [x] Idempotent admin seed
- [x] Build, typecheck, lint, Prisma validate/generate
- [x] Verify DB-backed auth flows against PostgreSQL (34 smoke checks)
- [x] Account email change and verification (`PATCH /users/me/email`, `POST /users/me/email/verify`)
- [x] Account deletion (`DELETE /users/me`)
- [x] Auth integration/security test suite (15 Vitest + Supertest tests, PRD §19)
- [ ] Avatar upload and removal — **explicitly moved to Phase 3** (needs `StorageService`)
- [ ] Browser/Playwright verification of auth and settings UI

## Phase 3 — Core File Storage [COMPLETE]

- [x] StorageService abstraction and local filesystem implementation
- [x] Avatar upload and removal (`POST /users/me/avatar`, `DELETE /users/me/avatar`), 2 MB, JPEG/PNG/WebP, authenticated serving
- [x] Validated uploads (size, type, signature, sanitized names, server keys) with `User` row-lock quota
- [x] Listing with pagination, filtering, sorting
- [x] Download with Range support and safe headers
- [x] Preview, file details, storage usage calculations
- [x] File deletion (Trash) with ownership checks
- [x] File-storage integration and security tests (IDOR 404, path traversal, quota)
- [x] Build, typecheck, lint, Prisma validate and full test suite (42 tests pass)
- [x] Web file browser and avatar settings UI (tracked under Phase 4; done)

## UI motion and responsiveness (animate skill) [DONE, UI NOT VIEWED IN BROWSER]

- [x] Vendor `docs/skills/animate` (SKILL.md, RECIPES.md, LICENSE, README) from emilkowalski/skills
- [x] Add motion tokens and Tailwind mappings
- [x] Apply button press, popover and drawer motion per skill
- [x] Reduced motion keeps opacity transitions, drops movement
- [x] Responsive pass on auth, dashboard, files, settings, shell and error pages
- [x] Make the skill and responsive rules mandatory in PRD §16.8, §16.9, §16.12 and design docs
- [ ] Browser/Playwright check at 375px and desktop, including reduced-motion

- [x] Web file browser UI (upload, list, download, preview, delete to Trash) and avatar settings UI
- [x] Folders (max depth 20), rename, move, favorites, recent, search, sorting, trash, restore, permanent deletion, folder cascade rules

## Phase 4 — File Organization (web UI) [COMPLETE]

- [x] File browser: list, search, sort, filter, folder navigation, breadcrumb, pagination
- [x] File actions: upload, download, preview, rename, move, trash, restore, permanent delete
- [x] Folders: create, rename, delete (cascade to Trash), folder contents list
- [x] Favorites and recent files pages, trash page with restore/permanent delete and empty trash
- [x] Dashboard with storage usage and recent files
- [x] Avatar settings (upload, preview, remove) and profile storage fields
- [x] Routes and sidebar entries for My Files, Recent, Favorites, Trash and Settings
- [x] Docs updated (api.md, design-system.md)

## Phase 5 — Plans and Subscriptions [IN PROGRESS]

- [x] Plan seed (Free, Starter, Professional, Business)
- [x] GET /plans (list active plans)
- [x] GET /plans/:id (plan details)
- [x] GET /subscriptions/me (current subscription)
- [x] GET /subscriptions/history
- [x] POST /subscriptions/:id/cancel (cancellation: do not renew)
- [x] Free subscription created on email verification
- [ ] Upgrade and downgrade execution (depends on Phase 6 mock payments)
- [x] Integration and security tests (plans, subscriptions, cancel ownership and idempotency)

## Phase 6 — Mock Payments [IN PROGRESS]

- [x] Checkout (`POST /subscriptions/checkout`)
- [x] Pending transactions and 15-minute expiry
- [x] Successful transactions and subscription activation
- [x] Failed and cancelled transactions
- [x] Payment history (`GET /payments`, `GET /payments/:id`)
- [x] Idempotent confirmation (`Idempotency-Key`)
- [x] Development-only simulation controls (mounted only when `MOCK_PAYMENTS_ENABLED=true`)
- [x] Integration tests (checkout, idempotency, fail/cancel, ownership)
- [ ] Downgrade scheduling refinement (background jobs in Phase 9)
- [x] Web UI for plans, subscription management, mock checkout and payment history (`/billing`)

## Phase 7 — Sharing and Notifications [IN PROGRESS]

- [x] Share links: create, list, revoke (backend)
- [x] Public share view, password protection, 15-min session cookie
- [x] Expiry, download limits, download counting, access logging
- [x] In-app notification endpoints (list, unread count, mark read, mark all read, delete)
- [x] Activity logging (already wired into file operations)
- [x] Integration tests (shares + notifications)
- [ ] Web UI for share creation/management and public share page
- [ ] Web UI for notifications bell and panel

## Phase 8 — Administration [NOT STARTED]

Admin dashboard, user, plan, subscription and transaction management, platform
statistics, activity and audit logs.

## Phase 9 — Quality and Deployment [NOT STARTED]

Playwright suites, security audit, performance work, background jobs (trash
purge, deleted-account purge, subscription expiry, orphan reconciliation),
monitoring, backups, deployment configuration and release documentation. Wire
`npm test` into GitHub Actions.

## Backlog / technical debt

- Prisma CLI dependency advisories: upgrade to Prisma 7.10+ or 8.x and re-check
  `npm audit` (runtime client is not affected).
- Decide on PRD §17.3 rate-limit baseline for `POST /auth/*` (currently 60
  general + 10 sensitive instead of 10 for all).
- Create a GitHub remote and move these phase items into issues; wire CI to run
  lint, typecheck, tests and builds.
- Rename `docs/CLOUDVAULT_Product Requirements Document (PRD).txt` and
  `docs/Design.md` to the filenames referenced by AGENTS.md, or update
  AGENTS.md with approval.
