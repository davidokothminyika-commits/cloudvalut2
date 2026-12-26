import { API_PREFIX, type FileDto } from "@cloudvault/shared";
import { Download } from "lucide-react";

import { Dialog } from "@/components/ui/dialog";
import {
  CATEGORY_LABELS,
  fileTypeLabel,
  formatBytes,
  formatDateTime,
  previewKindFor,
} from "../file-format";

interface FilePreviewDialogProps {
  file: FileDto | null;
  onClose: () => void;
}

/** File details and inline preview for supported types (PRD §7.5). */
export function FilePreviewDialog({ file, onClose }: FilePreviewDialogProps) {
  if (file === null) {
    return null;
  }

  const kind = previewKindFor(file.mimeType);
  const previewUrl = `${API_PREFIX}/files/${file.id}/preview`;
  const downloadUrl = `${API_PREFIX}/files/${file.id}/download`;

  return (
    <Dialog open onClose={onClose} title={file.name} size="lg">
      <div className="space-y-4">
        <div className="flex min-h-40 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-muted">
          {kind === "image" ? (
            <img
              src={previewUrl}
              alt={`Preview of ${file.name}`}
              className="max-h-[55vh] w-auto max-w-full object-contain"
            />
          ) : null}
          {kind === "video" ? (
            <video src={previewUrl} controls className="max-h-[55vh] w-full" preload="metadata">
              Your browser cannot play this video.
            </video>
          ) : null}
          {kind === "audio" ? (
            <div className="w-full p-4 sm:p-6">
              <p className="mb-3 break-words text-sm text-muted">{file.name}</p>
              <audio src={previewUrl} controls className="w-full">
                Your browser cannot play this audio.
              </audio>
            </div>
          ) : null}
          {kind === "pdf" ? (
            <iframe src={previewUrl} title={`Preview of ${file.name}`} className="h-[55vh] w-full" />
          ) : null}
          {kind === "none" ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm text-muted">
                Preview is not available for this file type. Download it to open it.
              </p>
            </div>
          ) : null}
        </div>

        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-xs text-muted">File type</dt>
            <dd className="break-words font-medium">
              {fileTypeLabel(file)} · {CATEGORY_LABELS[file.category]}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted">Size</dt>
            <dd className="font-medium">{formatBytes(file.size)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted">Uploaded</dt>
            <dd className="font-medium">{formatDateTime(file.createdAt)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted">Last modified</dt>
            <dd className="font-medium">{formatDateTime(file.updatedAt)}</dd>
          </div>
        </dl>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <a
            href={downloadUrl}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-primary-hover sm:h-10 sm:w-auto"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Download
          </a>
        </div>
      </div>
    </Dialog>
  );
}
