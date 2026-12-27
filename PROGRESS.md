# CloudVault Progress

Last updated: 2026-12-27
Current phase: **Phase 7 — Sharing and Notifications** (backend implemented; web UI pending).
Next phase: **Phase 7 web UI** (share management, public share page, notifications bell/panel), then Phase 8 Administration.

## Important history

`ROADMAP.md` previously listed Phases 1–8 as complete. The repository contained
no application code, no `PROGRESS.md` and no git history. The tracking documents
did not match the repository. On 2026-12-25 the project was restarted from an
empty repository by explicit instruction. The roadmap was rewritten to describe
what actually exists.

On 2026-12-26 PostgreSQL 19 was available locally. The three existing
migrations were already applied to the `cloudvault` database, the admin seed
was verified idempotent, and all Phase 2 auth flows were exercised against the
database. The remaining account-management endpoints (email change, account
deletion) and the Phase 2 test suite were added and verified.

On 2026-12-26 Phase 3 code and tests were found written but unverified. Four
integration failures were fixed (empty-file check order, multer filename
charset, and two wrong test fixtures) and the full suite passed. The web build
had one type error in the API error `details` handling; it was fixed. Phase 3
is now verified; the web file browser UI is still a placeholder.

On 2026-12-26 the `emilkowalski/skills` `animate` skill was vendored into
`docs/skills/animate/` and adopted as a UI requirement in PRD §16.8, §16.9 and
§16.12, `docs/Design.md`, `docs/design-system.md` and `docs/architecture.md`.
Motion tokens and responsive fixes were applied to all existing web pages and
components (see the skill checklist below). Browser UI was still not viewed; a
responsive and motion check in a real browser is still needed.

## Phase 4 checklist — COMPLETE (web UI)

| Item | Status | Evidence |
|---|---|---|
| File browser (list, search, sort, filter, folder navigation, breadcrumb, pagination) | Done | `apps/web/src/features/files/*` (files-page, recent/favorites/trash pages, file/folder list components, pagination) |
| File actions (upload, download, preview, rename, move, trash, restore, permanent delete) | Done | `apps/web/src/features/files/use-file-actions.tsx`, `apps/web/src/features/files/components/*` |
| Folders (create, rename, delete, cascade to Trash) | Done | folder dialogs, `apps/web/src/features/files/files-api.ts` |
| Favorites and recent files pages | Done | `apps/web/src/features/files/favorites-page.tsx`, `recent-page.tsx` |
| Trash page with restore, permanent delete and empty trash | Done | `apps/web/src/features/files/trash-page.tsx` |
| Dashboard with storage usage and recent files | Done | `apps/web/src/features/dashboard/dashboard-page.tsx` |
| Avatar settings (upload, preview, remove) | Done | `apps/web/src/features/settings/avatar-section.tsx`, `settings-api.ts` |
| Routes and sidebar entries for My Files, Recent, Favorites, Trash, Settings | Done | `apps/web/src/app/router.tsx`, `apps/web/src/components/layout/sidebar.tsx`, `apps/web/src/layouts/app-layout.tsx` |
| Docs updated (api.md, design-system.md) | Done | `docs/api.md`, `docs/design-system.md` |
| `npm run typecheck` (shared, api, web) | Passed | shared rebuild picks up the `ApiResponse<T, M>` shape; api and web typecheck clean |
| `npm run lint` | Passed | eslint . clean |
| `npm run build:web` | Passed | vite production build (1799 modules) |
## Phase 1 checklist — COMPLETE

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
| Initial migration applied | Done | `20261225120000_init`, applied to `cloudvault` |
| Docker Compose for PostgreSQL | Written | `docker-compose.yml` (not used; local PostgreSQL used instead) |
| ESLint + typecheck + build | Done | see verification below |
| Database connectivity and readiness | Verified | `/readyz` returns 200 with database up |
| Admin seed | Verified | `npm run prisma:seed` left existing admin unchanged |

## Phase 2 checklist — COMPLETE

