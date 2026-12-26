import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { TrashedFileDto } from "@cloudvault/shared";

import { useTrash } from "./files-api";
import { TrashFileList } from "./components/trash-file-list";
import { FileActionsDialogs, useFileActions } from "./use-file-actions";

export function TrashPage() {
  const { data } = useTrash({ page: 1, pageSize: 100 });
  const actions = useFileActions();
  const files: TrashedFileDto[] = data?.data ?? [];
  const meta = data?.meta;

  if (files.length === 0) {
    return (
      <div className="space-y-5">
        <h2 className="text-xl font-semibold sm:text-2xl">Trash</h2>
        <EmptyState
          icon={Trash2}
          title="Trash is empty"
          description="Files and folders you move to Trash appear here."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-semibold sm:text-2xl">Trash</h2>
      <p className="text-sm text-muted">
        Items stay in Trash for {meta?.retentionDays ?? 30} days, then they are deleted.
      </p>
      <section aria-label="Trash files" className="overflow-hidden rounded-lg border border-border bg-surface">
        <TrashFileList
          files={files}
          onRestore={(file) => actions.openRestoreFile(file)}
          onDelete={(file) => actions.openPermanentFile(file)}
        />
      </section>
      <div>
        <Button variant="danger" onClick={() => actions.openEmptyTrash()}>
          Empty Trash
        </Button>
      </div>
      <FileActionsDialogs actions={actions} />
    </div>
  );
}
