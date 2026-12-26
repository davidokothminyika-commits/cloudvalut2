import { RotateCcw, Trash2 } from "lucide-react";
import type { TrashedFileDto } from "@cloudvault/shared";

import { FileIcon } from "./file-icon";
import { FileMenu, type FileMenuEntry } from "./file-menu";
import { formatBytes, formatDate } from "../file-format";

interface TrashFileListProps {
  files: TrashedFileDto[];
  onRestore: (file: TrashedFileDto) => void;
  onDelete: (file: TrashedFileDto) => void;
}

/** Trashed file rows with restore and permanent delete actions (PRD §7.9). */
export function TrashFileList({ files, onRestore, onDelete }: TrashFileListProps) {
  if (files.length === 0) {
    return null;
  }

  return (
    <ul className="divide-y divide-border">
      {files.map((file) => {
        const entries: FileMenuEntry[] = [
          { label: "Restore", icon: RotateCcw, onClick: () => onRestore(file) },
          { label: "", divider: true, onClick: () => undefined },
          { label: "Delete permanently", icon: Trash2, danger: true, onClick: () => onDelete(file) },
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
              {formatBytes(file.size)} · Deleted {formatDate(file.deletedAt ?? file.updatedAt)}
            </span>
            <span className="text-xs text-muted sm:ml-auto">
              {file.daysRemaining} day{file.daysRemaining === 1 ? "" : "s"} left
            </span>
            <div className="flex items-center gap-1 sm:justify-end">
              <FileMenu
                trigger={<RotateCcw className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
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
