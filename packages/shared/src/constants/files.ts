/** File lifecycle status (PRD §13.1). */
export const FILE_STATUS = {
  ACTIVE: "ACTIVE",
  TRASHED: "TRASHED",
} as const;

export type FileStatus = (typeof FILE_STATUS)[keyof typeof FILE_STATUS];

/** File categories, derived from the validated MIME type at upload (PRD §7.2). */
export const FILE_CATEGORY = {
  DOCUMENTS: "DOCUMENTS",
  IMAGES: "IMAGES",
  VIDEOS: "VIDEOS",
  AUDIO: "AUDIO",
  ARCHIVES: "ARCHIVES",
  OTHERS: "OTHERS",
} as const;

export type FileCategory = (typeof FILE_CATEGORY)[keyof typeof FILE_CATEGORY];

export const FILE_CATEGORIES: readonly FileCategory[] = Object.values(FILE_CATEGORY);

/** Allowed extensions, case-insensitive (PRD §7.1). */
export const ALLOWED_FILE_EXTENSIONS: readonly string[] = [
  "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "md", "csv",
  "jpg", "jpeg", "png", "gif", "webp", "svg",
  "mp3", "wav", "ogg",
  "mp4", "webm", "mov",
  "zip", "rar", "7z", "tar", "gz",
];

/** Extensions rejected regardless of MIME signature (PRD §7.1). */
export const BLOCKED_FILE_EXTENSIONS: readonly string[] = [
  "exe", "bat", "cmd", "sh", "js", "mjs", "ts", "html", "htm", "php", "py",
  "rb", "jar", "app", "dll", "msi", "vbs",
];

/** MIME types rejected regardless of extension (PRD §7.1). */
export const BLOCKED_MIME_TYPES: readonly string[] = [
  "application/x-msdownload",
  "application/x-executable",
  "application/x-sh",
];

/** Upload limits (PRD §7.1). */
export const MAX_UPLOAD_FILES_PER_REQUEST = 10;
export const DEFAULT_MAX_FILE_SIZE_BYTES = 104_857_600;

/** Files older than this are removed from Trash (PRD §7.8). */
export const TRASH_RETENTION_DAYS = 30;

/** Maximum folder nesting depth (PRD §7.4). */
export const MAX_FOLDER_DEPTH = 20;

/** Maximum length of a file or folder display name (PRD §7.6). */
export const MAX_NAME_LENGTH = 255;

/** Default size of the recent-files list. */
export const DEFAULT_RECENT_FILES_LIMIT = 10;
export const MAX_RECENT_FILES_LIMIT = 50;