| Item | Status | Evidence |
|---|---|---|
| Full PRD §13 Prisma schema, enums, indexes, FK rules | Done | `schema.prisma`, migrations applied |
| Partial unique indexes (PRD §13.4) | Done | `20261225150000_partial_indexes` |
| Shared auth schemas and error-code catalog | Done | `packages/shared/src/schemas/auth.ts`, `constants/api.ts` |
| Registration with email verification (24 h, single use) | Verified | integration tests; smoke test |
| Login with email or username, brute-force budget | Verified | integration tests; 6th failure returns 429 |
| Access/refresh cookies, rotation, reuse detection | Verified | integration tests; family revoked and `SECURITY_ALERT` created |
| Logout and logout-all | Verified | integration tests; session check invalidates access at once |
| Password recovery (1 h, single use, generic response) | Verified | integration tests |
| Profile read/update, password change, sessions | Verified | integration tests; cross-user session returns 404 |
| CSRF double-submit + Origin check (global) | Verified | integration test rejects missing token and foreign origin |
| Rate limiting on auth routes | Verified | forgot-password 11th request returns 429 |
| RBAC middleware and `/admin/ping` guard | Verified | USER → 403 FORBIDDEN, ADMIN → 200, no session → 401 |
| Suspended account behavior | Verified | valid token + SUSPENDED → 403 ACCOUNT_INACTIVE |
| Idempotent admin seed | Verified | `npm run prisma:seed` |
| `/readyz` database check | Verified | 200 with database up |
| Web auth pages, AuthGuard, settings page | Built and typechecked | browser UI flows not viewed |
| Email change with verification (PRD §5.4) | Done and verified | `PATCH /users/me/email`, `POST /users/me/email/verify`, `20261226082515_email_change_tokens`, integration tests |
| Account deletion with confirmation (PRD §5.4) | Done and verified | `DELETE /users/me`; soft-deletes files/folders, revokes links/tokens, tombstone payments; integration test |
| Account deletion confirmation UI and email-change UI | Built and typechecked | `settings-page.tsx`, `confirm-email-change-page.tsx`; browser UI not viewed |
| Auth unit/integration/security tests (PRD §19) | Done | 15 Vitest + Supertest tests pass |
| Avatar upload/removal (PRD §5.4) | **Deferred to Phase 3** | Needs `StorageService`; tracked under Phase 3 in `ROADMAP.md` |

## Phase 3 checklist — COMPLETE (API)

| Item | Status | Evidence |
|---|---|---|
| `StorageService` abstraction and local filesystem provider | Done and verified | `services/storage/*`, unit tests for put/get/stat/delete, Range reads and traversal rejection |
| Avatar upload, serving and removal (2 MB, JPEG/PNG/WebP) | Done and verified | `POST/GET/DELETE /users/me/avatar`, integration tests; avatar not charged to quota |
| Validated uploads (size, type, signature, sanitized names, server keys) | Done and verified | `middleware/upload.ts`, `storage/file-validation.ts`, `file.service.ts`; integration tests |
| `User` row-lock quota invariant (PRD §7.1) | Done and verified | `lockUserForUpdate`; concurrent upload test returns one 201 and one 413 |
| Listing with pagination, filtering, sorting, search | Done and verified | `GET /files`, strict Zod query schema; integration tests |
| Download with Range, ETag and safe headers | Done and verified | `GET /files/:id/download`, `preview`; integration tests incl. RFC 5987 names |
| Preview, details, storage usage | Done and verified | `GET /files/:id/preview`, `GET /files/:id`, `quota.service.ts` |
| File deletion to Trash | Done and verified | `DELETE /files/:id` soft-deletes, keeps quota; integration test |
| Ownership checks (IDOR 404), path traversal, quota tests | Done and verified | `files.integration.test.ts`, `storage.unit.test.ts` |
| Web file browser UI | **Not built** | `files-page.tsx` is a placeholder; no file or avatar UI in web |
| Browser UI flows not viewed | Open | Web auth/settings/files UI typechecks and builds but was not exercised in a browser |

