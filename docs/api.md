# CloudVault API

Base URL: `/api/v1`. The full endpoint list, request shapes and the error-code
catalog are specified in PRD §14. This file records what is implemented in the
repository today.

## Implemented endpoints (Phases 1–4)

### Health and readiness

| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/health` | none | `200 { success, data: { status, environment, uptimeSeconds } }` |
| GET | `/readyz` | none | `200 { success, data: { status, database, latencyMs } }`, or `503 INTERNAL_ERROR` when PostgreSQL is unreachable |

### Authentication

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/auth/csrf` | none | Issues or reuses the `cv_csrf` cookie. Returns `{ csrfToken }`. |
| POST | `/auth/register` | none + CSRF | Body: `fullName`, `username`, `email`, `password`, `confirmPassword`. Creates a `PENDING_VERIFICATION` user, stores a hashed single-use token (24 h) and sends a verification email. `201`. |
| POST | `/auth/verify-email` | none + CSRF | Body: `token`. Activates the account, sets `emailVerifiedAt` and creates a `REGISTRATION` notification. `200`. Invalid or expired tokens return `400 VALIDATION_ERROR`. |
| POST | `/auth/login` | none + CSRF | Body: `identifier` (email or username), `password`. Sets access, refresh and CSRF cookies and returns the profile. `401 INVALID_CREDENTIALS`, `403 EMAIL_NOT_VERIFIED`, `403 ACCOUNT_INACTIVE`, `429 TOO_MANY_ATTEMPTS`. |
| POST | `/auth/refresh` | refresh cookie + CSRF | Rotates the refresh token and issues a new access token. Returns the profile. Reuse of an already rotated token revokes the whole token family and creates a `SECURITY_ALERT` notification. `401 UNAUTHENTICATED` when missing, expired or revoked. |
| POST | `/auth/logout` | optional + CSRF | Revokes the presented refresh token and clears the auth cookies. Always `200`. |
| POST | `/auth/logout-all` | access cookie + CSRF | Revokes every live refresh token of the caller and increments `authVersion`, so outstanding access tokens stop working. `200`. |
| GET | `/auth/me` | access cookie | Returns the current profile. `401 UNAUTHENTICATED` when the session is missing, expired or invalidated. |
| POST | `/auth/forgot-password` | none + CSRF | Body: `email`. Always `200` with the same generic message, whether or not the address is registered. Stores a hashed single-use reset token (1 h) and sends an email if the account exists. |
| POST | `/auth/reset-password` | none + CSRF | Body: `token`, `password`, `confirmPassword`. Consumes the token, updates the password, increments `authVersion` and revokes all refresh tokens. `400 VALIDATION_ERROR` for bad or expired tokens. |

### User account

All user routes require a valid access cookie.

| Method | Path | Notes |
|---|---|---|
| GET | `/users/me` | Returns the profile: `id`, `fullName`, `username`, `email`, `role`, `status`, `bio`, `emailVerifiedAt`, `storageUsedBytes`, `storageLimitBytes`, `storageAvailableBytes`, `overQuota`, `createdAt`. |
| PATCH | `/users/me` | Body: any of `fullName`, `username`, `bio` (at least one). Username changes are limited to once every 30 days and must be unique. `400 VALIDATION_ERROR` on conflicts or cooldown. |
| PATCH | `/users/me/password` | Body: `currentPassword`, `newPassword`, `confirmPassword`. Verifies the current password, increments `authVersion`, revokes every refresh token and clears the auth cookies. `400 VALIDATION_ERROR` when the current password is wrong. |
| GET | `/users/me/sessions` | Lists live sessions (`id`, `createdAt`, `expiresAt`, `current`) from refresh-token rows. |
| DELETE | `/users/me/sessions/:id` | Revokes one of the caller's sessions. Its access token stops working on the next request. Another user's session id returns `404 NOT_FOUND`. |
| PATCH | `/users/me/email` | Body: `newEmail`. Stores a pending change (valid 24 h, hashed single-use token), sends a confirmation link to the new address and a notice to the old address, and creates a `SECURITY_ALERT` notification. `400 VALIDATION_ERROR` when the address is unchanged or already in use. |
| POST | `/users/me/email/verify` | Body: `token`. Confirms the pending change for the signed-in user, updates `email` and `emailVerifiedAt`, increments `authVersion` (old access tokens become stale) and creates a `SECURITY_ALERT` notification. `400 VALIDATION_ERROR` for bad, expired or reused tokens, or a token belonging to another user. |
| DELETE | `/users/me` | Body: `password`, `confirmUsername` (normalized lowercase). Requires both to match. Sets status `DELETED` and `deletedAt`, revokes refresh tokens, consumes pending tokens, deactivates share links, soft-deletes files and folders, moves payment records to a tombstone user, increments `authVersion` and clears auth cookies. `400 VALIDATION_ERROR` on a wrong password or username. |

