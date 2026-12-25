import { FolderOpen } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { useApiHealth } from "@/hooks/use-api-health";

function StatusRow() {
  const { data, isPending, isError, error } = useApiHealth();

  if (isPending) {
    return <p className="text-sm text-muted">Checking the API…</p>;
  }

  if (isError) {
    return (
      <p role="alert" className="text-sm text-danger">
        Cannot reach the API. {error instanceof Error ? error.message : ""}
      </p>
    );
  }

  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between gap-4">
        <dt className="text-muted">Status</dt>
        <dd className="font-medium text-success">Connected</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-muted">Environment</dt>
        <dd className="font-medium">{data.environment}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-muted">Uptime</dt>
        <dd className="font-medium">{data.uptimeSeconds}s</dd>
      </div>
    </dl>
  );
}

export function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">Overview</h2>
        <p className="mt-1 text-sm text-muted">
          Platform status and a summary of your recent files.
        </p>
      </div>

      <section
        aria-labelledby="api-status-heading"
        className="rounded-lg border border-border bg-surface p-5"
      >
        <h3 id="api-status-heading" className="mb-4 text-base font-semibold">
          API status
        </h3>
        <StatusRow />
      </section>

      <section aria-labelledby="recent-files-heading">
        <h3 id="recent-files-heading" className="mb-4 text-base font-semibold">
          Recent files
        </h3>
        <EmptyState
          icon={FolderOpen}
          title="No files yet"
          description="File upload and listing are added in Phase 3, after the authentication phase."
        />
      </section>
    </div>
  );
}
