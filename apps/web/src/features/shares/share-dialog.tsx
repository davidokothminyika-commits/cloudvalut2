import { useState } from "react";
import type { FileDto } from "@cloudvault/shared";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { useCreateShare } from "./shares-api";

interface ShareDialogProps {
  file: FileDto | null;
  onClose: () => void;
}

export function ShareDialog({ file, onClose }: ShareDialogProps) {
  const create = useCreateShare();
  const [password, setPassword] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [downloadLimit, setDownloadLimit] = useState("");
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (file === null) {
    return null;
  }

  const submit = async () => {
    setError(null);
    try {
      const input: {
        fileId: string;
        password?: string;
        expiresAt?: string;
        downloadLimit?: number;
      } = { fileId: file.id };
      if (password.trim() !== "") {
        input.password = password.trim();
      }
      if (expiresAt.trim() !== "") {
        input.expiresAt = new Date(expiresAt).toISOString();
      }
      if (downloadLimit.trim() !== "") {
        const n = Number(downloadLimit);
        if (Number.isFinite(n) && n > 0) {
          input.downloadLimit = Math.floor(n);
        }
      }
      const result = await create.mutateAsync(input);
      setResultUrl(result.url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create share link.");
    }
  };

  const copy = async () => {
    if (resultUrl === null) return;
    try {
      await navigator.clipboard.writeText(resultUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const close = () => {
    setPassword("");
    setExpiresAt("");
    setDownloadLimit("");
    setResultUrl(null);
    setError(null);
    onClose();
  };

  return (
    <Dialog open onClose={close} title={`Share ${file.name}`} size="md">
      {resultUrl !== null ? (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Share link created. Copy it now; the link token is shown only once.
          </p>
          <div className="flex gap-2">
            <input
              readOnly
              value={resultUrl}
              className="h-10 min-w-0 flex-1 rounded-md border border-border bg-surface px-3 text-sm"
            />
            <Button size="sm" onClick={() => void copy()}>
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={close}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <Field
            label="Password (optional)"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            hint="Leave blank for a public link."
          />
          <Field
            label="Expires at (optional)"
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />
          <Field
            label="Download limit (optional)"
            type="number"
            min={1}
            value={downloadLimit}
            onChange={(e) => setDownloadLimit(e.target.value)}
            hint="Maximum number of downloads."
          />
          {error !== null ? (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={close} disabled={create.isPending}>
              Cancel
            </Button>
            <Button onClick={() => void submit()} disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create link"}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}