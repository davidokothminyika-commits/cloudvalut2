import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ApiRequestError } from "@/lib/api-client";

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  pendingLabel?: string;
  onConfirm: () => Promise<void>;
}

/** Confirmation dialog for destructive actions (PRD §16.7). */
export function ConfirmDialog({
  open,
  onClose,
  title,
  description,
  confirmLabel,
  pendingLabel = "Working…",
  onConfirm,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onClose();
    } catch (caught) {
      if (caught instanceof ApiRequestError) {
        setError(caught.message);
      } else {
        setError(caught instanceof Error ? caught.message : "The request failed. Try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    if (!busy) {
      setError(null);
      onClose();
    }
  };

  return (
    <Dialog open={open} onClose={close} title={title} description={description} size="sm">
      {error !== null ? (
        <p role="alert" className="mb-4 break-words text-sm text-danger">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={close} disabled={busy} className="w-full sm:w-auto">
          Cancel
        </Button>
        <Button variant="danger" onClick={() => void confirm()} disabled={busy} className="w-full sm:w-auto">
          {busy ? pendingLabel : confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
