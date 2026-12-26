import { MAX_UPLOAD_FILES_PER_REQUEST } from "@cloudvault/shared";
import { UploadCloud, X } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ApiRequestError } from "@/lib/api-client";
import { formatBytes, withKeepBothName } from "../file-format";
import { useUploadFiles } from "../files-api";

interface UploadEntry {
  id: string;
  file: File;
  originalName: string;
}

interface UploadDialogProps {
  folderId: string | null;
  locationLabel: string;
  onClose: () => void;
  onUploaded: (message: string) => void;
}

/**
 * Upload dialog with drag-and-drop, per-request progress and the "keep both"
 * resolution required on a name conflict (PRD §7.1, §16.11).
 */
export function UploadDialog({
  folderId,
  locationLabel,
  onClose,
  onUploaded,
}: UploadDialogProps) {
  const [entries, setEntries] = useState<UploadEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadFiles();

  const busy = upload.isPending;

  const addFiles = (incoming: File[]) => {
    if (incoming.length === 0) {
      return;
    }
    setError(null);
    setConflict(false);
    setAttempt(0);
    if (entries.length + incoming.length > MAX_UPLOAD_FILES_PER_REQUEST) {
      setError(`You can upload up to ${MAX_UPLOAD_FILES_PER_REQUEST} files at a time.`);
      return;
    }
    setEntries((previous) => [
      ...previous,
      ...incoming.map((file) => ({
        id: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
        file,
        originalName: file.name,
      })),
    ]);
  };

  const removeEntry = (id: string) => {
    setEntries((previous) => previous.filter((entry) => entry.id !== id));
    setConflict(false);
    setAttempt(0);
  };

  const submit = async (nextAttempt: number) => {
    if (entries.length === 0) {
      setError("Choose at least one file to upload.");
      return;
    }
    setError(null);
    setConflict(false);
    setProgress(0);
    const files = entries.map((entry) => ({
      file: entry.file,
      name: nextAttempt > 0 ? withKeepBothName(entry.originalName, nextAttempt) : entry.originalName,
    }));

    try {
      const created = await upload.mutateAsync({
        files,
        folderId,
        onProgress: setProgress,
      });
      onUploaded(
        created.length === 1 ? `Uploaded "${created[0]!.name}"` : `Uploaded ${created.length} files`,
      );
      onClose();
    } catch (caught) {
      setProgress(null);
      if (caught instanceof ApiRequestError) {
        setError(caught.message);
        if (caught.code === "FILE_NAME_CONFLICT") {
          setConflict(true);
          setAttempt(nextAttempt);
        }
      } else {
        setError(caught instanceof Error ? caught.message : "The upload failed. Try again.");
      }
    }
  };

  const resolvedName = (entry: UploadEntry) =>
    attempt > 0 ? withKeepBothName(entry.originalName, attempt) : entry.originalName;

  return (
    <Dialog
      open
      onClose={() => {
        if (!busy) {
          onClose();
        }
      }}
      title="Upload files"
      description={`Uploading to ${locationLabel}.`}
    >
      <div className="space-y-4">
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            addFiles(Array.from(event.dataTransfer.files));
          }}
          className={[
            "flex flex-col items-center rounded-lg border border-dashed px-4 py-6 text-center transition-colors duration-150",
            dragging ? "border-primary bg-primary-subtle" : "border-border-strong bg-surface-muted",
          ].join(" ")}
        >
          <UploadCloud className="h-8 w-8 text-muted" strokeWidth={1.5} aria-hidden="true" />
          <p className="mt-2 text-sm text-muted">Drag and drop files here, or</p>
          <Button
            variant="secondary"
            className="mt-3 w-full sm:w-auto"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            Choose files
          </Button>
          <input
            ref={inputRef}
            type="file"
            multiple
            className="hidden"
            aria-label="Choose files to upload"
            onChange={(event) => {
              if (event.target.files !== null) {
                addFiles(Array.from(event.target.files));
              }
              event.target.value = "";
            }}
          />
          <p className="mt-3 text-xs text-muted">
            Up to {MAX_UPLOAD_FILES_PER_REQUEST} files per upload. Allowed types include documents,
            images, audio, video and archives. Disallowed or unsafe files are rejected.
          </p>
        </div>

        {entries.length > 0 ? (
          <ul className="max-h-48 divide-y divide-border overflow-y-auto rounded-md border border-border">
            {entries.map((entry) => (
              <li key={entry.id} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium" title={resolvedName(entry)}>
                    {resolvedName(entry)}
                  </p>
                  <p className="text-xs text-muted">{formatBytes(entry.file.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeEntry(entry.id)}
                  disabled={busy}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-surface-muted hover:text-text disabled:opacity-50 sm:h-9 sm:w-9"
                  aria-label={`Remove ${entry.originalName} from the upload list`}
                >
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {progress !== null ? (
          <div>
            <div className="mb-1 flex items-center justify-between text-xs text-muted">
              <span role="status">Uploading…</span>
              <span>{progress}%</span>
            </div>
            <div
              role="progressbar"
              aria-label="Upload progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="h-2 overflow-hidden rounded-full bg-surface-muted"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-150 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : null}

        {error !== null ? (
          <div role="alert" className="rounded-md border border-danger/40 bg-danger-subtle px-3 py-2">
            <p className="break-words text-sm text-danger">{error}</p>
            {conflict ? (
              <p className="mt-1 text-xs text-muted">
                A file with the same name already exists here. Choose Keep both to upload it as{" "}
                {entries.length === 1
                  ? `"${withKeepBothName(entries[0]!.originalName, attempt + 1)}"`
                  : `"name (${attempt + 1}).ext"`}
                .
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy} className="w-full sm:w-auto">
            Cancel
          </Button>
          {conflict ? (
            <Button
              onClick={() => void submit(attempt + 1)}
              disabled={busy}
              className="w-full sm:w-auto"
            >
              {busy ? "Uploading…" : "Keep both"}
            </Button>
          ) : (
            <Button
              onClick={() => void submit(0)}
              disabled={busy || entries.length === 0}
              className="w-full sm:w-auto"
            >
              {busy
                ? "Uploading…"
                : `Upload ${entries.length} file${entries.length === 1 ? "" : "s"}`}
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
