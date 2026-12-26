-- Partial unique indexes required by PRD §13.4.
-- Prisma cannot express partial indexes in the schema, so they are maintained
-- here. Keep docs/database.md in sync when these change.

-- One ACTIVE subscription per user.
CREATE UNIQUE INDEX "subscriptions_active_user_unique"
  ON "subscriptions" ("userId")
  WHERE "status" = 'ACTIVE';

-- One ACTIVE file per name within a folder for a user (case-insensitive).
-- Root files (folderId IS NULL) are checked by the service layer because
-- PostgreSQL treats NULLs as distinct in unique indexes.
CREATE UNIQUE INDEX "files_active_name_unique"
  ON "files" ("userId", "folderId", lower("originalName"))
  WHERE "status" = 'ACTIVE';

-- One live folder per name within a parent for a user (case-insensitive).
CREATE UNIQUE INDEX "folders_live_name_unique"
  ON "folders" ("userId", "parentId", lower("name"))
  WHERE "deletedAt" IS NULL;