### Avatar (PRD §5.4, §14.2)

All avatar routes require a valid access cookie and the user rate limit.

| Method | Path | Notes |
|---|---|---|
| POST | `/users/me/avatar` | Multipart field `avatar`. JPEG, PNG or WebP only, content signature must match the extension, max 2 MB. The file is stored through `StorageService` under a server-generated key. Avatars do not count toward `storageUsedBytes`. Returns the updated profile with `hasAvatar: true`. `400` empty file, `413 FILE_TOO_LARGE`, `415 UNSUPPORTED_MEDIA_TYPE`. |
| GET | `/users/me/avatar` | Streams the caller's own avatar with `Content-Disposition: inline`, `nosniff` and `Cache-Control: private, no-store`. `404 NOT_FOUND` when no avatar exists. The storage key is never returned. |
| DELETE | `/users/me/avatar` | Removes the avatar record and the stored object. Idempotent when no avatar exists. Returns the updated profile with `hasAvatar: false`. |

### Files

All file routes require a valid access cookie and the user rate limit (300 requests / 1 minute / user). Ownership is checked on every route; another user's file returns `404 NOT_FOUND`.

| Method | Path | Notes |
|---|---|---|
| POST | `/files` | Multipart field `files` (1–10 files). Each file must pass extension, blocklist, signature and size checks. The type and category come from the validated content, not the browser MIME type. Names are sanitized, physical keys are server-generated and storage keys are never returned. Quota is enforced inside a transaction that locks the `User` row (`storageUsedBytes` invariant, PRD §7.1). `201` with `FileDto[]`. `400 VALIDATION_ERROR` (no files, empty file, bad name), `413 FILE_TOO_LARGE`, `413 STORAGE_QUOTA_EXCEEDED` (with `requiredBytes`/`availableBytes`), `415 UNSUPPORTED_MEDIA_TYPE`, `409 FILE_NAME_CONFLICT` (case-insensitive duplicate name in a batch or in the same folder). |
| GET | `/files` | Lists the caller's active files, paginated. Query: `page` (≥1), `pageSize` (1–100, default 25), `category` (`DOCUMENTS`, `IMAGES`, `VIDEOS`, `AUDIO`, `ARCHIVES`, `OTHERS`), `sort` (`name`, `createdAt`, `size`, `mimeType`; default `createdAt`), `dir` (`asc`, `desc`; default `desc`), `q` (case-insensitive name search; LIKE wildcards are escaped), `folderId` (UUID of an owned folder). Unknown parameters return `400 VALIDATION_ERROR`. Response includes pagination `meta`. |
| GET | `/files/:id` | Returns the `FileDto` for one active file owned by the caller. `404 NOT_FOUND` for unknown, trashed or other users' files. |
| GET | `/files/:id/download` | Streams the file as an attachment with safe headers (`Content-Disposition`, `nosniff`, `Cache-Control: private, no-store`), a strong `ETag` from the stored checksum and `Accept-Ranges: bytes`. Supports `If-None-Match` (`304`) and a single byte `Range` (`206` or `416`). Missing physical objects return `404`. Records a `FILE_DOWNLOADED` activity entry. |
| GET | `/files/:id/preview` | Same streaming, ETag and Range behavior as download. Safe preview types are served `inline`; SVG and non-previewable types are served as attachments. |
| DELETE | `/files/:id` | Moves the file to Trash (`status: TRASHED`, `deletedAt` set). Trashed files still count toward storage. Idempotent for an already-trashed file. Returns the updated `FileDto`. |