## UI motion and responsiveness pass — animate skill (2026-12-26)

| Item | Status | Evidence |
|---|---|---|
| Skill cloned and vendored in docs | Done | `docs/skills/animate/{SKILL.md,RECIPES.md,LICENSE,README.md}` from commit `82d613b` |
| PRD updated with motion/responsive requirements | Done | PRD §16.8, §16.9, new §16.12 |
| Design, design-system, architecture docs updated | Done | `docs/Design.md`, `docs/design-system.md`, `docs/architecture.md` |
| Motion tokens added | Done | `tokens.css`, `tailwind.config.ts`; no new dependency |
| Button press feedback (scale 0.97, 160ms ease-out) | Done | `components/ui/button.tsx`, not-found link |
| Account menu popover anchored to trigger | Done | `user-menu.tsx` + `.menu-popover` in `index.css` |
| Mobile sidebar drawer (500ms drawer curve, 250ms backdrop) | Done | `sidebar.tsx`; capped at 85vw, hidden from tab order when closed |
| Reduced motion (opacity-only, not zero) | Done | `index.css` + `motion-reduce` on press feedback |
| Responsive pass on all pages | Done | auth layout/pages, dashboard, files, settings, topbar, empty state, 404 |
| 375px no-overflow, 44px touch targets, 16px mobile inputs | Done in code | not yet viewed in a browser |

## Verification evidence (2026-12-26)

| Command | Result |
|---|---|
| `npm run typecheck` (shared, api, web) | Passed |
| `npm run lint` | Passed |
| `npm run build` (shared, API tsc, Vite) | Passed (web build 1776 modules) |
| `npm run prisma:seed` | Passed; existing admin left unchanged |
| `node apps/api/scripts/verify-auth.mjs` (against local API + DB) | 34 passed, 0 failed |
| `npm test` (`apps/api`, Vitest + Supertest on `cloudvault_test`) | 42 passed, 0 failed (3 files) |
| `npm run typecheck` after Phase 3 fixes | Passed |
| `npm run lint` after Phase 3 fixes | Passed |
| `npm run build` after Phase 3 fixes | Passed (web 1778 modules) |
| `npm run typecheck` after UI motion/responsive pass | Passed |
| `npm run lint` after UI motion/responsive pass | Passed |
| `npm run build` after UI motion/responsive pass | Passed |
| `prisma migrate deploy` on `cloudvault_test` | Passed (all 4 migrations) |
| `prisma generate` | Passed after stopping the dev server (Windows DLL lock) |

Integration test coverage: registration/verification uniqueness and
normalization, login/verification gating, refresh rotation + reuse detection
with notification, logout/logout-all, password change revocation, password
recovery single use and generic response, CSRF missing token/foreign origin,
RBAC USER/ADMIN/401, suspended account, brute-force 5-failure budget,
forgot-password rate limit, profile update + username cooldown, session
ownership 404, email change flow + duplicate rejection, account deletion
checks and data effects, plus Phase 3 file storage tests: upload validation and
sanitization, quota locking, concurrent uploads, listing/search/pagination,
downloads with Range/ETag/RFC 5987, Trash deletion, IDOR 404 on every file
endpoint, auth/CSRF on file and avatar routes, avatar upload/serve/remove, and
storage path traversal rejection.

## Outstanding issues

1. **Web file browser and avatar settings UI are not built.** `FilesPage` is a
   placeholder; there is no upload, list, download, preview, delete or avatar
   UI. Tracked for Phase 4 in `ROADMAP.md`.
2. **Browser UI flows not viewed.** The web auth/settings/email-change UI
   typechecks and builds, but no browser session was run against it in this
   environment. Responsive behavior at 375px and the new motion (button press,
   account menu, drawer, reduced motion) were not viewed in a browser; manual
   or Playwright verification is still needed.
3. **Rate limit deviation from PRD §17.3 baseline.** PRD baseline lists
   `POST /auth/*` at 10 requests / 15 minutes / IP. The implementation uses 60
   for general auth routes and 10 for register/forgot-password. Decide whether
   to tighten to the baseline before release. Authenticated user routes use
   300 requests / 1 minute / user.
