import { Download, Eye, FolderInput, MoreHorizontal, Pencil, Share2, Star, Trash2 } from "lucide-react";
import type { FileDto } from "@cloudvault/shared";

import { FileIcon } from "./file-icon";
import { FileMenu, type FileMenuEntry } from "./file-menu";
import { CATEGORY_LABELS, formatBytes, formatDate } from "../file-format";

interface ActiveFileListProps {
  files: FileDto[];
  onPreview: (file: FileDto) => void;
  onDownload: (file: FileDto) => void;
  onRename: (file: FileDto) => void;
  onMove: (file: FileDto) => void;
  onTrash: (file: FileDto) => void;
  onToggleFavorite: (file: FileDto) => void;
  onShare?: (file: FileDto) => void;
}

/** File rows with per-row favorite and actions menus (PRD §7.x). */
export function ActiveFileList({
  files,
  onPreview,
  onDownload,
  onRename,
  onMove,
  onTrash,
  onToggleFavorite,
  onShare,
}: ActiveFileListProps) {
  if (files.length === 0) {
    return null;
  }

  return (
    <ul className="divide-y divide-border">
      {files.map((file) => {
        const entries: FileMenuEntry[] = [
          { label: "Preview", icon: Eye, onClick: () => onPreview(file) },
          { label: "Download", icon: Download, onClick: () => onDownload(file) },
          ...(onShare !== undefined
            ? [{ label: "Share", icon: Share2, onClick: () => onShare(file) }]
            : []),
          { label: "Rename", icon: Pencil, onClick: () => onRename(file) },
          { label: "Move to", icon: FolderInput, onClick: () => onMove(file) },
          { label: "", divider: true, onClick: () => undefined },
          { label: "Move to Trash", icon: Trash2, danger: true, onClick: () => onTrash(file) },
        ];
        return (
          <li
            key={file.id}
            className="flex flex-col gap-1 px-3 py-2 sm:flex-row sm:items-center sm:gap-4"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <FileIcon category={file.category} />
              <span className="truncate text-sm font-medium">{file.name}</span>
            </div>
            <span className="hidden text-xs text-muted sm:block">
              {CATEGORY_LABELS[file.category]} · {formatBytes(file.size)} · {formatDate(file.updatedAt)}
            </span>
            <div className="flex items-center gap-1 sm:ml-auto sm:justify-end">
              <button
                type="button"
                onClick={() => onToggleFavorite(file)}
                aria-label={file.favorite ? `Remove ${file.name} from favorites` : `Add ${file.name} to favorites`}
                className="flex h-11 w-11 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-surface-muted hover:text-primary sm:h-9 sm:w-9"
              >
                <Star
                  className={file.favorite ? "h-5 w-5 fill-current text-primary" : "h-5 w-5"}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>
              <FileMenu
                trigger={<MoreHorizontal className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
                entries={entries}
                label={`Actions for ${file.name}`}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