`FileDto` fields: `id`, `name`, `mimeType`, `extension`, `category`, `size`, `checksum`, `status`, `createdAt`, `updatedAt`, `deletedAt`. Storage keys and physical paths are never exposed.

| Method | Path | Notes |
|---|---|---|
| PATCH | `/files/:id` | Body: `name`. Renames the file. Case-insensitive duplicate names in the same folder conflict with `409 FILE_NAME_CONFLICT`. Requires the `X-Expected-Updated-At` header. |
| PATCH | `/files/:id/move` | Body: `folderId` (UUID or null for the root). Moving between folders does not change total storage usage. |
| POST | `/files/:id/restore` | Restores a trashed file to its folder. |
| DELETE | `/files/:id/permanent` | Permanently deletes a trashed file and frees its bytes. |
| GET | `/files/recent` | Returns the caller's most recent files. Query: `limit` (1–100, default 10). |
| GET | `/files/search` | Like `GET /files` but `q` is required. |

### Folders

All folder routes require a valid access cookie and the user rate limit.

| Method | Path | Notes |
|---|---|---|
| POST | `/folders` | Body: `name`, `parentId` (UUID or null for root). `201` with `FolderDto`. |
| GET | `/folders` | Lists folders, paginated. Query: `page`, `pageSize`, `parentId`, `sort` (`name`, `createdAt`), `dir`. |
| GET | `/folders/:id` | Returns the `FolderDto` for one owned folder. `404 NOT_FOUND` for unknown or other users' folders. |
| GET | `/folders/:id/files` | Lists the active files inside a folder. Query: the file list query. |
| PATCH | `/folders/:id` | Body: `name`. `409 FILE_NAME_CONFLICT`. |
| DELETE | `/folders/:id` | Moves the folder, its subfolders and contained files to Trash. Idempotent for an already-trashed folder. |
| DELETE | `/folders/:id/permanent` | Permanently deletes a trashed folder and its contents. Frees the bytes of contained files. |

### Favorites

All favorite routes require a valid access cookie and the user rate limit.

| Method | Path | Notes |
|---|---|---|
| GET | `/favorites` | Lists the caller's favorite files, paginated. Query: the file list query. |
| POST | `/favorites/:fileId` | Adds a file to Favorites. `404 NOT_FOUND` for unknown, trashed or other users' files. |
| DELETE | `/favorites/:fileId` | Removes a favorite. `404 NOT_FOUND` for the same cases. |

### Trash

All trash routes require a valid access cookie and the user rate limit.

| Method | Path | Notes |
|---|---|---|
| GET | `/trash` | Lists trashed files, paginated. Query: `page`, `pageSize`, `category`, `sort`, `dir`. Response `meta.retentionDays` is the configured retention period. |
| POST | `/trash/:id/restore` | Restores a trashed file to its folder. `404 NOT_FOUND` for other users' files. |
| DELETE | `/trash/:id` | Permanently deletes a trashed file. Frees its bytes. |
| DELETE | `/trash` | Purges every trashed file after the retention period. Idempotent. |

### Plans

Plan routes are public.

| Method | Path | Notes |
|---|---|---|
| GET | `/plans` | Lists active plans, ordered by storage limit ascending. |
| GET | `/plans/:id` | Returns one plan by id. `404 NOT_FOUND` when unknown or inactive. |

### Subscriptions

All subscription routes require a valid access cookie and the user rate limit.

| Method | Path | Notes |
|---|---|---|
| GET | `/subscriptions/me` | Returns the caller's current subscription. |
| GET | `/subscriptions/history` | Returns the caller's subscription history, newest first. |
| POST | `/subscriptions/:id/cancel` | Cancels an active subscription ("do not renew"). Sets `cancelledAt`; the subscription stays `ACTIVE` until `endDate`. `404 NOT_FOUND` for another user's subscription, `409` when it is not active. |
| POST | `/subscriptions/checkout` | Creates a pending mock payment (checkout session, 15-minute expiry). Body: `planId`, `billingInterval` (`MONTHLY`/`YEARLY`), `paymentMethod` (`MOCK_CARD`/`MOCK_MPESA`, default `MOCK_CARD`). Requires `Idempotency-Key`. `201` with `PaymentDto`. Mock routes are mounted only when `MOCK_PAYMENTS_ENABLED=true`. |

