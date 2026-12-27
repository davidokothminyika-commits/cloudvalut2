import { Link2, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { ShareLinkDto } from "@cloudvault/shared";

import { useRevokeShare, useShares } from "./shares-api";

function formatDate(value: string | null): string {
  if (value === null) return "Never";
  return new Date(value).toLocaleString();
}

export function SharesPage() {
  const [page, setPage] = useState(1);
  const shares = useShares(page, 25);
  const revoke = useRevokeShare();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRevoke = async (share: ShareLinkDto) => {
    setError(null);
    setMessage(null);
    try {
      await revoke.mutateAsync(share.id);
      setMessage(`Revoked share for ${share.fileName}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not revoke share.");
    }
  };

  const data = shares.data ?? [];
  const isLoading = shares.isPending;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-xl font-semibold sm:text-2xl">Shared links</h2>
        <p className="mt-1 text-sm text-muted">
          Manage the links you have created. Revoking a link disables it immediately.
        </p>
      </div>

      {message !== null ? (
        <p role="status" className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-muted">
          {message}
        </p>
      ) : null}
      {error !== null ? (
        <p role="alert" className="rounded-md border border-danger/40 bg-surface px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {isLoading ? <p className="text-sm text-muted">Loading shares…</p> : null}
      {shares.isError ? (
        <p role="alert" className="text-sm text-danger">Could not load shares.</p>
      ) : null}

      {!isLoading && !shares.isError && data.length === 0 ? (
        <EmptyState
          icon={Link2}
          title="No share links yet"
          description="Create a share link from a file's actions menu."
        />
      ) : null}

      {!isLoading && data.length > 0 ? (
        <section className="overflow-hidden rounded-lg border border-border bg-surface">
          <ul className="divide-y divide-border">
            {data.map((share: ShareLinkDto) => (
              <li
                key={share.id}
                className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{share.fileName}</p>
                  <p className="text-xs text-muted">
                    {share.hasPassword ? "Password protected" : "Public"} ·{" "}
                    {share.downloadCount}
                    {share.downloadLimit !== null ? ` / ${share.downloadLimit}` : ""} downloads ·{" "}
                    {share.isActive ? "Active" : "Revoked"}
                  </p>
                  <p className="text-xs text-muted">
                    Expires: {formatDate(share.expiresAt)} · Created:{" "}
                    {new Date(share.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 sm:ml-auto">
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={!share.isActive || revoke.isPending}
                    onClick={() => void handleRevoke(share)}
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    Revoke
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="flex items-center justify-between text-sm text-muted">
        <span>
          Page {page}
        </span>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={data.length < 25}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}