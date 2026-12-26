import type { FileCategory, FileDto } from "@cloudvault/shared";
import {
  Archive,
  File as FileIconBase,
  FileText,
  Image as ImageIcon,
  Music,
  Video,
  type LucideIcon,
} from "lucide-react";

export const CATEGORY_LABELS: Record<FileCategory, string> = {
  DOCUMENTS: "Documents",
  IMAGES: "Images",
  VIDEOS: "Videos",
  AUDIO: "Audio",
  ARCHIVES: "Archives",
  OTHERS: "Other files",
};

export const CATEGORY_ORDER: readonly FileCategory[] = [
  "DOCUMENTS",
  "IMAGES",
  "VIDEOS",
  "AUDIO",
  "ARCHIVES",
  "OTHERS",
];

export const CATEGORY_ICONS: Record<FileCategory, LucideIcon> = {
  DOCUMENTS: FileText,
  IMAGES: ImageIcon,
  VIDEOS: Video,
  AUDIO: Music,
  ARCHIVES: Archive,
  OTHERS: FileIconBase,
};

export function isFileCategory(value: string | null): value is FileCategory {
  return value !== null && (CATEGORY_ORDER as readonly string[]).includes(value);
}

/** Human-readable byte size with one decimal for KB and above. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "0 B";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const rounded = value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1);
  return `${rounded} ${units[unitIndex]}`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export type PreviewKind = "image" | "video" | "audio" | "pdf" | "none";

/** Only the safe preview types from PRD §7.5 are rendered inline. */
export function previewKindFor(mimeType: string): PreviewKind {
  if (["image/jpeg", "image/png", "image/gif", "image/webp"].includes(mimeType)) {
    return "image";
  }
  if (["video/mp4", "video/webm", "video/quicktime"].includes(mimeType)) {
    return "video";
  }
  if (mimeType.startsWith("audio/")) {
    return "audio";
  }
  if (mimeType === "application/pdf") {
    return "pdf";
  }
  return "none";
}

export function fileTypeLabel(file: Pick<FileDto, "extension" | "mimeType">): string {
  const extension = file.extension.trim();
  if (extension.length > 0) {
    return extension.toUpperCase();
  }
  return file.mimeType;
}

/** Suffix used by "keep both" on upload conflicts: name (1).ext, name (2).ext. */
export function withKeepBothName(originalName: string, attempt: number): string {
  const lastDot = originalName.lastIndexOf(".");
  const hasExtension = lastDot > 0 && lastDot < originalName.length - 1;
  const base = hasExtension ? originalName.slice(0, lastDot) : originalName;
  const extension = hasExtension ? originalName.slice(lastDot) : "";
  return `${base} (${attempt})${extension}`;
}
