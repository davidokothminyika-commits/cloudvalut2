# CloudVault Database

PostgreSQL via Prisma 6. Schema: `apps/api/prisma/schema.prisma`.
Migrations: `apps/api/prisma/migrations`.

## Current state (Phase 2 schema, migrations applied)

The full PRD §13 schema is defined in `schema.prisma`. Four migrations exist
and are applied to the development database:

1. `20261225120000_init` — baseline `UserRole`/`UserStatus` enums and `users`.
2. `20261225140000_auth_schema` — remaining PRD §13 enums, all other tables,
   indexes and foreign keys. Also adds `users.authVersion` (default 0) and
   `users.usernameChangedAt`.
3. `20261225150000_partial_indexes` — partial unique indexes Prisma cannot
   express.
4. `20261226082515_email_change_tokens` — `email_change_tokens` table for
   pending email changes (PRD §5.4).

The API test runner applies migrations to a separate `cloudvault_test`
database. The admin seed is idempotent and has run against the development
database.

## Models

| Model | Table | Key points |
|---|---|---|
| `User` | `users` | UUID id, unique lowercase `username` and `email`, `passwordHash`, `role`, `status`, `storageUsedBytes` BIGINT, `authVersion`, `emailVerifiedAt`, `usernameChangedAt`, `deletedAt`. Indexes on `status`, `createdAt`. |
| `Profile` | `profiles` | One-to-one with `User`, `avatarStorageKey`, `bio` (500). |
| `RefreshToken` | `refresh_tokens` | Hashed opaque token (unique), `familyId`, `expiresAt`, `revokedAt`. Indexes on `userId`, `familyId`, `expiresAt`. |
| `EmailVerificationToken` | `email_verification_tokens` | Hashed token (unique), `expiresAt`, `consumedAt`. |
| `PasswordResetToken` | `password_reset_tokens` | Hashed token (unique), `expiresAt`, `consumedAt`. |
| `EmailChangeToken` | `email_change_tokens` | Pending `newEmail`, hashed token (unique), `expiresAt` (24 h), `consumedAt`, `userId`. The new address is written to `User.email` only after confirmation. |
| `Folder` | `folders` | Self-relation via `parentId` (SET NULL), `depth`, soft delete `deletedAt`. |
| `File` | `files` | `originalName`, server-generated `storageName`/`storageKey` (unique), `mimeType`, `extension`, `category`, `size` BIGINT, `checksum`, `status` (ACTIVE/TRASHED), `deletedAt`. Indexes on `(userId,status,createdAt)`, `(userId,folderId,status)`, `deletedAt`. |
| `Favorite` | `favorites` | Unique `(userId, fileId)`. |
| `Plan` | `plans` | Unique `slug`, `storageLimitBytes` BIGINT, `monthlyPrice`/`yearlyPrice` `Decimal(12,2)`, `currency` KES, `isActive`. |
| `Subscription` | `subscriptions` | `status`, `billingInterval`, `startDate`, `endDate`, `cancelledAt`. Plan FK is RESTRICT. Indexes on `(userId,status)`, `(status,endDate)`. |
| `Payment` | `payments` | Unique `transactionReference`, `amount` `Decimal(12,2)`, `currency`, `provider`, `status`, `paymentMethod`, `metadata`, `expiresAt`. User FK is RESTRICT; subscription FK is SET NULL. |
| `ShareLink` | `share_links` | Unique `tokenHash`, optional `passwordHash`, `expiresAt`, `downloadLimit`, `downloadCount`, `isActive`. |
| `ShareAccessLog` | `share_access_logs` | `action`, hashed IP and user-agent, `createdAt`. |
| `ActivityLog` | `activity_logs` | `action`, `entityType`, `entityId`, `metadata`. |
| `AdminAuditLog` | `admin_audit_logs` | Admin actor, action, entity, `before`/`after`. |
| `Notification` | `notifications` | `type`, `title`, `message`, `isRead`. Index `(userId,isRead,createdAt)`. |
| `IdempotencyKey` | `idempotency_keys` | Unique `key`, `userId`, `requestHash`, `responseBody`, `statusCode`, `expiresAt`. |

## Constraints and invariants

- Cascade rules from PRD §13.5: `User` cascades to profile, tokens, files,
  folders, favorites, notifications, activity logs and admin audit logs;
  `User -> Payment` is RESTRICT; `Plan -> Subscription` is RESTRICT;
  `File -> Favorite/ShareLink` cascade; `Folder -> File` and
  `Subscription -> Payment` are SET NULL.
- Partial unique indexes (migration `20261225150000_partial_indexes`):
  - one ACTIVE subscription per user;
  - one ACTIVE file per `(userId, folderId, lower(originalName))`;
  - one live folder per `(userId, parentId, lower(name))`.
  PostgreSQL treats NULLs as distinct, so root-level duplicate names are
  enforced in the service layer.
- Case-insensitive uniqueness for users is enforced by lowercasing email and
  username on write plus unique indexes.
- `User.storageUsedBytes` is maintained only inside transactions that take a
  row lock on the user (PRD §7.1).
- Account deletion keeps the `User` row with status `DELETED` until the
  30-day purge job. Payment rows are moved to a tombstone user
  (`00000000-0000-0000-0000-000000000001`) in the same transaction because the
  `Payment.userId` foreign key is RESTRICT.

## Rules that apply when the schema is extended

- UUID identifiers; BIGINT file sizes; `Decimal(12,2)` monetary values; UTC.
- Do not edit applied migration history. Create a new migration and update this
  document.
