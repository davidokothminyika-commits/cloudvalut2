import type { FileCategory, FileStatus } from "../constants/files.js";

/** File metadata returned to clients. Internal storage keys are never included. */
export interface FileDto {
  id: string;
  name: string;
  folderId: string | null;
  mimeType: string;
  extension: string;
  category: FileCategory;
  size: number;
  checksum: string;
  status: FileStatus;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/** Trash entries include the days left before the retention purge (PRD §7.9). */
export interface TrashedFileDto extends FileDto {
  daysRemaining: number;
}

/** Folder metadata returned to clients (PRD §13.1). */
export interface FolderDto {
  id: string;
  name: string;
  parentId: string | null;
  depth: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/** Result of permanently deleting files or emptying Trash. */
export interface TrashPurgeResult {
  deletedCount: number;
  freedBytes: number;
  failedCount: number;
}

/** Storage usage derived from the backend (PRD §6.2, §9.5). */
export interface StorageUsageDto {
  usedBytes: number;
  limitBytes: number;
  availableBytes: number;
  overQuota: boolean;
}
