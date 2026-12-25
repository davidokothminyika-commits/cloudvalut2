# CloudVault Database

PostgreSQL 16 via Prisma 6. Schema: `apps/api/prisma/schema.prisma`.
Migrations: `apps/api/prisma/migrations`.

## Current state (Phase 1)

Only the baseline `User` model and its enums exist:

- `UserRole`: `USER` | `ADMIN`
- `UserStatus`: `PENDING_VERIFICATION` | `ACTIVE` | `SUSPENDED` | `DELETED`
- `users`: UUID primary key, unique `username` and `email` (stored lowercase),
  `storageUsedBytes` BIGINT default 0, `role`, `status`, `emailVerifiedAt`,
  timestamps, nullable `deletedAt`. Indexes on `status` and `createdAt`.

Migration `20261225120000_init` was generated offline with
`prisma migrate diff --from-empty --to-schema-datamodel`. **It has not been
applied**: no PostgreSQL server is available in this environment.

All other models in PRD §13 (RefreshToken, EmailVerificationToken,
PasswordResetToken, Profile, File, Folder, Favorite, Plan, Subscription,
Payment, ShareLink, ShareAccessLog, ActivityLog, AdminAuditLog, Notification,
IdempotencyKey) are **not yet implemented**. They are added in Phase 2.

## Rules that apply when Phase 2 lands

- UUID identifiers; BIGINT file sizes; `Decimal(12,2)` monetary values; UTC.
- Case-insensitive uniqueness is enforced by normalising to lowercase on write
  plus unique indexes.
- Partial unique indexes required by PRD §13.4 (active subscription per user,
  active file name per folder, live folder name per parent) are created by a
  dedicated migration.
- Cascade rules from PRD §13.5 must be set explicitly in the Prisma schema.
- `User.storageUsedBytes` is maintained only inside transactions that take a
  row lock on the user (PRD §7.1).