### Payments

All payment routes require a valid access cookie and the user rate limit. Mock routes are mounted only when `MOCK_PAYMENTS_ENABLED=true` (and the API refuses to start in production with that flag set).

| Method | Path | Notes |
|---|---|---|
| POST | `/payments/mock/complete` | Completes a pending payment and activates the subscription. Body: `transactionReference`. Requires `Idempotency-Key`. Returns `{ payment, subscription }`. `410 PAYMENT_EXPIRED` for expired sessions. |
| POST | `/payments/mock/fail` | Marks a pending payment as `FAILED`. Body: `transactionReference`. |
| POST | `/payments/mock/cancel` | Marks a pending payment as `CANCELLED`. Body: `transactionReference`. |
| GET | `/payments` | Lists the caller's payments, paginated. |
| GET | `/payments/:id` | Returns one payment. `404 NOT_FOUND` for another user's payment. |

### Administration

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/admin/ping` | ADMIN role | Temporary role-check endpoint. Returns `{ ok: true, adminId }`. A `USER` token gets `403 FORBIDDEN`; no session gets `401 UNAUTHENTICATED`. |

## Cookies and CSRF

| Cookie | Flags | Path | Lifetime |
|---|---|---|---|
| `cv_access` | HttpOnly, SameSite=Lax, Secure in production | `/` | `ACCESS_TOKEN_EXPIRES_IN` (default 15 m) |
| `cv_refresh` | HttpOnly, SameSite=Strict, Secure in production | `/api/v1/auth` | `REFRESH_TOKEN_EXPIRES_IN` (default 7 d) |
| `cv_csrf` | readable by the browser, SameSite=Strict, Secure in production | `/` | same as refresh |

Every state-changing request (`POST`, `PATCH`, `PUT`, `DELETE`) must send
`X-CSRF-Token` equal to the signed `cv_csrf` cookie. When an `Origin` header is
present, it must equal `CLIENT_URL`. Failures return `403 CSRF_FAILURE`.

## Rate limiting

- Auth routes: 60 requests / 15 minutes / IP (`authRateLimiter`).
- Register and forgot-password: 10 requests / 15 minutes / IP
  (`sensitiveAuthRateLimiter`).
- Authenticated user routes (account, avatar and files): 300 requests /
  1 minute / user (`authenticatedRateLimiter`).
- Failed logins: 5 failures / 15 minutes per identifier and per IP
  independently; the next attempt returns `429 TOO_MANY_ATTEMPTS`. A successful
  login clears the identifier counter. The store is in-process (single-instance
  v1.0).

## Conventions in force

- Every response is either `{ success: true, message, data }` or
  `{ success: false, code, message, details? }`
  (types in `packages/shared/src/types/api.ts`).
- Unknown routes return `404` with `code: "NOT_FOUND"`.
- Unexpected failures return `500` with `code: "INTERNAL_ERROR"` and a generic
  message. Stack traces and internal details are logged, never returned.
- Validation failures become `400 VALIDATION_ERROR` with field-level `details`.
- Ownership failures for another user's resource return `404`, not `403`
  (AGENTS.md §6.16).
- The error-code catalog is `ERROR_CODE` in
  `packages/shared/src/constants/api.ts` (PRD §14.14).

## Automated verification

`npm test` runs the API integration and security suite with Vitest and
Supertest against an isolated `cloudvault_test` PostgreSQL database. The
suite applies migrations first, resets data between cases and covers
registration/verification, login, refresh rotation and reuse detection,
logout/logout-all, password change and recovery, CSRF, RBAC, brute-force and
endpoint rate limits, profile and sessions, email change and account deletion,
file upload validation, quota locking, listing, downloads/Range, Trash,
IDOR returns 404, avatars and local storage path-traversal protection (57
tests in total).

`node apps/api/scripts/verify-auth.mjs` is an optional smoke script against a
running development API.

## Not yet implemented

- Share, notification and admin management endpoints (Phases 7–8). Plan and
  subscription read/cancel/checkout endpoints and mock payments are implemented
  (Phase 6).

The Phase 4 web file browser is implemented: routes `/files`,
`/files/recent`, `/files/favorites` and `/files/trash`, the dashboard with
storage usage and recent files, and avatar settings.
