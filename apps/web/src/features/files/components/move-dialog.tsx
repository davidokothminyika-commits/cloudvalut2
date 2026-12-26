import type { FileDto, FolderDto } from "@cloudvault/shared";
import { ChevronRight, Folder, FolderInput } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ApiRequestError } from "@/lib/api-client";
import { useFolders, useMoveFile } from "../files-api";

interface MoveFileDialogProps {
  file: FileDto | null;
  onClose: () => void;
  onMoved: (message: string) => void;
}

interface TrailEntry {
  id: string | null;
  name: string;
}

/** Folder picker that lets the user browse and choose a destination folder. */
export function MoveFileDialog({ file, onClose, onMoved }: MoveFileDialogProps) {
  const [trail, setTrail] = useState<TrailEntry[]>([{ id: null, name: "Root" }]);
  const [error, setError] = useState<string | null>(null);
  const current = trail[trail.length - 1]!;

  const foldersQuery = useFolders(current.id);
  const move = useMoveFile();

  useEffect(() => {
    if (file !== null) {
      setTrail([{ id: null, name: "Root" }]);
      setError(null);
    }
  }, [file]);

  if (file === null) {
    return null;
  }

  const alreadyHere = file.folderId === current.id;
  const children = foldersQuery.data?.data ?? [];

  const openFolder = (folder: FolderDto) => {
    setTrail((previous) => [...previous, { id: folder.id, name: folder.name }]);
  };

  const moveHere = async () => {
    setError(null);
    try {
      await move.mutateAsync({ file, folderId: current.id });
      onMoved(`Moved "${file.name}"`);
      onClose();
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError
          ? caught.message
          : caught instanceof Error
            ? caught.message
            : "Could not move the file. Try again.",
      );
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Move "${file.name}"`}
      description="Choose the folder to move this file into."
      size="md"
    >
      <div className="space-y-4">
        <nav aria-label="Destination path" className="flex flex-wrap items-center gap-1 text-sm">
          {trail.map((entry, index) => (
            <span key={`${entry.id ?? "root"}-${index}`} className="flex items-center gap-1">
              {index > 0 ? (
                <ChevronRight className="h-4 w-4 text-muted" strokeWidth={1.75} aria-hidden="true" />
              ) : null}
              <button
                type="button"
                onClick={() => setTrail((previous) => previous.slice(0, index + 1))}
                className="min-h-11 rounded px-2 text-left font-medium text-primary hover:underline sm:min-h-0"
                aria-current={index === trail.length - 1 ? "location" : undefined}
              >
                {entry.name}
              </button>
            </span>
          ))}
        </nav>

        <div className="max-h-64 overflow-y-auto rounded-md border border-border">
          {foldersQuery.isPending ? (
            <p role="status" className="p-4 text-sm text-muted">
              Loading folders…
            </p>
          ) : null}
          {foldersQuery.isError ? (
            <div role="alert" className="p-4 text-sm text-danger">
              Could not load folders.
            </div>
          ) : null}
          {foldersQuery.isSuccess && children.length === 0 ? (
            <p className="p-4 text-sm text-muted">No folders inside this location.</p>
          ) : null}
          {children.length > 0 ? (
            <ul className="divide-y divide-border">
              {children.map((folder) => (
                <li key={folder.id}>
                  <button
                    type="button"
                    onClick={() => openFolder(folder)}
                    className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-surface-hover"
                  >
                    <Folder className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        {error !== null ? (
          <p role="alert" className="break-words text-sm text-danger">
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button
            onClick={() => void moveHere()}
            disabled={alreadyHere || move.isPending}
            className="w-full sm:w-auto"
          >
            <FolderInput className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            {move.isPending ? "Moving…" : alreadyHere ? "Already in this folder" : "Move here"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
