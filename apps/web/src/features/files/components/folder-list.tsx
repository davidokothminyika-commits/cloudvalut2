import { Folder as FolderIcon, FolderOpen, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import type { FolderDto } from "@cloudvault/shared";

import { FileMenu, type FileMenuEntry } from "./file-menu";

interface FolderListProps {
  folders: FolderDto[];
  onOpen: (folder: FolderDto) => void;
  onRename: (folder: FolderDto) => void;
  onDelete: (folder: FolderDto) => void;
}

/** Folder rows with open, rename and trash actions. */
export function FolderList({ folders, onOpen, onRename, onDelete }: FolderListProps) {
  if (folders.length === 0) {
    return null;
  }

  return (
    <ul className="divide-y divide-border">
      {folders.map((folder) => {
        const entries: FileMenuEntry[] = [
          { label: "Open", icon: FolderOpen, onClick: () => onOpen(folder) },
          { label: "Rename", icon: Pencil, onClick: () => onRename(folder) },
          { label: "", divider: true, onClick: () => undefined },
          { label: "Move to Trash", icon: Trash2, danger: true, onClick: () => onDelete(folder) },
        ];
        return (
          <li
            key={folder.id}
            className="flex flex-col gap-1 px-3 py-2 sm:flex-row sm:items-center sm:gap-4"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <FolderIcon className="h-5 w-5 shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate text-sm font-medium">{folder.name}</span>
            </div>
            <span className="hidden text-xs text-muted sm:block">Folder</span>
            <div className="flex items-center gap-1 sm:ml-auto sm:justify-end">
              <FileMenu
                trigger={<MoreHorizontal className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />}
                entries={entries}
                label={`Actions for ${folder.name}`}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