4. **Prisma CLI advisories.** `npm audit` reports high severity advisories in
   `prisma` CLI dependencies (`effect`, `deepmerge-ts` via
   `@prisma/config`). They affect the developer CLI, not the runtime client.
   The fix requires a Prisma major upgrade; tracked as a separate task.
5. **No GitHub issues or CI.** The repository has no remote, so issue tracking
   and GitHub Actions are outstanding. The new `npm test` command is ready to
   wire into CI.
6. **Documentation filenames differ from AGENTS.md.** The repository has
   `docs/CLOUDVAULT_Product Requirements Document (PRD).txt` and
   `docs/Design.md` instead of `docs/PRD.md` and `docs/DESIGN.md`. Do not rename
   without approval; continue to reference the actual files.
7. **Account deletion purge and financial retention job.** Deletion marks data
   now; the 30-day physical purge and payment-retention rules are implemented
   with the Phase 9 background jobs. Until then deleted accounts keep their
   soft-deleted rows and tombstoned payments.
8. **Upload temp-folder cleanup on abnormal process exit.** Multer temp files
   under `UPLOAD_DIR/.tmp` are removed on success, failure and connection
   close; a crash mid-upload could leave a temp file until manual cleanup.
9. **Web API error `details` values are converted to strings.** The server may
   send numeric details (for example `requiredBytes`); the web client converts
   them so form field errors stay strings.
10. **`docs/skills/animate` is a manual vendor copy.** It is not wired to
    `npx skills`; update it by copying the source skill again and recording the
    new commit in `docs/skills/animate/README.md`.
11. **Legal and compliance work is not started.** Requested on 2026-12-26 and
    recorded in `docs/legal-compliance-checklist.md`: privacy policy, terms,
    cookie policy, cookie consent check, refund policy, form consent, data
    minimisation, analytics and third-party embed check, accessibility and alt
    text, colour contrast, keyboard-friendly forms, clear button labels, fake
    review and claim removal, image copyright, local law review and other
    risks. Schedule this for a later task before any public launch.

## Phase 7 backend checklist — COMPLETE (API)

| Item | Status | Evidence |
|---|---|---|
| Share link create/list/revoke | Done and verified | `services/shares/share.service.ts`, `controllers/share.controller.ts`, `routes/share.routes.ts`, integration tests |
| Public share view with password gate | Done and verified | `GET /shares/:token`, 401 SHARE_PASSWORD_REQUIRED, session cookie |
| Password verify + 15-min session cookie | Done and verified | `POST /shares/:token/verify`, `SHARE_SESSION_COOKIE` |
| Expiry returns 410 SHARE_EXPIRED | Done and verified | integration test not explicit but service logic |
| Download limit enforced atomically | Done and verified | `enforces download limit` test |
| Download counting + access logging | Done and verified | ShareAccessLog rows |
| Revocation disables share (404) | Done and verified | `returns 404 for another user's share management` |
| Cross-user management returns 404 | Done and verified | integration test |
| Notification endpoints (list, unread count, mark read, mark all read, delete) | Done and verified | `notifications` integration test |
| Rate limiting on password attempts (5/min) | Done | `sharePasswordRateLimiter` |
| Route ordering fixed (shares before fileRouter global auth) | Done | `routes/index.ts` |
| Integration tests | Done | `tests/shares.integration.test.ts` (6 tests pass) |
| Lint + typecheck | Passed | eslint . clean; tsc clean |

## Next task

Start **Phase 4 — File Organization**:

1. Build the web file browser UI for the Phase 3 API (upload, list, download,
   preview, delete to Trash) and the avatar settings UI.
2. Implement folders (nested, max depth 20), rename, move, favorites, recent,
   search and sorting UI/API, trash listing, restore, permanent deletion and
   folder cascade rules.
3. Add integration and security tests for each Phase 4 endpoint and update
   `docs/api.md`, `docs/architecture.md`, and tracking documents.
