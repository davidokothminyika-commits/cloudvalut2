import { HardDrive } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";

export function FilesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold">All files</h2>
        <p className="mt-1 text-sm text-muted">
          Everything you have stored in CloudVault.
        </p>
      </div>

      <EmptyState
        icon={HardDrive}
        title="Your vault is empty"
        description="Uploading, folders and file management arrive in Phase 3 and Phase 4."
      />
    </div>
  );
}
