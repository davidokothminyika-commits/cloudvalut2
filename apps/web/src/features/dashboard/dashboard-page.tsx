import { FolderOpen } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { useCurrentUser } from "@/features/auth/auth-api";
import { useApiHealth } from "@/hooks/use-api-health";
import { formatBytes, formatDate } from "@/features/files/file-format";
import { useRecentFiles } from "@/features/files/files-api";
import type { FileDto } from "@cloudvault/shared";

function StatusRow() {
  const { data, isPending, isError, error } = useApiHealth();

  if (isPending) {
    return <p className="text-sm text-muted">Checking the API…</p>;
  }

  if (isError) {
    return (
      <p role="alert" className="break-words text-sm text-danger">
        Cannot reach the API. {error instanceof Error ? error.message : ""}
      </p>
    );
  }

  return (
    <dl className="space-y-2 text-sm">
      <div className="flex items-start justify-between gap-4">
        <dt className="text-muted">Status</dt>
        <dd className="text-right font-medium text-success">Connected</dd>
      </div>
      <div className="flex items-start justify-between gap-4">
        <dt className="text-muted">Environment</dt>
        <dd className="break-words text-right font-medium">{data.environment}</dd>
      </div>
      <div className="flex items-start justify-between gap-4">
        <dt className="text-muted">Uptime</dt>
        <dd className="text-right font-medium">{data.uptimeSeconds}s</dd>
      </div>
    </dl>
  );
}

function StorageUsage({ usage }: { usage: {
  storageUsedBytes: number;
  storageLimitBytes: number;
  storageAvailableBytes: number;
  overQuota: boolean;
} }) {
  const usedPercent = usage.storageLimitBytes > 0
    ? Math.min(100, Math.round((usage.storageUsedBytes / usage.storageLimitBytes) * 100))
    : 0;

  return (
    <section
      aria-labelledby="storage-usage-heading"
      className="rounded-lg border border-border bg-surface p-4 sm:p-5"
    >
      <h3 id="storage-usage-heading" className="mb-4 text-base font-semibold">
        Storage usage
      </h3>
      <dl className="space-y-2 text-sm">
        <div className="flex items-start justify-between gap-4">
          <dt className="text-muted">Used</dt>
          <dd className="text-right font-medium">{formatBytes(usage.storageUsedBytes)}</dd>
        </div>
        <div className="flex items-start justify-between gap-4">
          <dt className="text-muted">Limit</dt>
          <dd className="text-right font-medium">{formatBytes(usage.storageLimitBytes)}</dd>
        </div>
        <div className="flex items-start justify-between gap-4">
          <dt className="text-muted">Available</dt>
          <dd className="text-right font-medium">{formatBytes(usage.storageAvailableBytes)}</dd>
        </div>
      </dl>
      <div
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-surface-muted"
        role="progressbar"
        aria-valuenow={usedPercent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Storage usage"
      >
        <div
          className={`h-full rounded-full ${usage.overQuota ? "bg-danger" : "bg-primary"}`}
          style={{ width: `${usedPercent}%` }}
        />
      </div>
    </section>
  );
}

function RecentFileList({ files }: { files: FileDto[] }) {
  if (files.length === 0) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="No files yet"
        description="Upload files or use the file browser to add files."
      />
    );
  }

  return (
    <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
      {files.map((file) => (
        <li key={file.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
          <span className="min-w-0 truncate font-medium">{file.name}</span>
          <span className="shrink-0 text-right text-muted">
            {formatBytes(file.size)} · {formatDate(file.createdAt)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function DashboardPage() {
  const { data: user } = useCurrentUser();
  const { data: recentFiles } = useRecentFiles(5);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="min-w-0">
        <h2 className="break-words text-xl font-semibold sm:text-2xl">
          Welcome back{user ? `, ${user.fullName.split(" ")[0]}` : ""}
        </h2>
        <p className="mt-1 text-sm text-muted">
          Platform status and a summary of your recent files.
        </p>
      </div>

      <section
        aria-labelledby="api-status-heading"
        className="rounded-lg border border-border bg-surface p-4 sm:p-5"
      >
        <h3 id="api-status-heading" className="mb-4 text-base font-semibold">
          API status
        </h3>
        <StatusRow />
      </section>

      {user ? (
        <StorageUsage
          usage={{
            storageUsedBytes: user.storageUsedBytes,
            storageLimitBytes: user.storageLimitBytes,
            storageAvailableBytes: user.storageAvailableBytes,
            overQuota: user.overQuota,
          }}
        />
      ) : null}

      <section aria-labelledby="recent-files-heading">
        <h3 id="recent-files-heading" className="mb-4 text-base font-semibold">
          Recent files
        </h3>
        <RecentFileList files={recentFiles ?? []} />
      </section>
    </div>
  );
}
