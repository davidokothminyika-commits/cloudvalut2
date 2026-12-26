import { z } from "zod";

import {
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from "../constants/api.js";
import {
  DEFAULT_RECENT_FILES_LIMIT,
  MAX_NAME_LENGTH,
  MAX_RECENT_FILES_LIMIT,
} from "../constants/files.js";

const fileCategorySchema = z.enum([
  "DOCUMENTS",
  "IMAGES",
  "VIDEOS",
  "AUDIO",
  "ARCHIVES",
  "OTHERS",
]);

const fileSortSchema = z.enum(["name", "createdAt", "size", "mimeType"]);
const trashSortSchema = z.enum(["name", "deletedAt", "size", "mimeType"]);
const sortDirectionSchema = z.enum(["asc", "desc"]);

const pageSchema = z.coerce.number().int().min(1).default(DEFAULT_PAGE);
const pageSizeSchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(MAX_PAGE_SIZE)
  .default(DEFAULT_PAGE_SIZE);

/** `folderId=root` selects files whose folderId is null (PRD §7.7). */
const folderFilterSchema = z.union([z.literal("root"), z.string().uuid("folderId must be a UUID or root")]);

/**
 * Display names are normalised to Unicode NFC and must satisfy PRD §7.6:
 * 1-255 characters, no path separators, no control or null characters, not
 * "." or "..", and not only whitespace.
 */
function safeNameSchema(label: string) {
  return z
    .string()
    .transform((value) => value.normalize("NFC"))
    .refine((value) => value.length > 0 && value.length <= MAX_NAME_LENGTH, {
      message: `${label} must be 1-${MAX_NAME_LENGTH} characters`,
    })
    .refine((value) => value.trim().length > 0, {
      message: `${label} cannot be only spaces`,
    })
    .refine((value) => value !== "." && value !== "..", {
      message: `${label} is not valid`,
    })
    .refine(
      (value) =>
        Array.from(value).every((character) => {
          const code = character.codePointAt(0) ?? 0;
          return (
            code > 0x1f &&
            code !== 0x7f &&
            character !== "/" &&
            character !== "\\"
          );
        }),
      { message: `${label} cannot contain /, \\ or control characters` },
    );
}

export const fileNameSchema = safeNameSchema("File name");
export const folderNameSchema = safeNameSchema("Folder name");

/** Body of POST /files when multipart form fields carry the target folder. */
export const uploadFilesBodySchema = z
  .object({
    folderId: z.string().uuid("folderId must be a UUID").optional(),
  })
  .strict();

export type UploadFilesBody = z.infer<typeof uploadFilesBodySchema>;

/**
 * Listing query for active files (PRD §7.3). Unknown parameters or values are
 * rejected with 400 VALIDATION_ERROR instead of being silently ignored.
 */
export const listFilesQuerySchema = z
  .object({
    page: pageSchema,
    pageSize: pageSizeSchema,
    category: fileCategorySchema.optional(),
    favorite: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    sort: fileSortSchema.default("createdAt"),
    dir: sortDirectionSchema.default("desc"),
    q: z.string().trim().min(1, "Search text is required").max(255).optional(),
    folderId: folderFilterSchema.optional(),
  })
  .strict();

export type ListFilesQuery = z.infer<typeof listFilesQuerySchema>;

/** Query for GET /files/recent (PRD §14.4). */
export const recentFilesQuerySchema = z
  .object({
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_RECENT_FILES_LIMIT)
      .default(DEFAULT_RECENT_FILES_LIMIT),
  })
  .strict();

export type RecentFilesQuery = z.infer<typeof recentFilesQuerySchema>;

/** Query for GET /files/search: like listing but search text is required. */
export const searchFilesQuerySchema = z
  .object({
    page: pageSchema,
    pageSize: pageSizeSchema,
    category: fileCategorySchema.optional(),
    sort: fileSortSchema.default("createdAt"),
    dir: sortDirectionSchema.default("desc"),
    q: z.string().trim().min(1, "Search text is required").max(255),
    folderId: folderFilterSchema.optional(),
  })
  .strict();

export type SearchFilesQuery = z.infer<typeof searchFilesQuerySchema>;

export const fileIdParamsSchema = z.object({
  id: z.string().uuid("Invalid file id"),
});

export type FileIdParams = z.infer<typeof fileIdParamsSchema>;

/** Body for PATCH /files/:id (rename, PRD §7.6). */
export const updateFileSchema = z
  .object({
    name: fileNameSchema,
  })
  .strict();

export type UpdateFileInput = z.infer<typeof updateFileSchema>;

/** Body for PATCH /files/:id/move (PRD §7.7). null moves the file to root. */
export const moveFileSchema = z
  .object({
    folderId: z.string().uuid("folderId must be a UUID").nullable(),
  })
  .strict();

export type MoveFileInput = z.infer<typeof moveFileSchema>;

/** Query for GET /folders. */
export const listFoldersQuerySchema = z
  .object({
    page: pageSchema,
    pageSize: pageSizeSchema,
    parentId: folderFilterSchema.optional(),
    sort: z.enum(["name", "createdAt"]).default("name"),
    dir: sortDirectionSchema.default("asc"),
  })
  .strict();

export type ListFoldersQuery = z.infer<typeof listFoldersQuerySchema>;

export const folderIdParamsSchema = z.object({
  id: z.string().uuid("Invalid folder id"),
});

export type FolderIdParams = z.infer<typeof folderIdParamsSchema>;

/** Body for POST /folders. parentId omitted or null creates a root folder. */
export const createFolderSchema = z
  .object({
    name: folderNameSchema,
    parentId: z.string().uuid("parentId must be a UUID").nullable().optional(),
  })
  .strict();

export type CreateFolderInput = z.infer<typeof createFolderSchema>;

/** Body for PATCH /folders/:id (rename only; folder moves are out of scope). */
export const renameFolderSchema = z
  .object({
    name: folderNameSchema,
  })
  .strict();

export type RenameFolderInput = z.infer<typeof renameFolderSchema>;

/** Query for GET /folders/:id/files. The folder comes from the path. */
export const folderFilesQuerySchema = z
  .object({
    page: pageSchema,
    pageSize: pageSizeSchema,
    category: fileCategorySchema.optional(),
    favorite: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    sort: fileSortSchema.default("createdAt"),
    dir: sortDirectionSchema.default("desc"),
    q: z.string().trim().min(1, "Search text is required").max(255).optional(),
  })
  .strict();

export type FolderFilesQuery = z.infer<typeof folderFilesQuerySchema>;

/** Query for GET /favorites. */
export const listFavoritesQuerySchema = z
  .object({
    page: pageSchema,
    pageSize: pageSizeSchema,
    category: fileCategorySchema.optional(),
    sort: fileSortSchema.default("createdAt"),
    dir: sortDirectionSchema.default("desc"),
    q: z.string().trim().min(1, "Search text is required").max(255).optional(),
  })
  .strict();

export type ListFavoritesQuery = z.infer<typeof listFavoritesQuerySchema>;

export const favoriteFileParamsSchema = z.object({
  fileId: z.string().uuid("Invalid file id"),
});

/** Query for GET /trash. */
export const listTrashQuerySchema = z
  .object({
    page: pageSchema,
    pageSize: pageSizeSchema,
    category: fileCategorySchema.optional(),
    sort: trashSortSchema.default("deletedAt"),
    dir: sortDirectionSchema.default("desc"),
  })
  .strict();

export type ListTrashQuery = z.infer<typeof listTrashQuerySchema>;
