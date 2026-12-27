import { HardDrive } from "lucide-react";
import { useState } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { API_PREFIX, type FileDto } from "@cloudvault/shared";

import { useRecentFiles, useSetFavorite } from "./files-api";
import { ActiveFileList } from "./components/active-file-list";
import { FileActionsDialogs, useFileActions } from "./use-file-actions";
import { ShareDialog } from "@/features/shares/share-dialog";

export function RecentPage() {
  const { data } = useRecentFiles(10);
  const actions = useFileActions();
  const favorite = useSetFavorite();
  const [shareFile, setShareFile] = useState<FileDto | null>(null);
  const files: FileDto[] = data ?? [];

  const toggleFavorite = (file: FileDto) => {
    void favorite.mutateAsync({ file, favorite: !file.favorite });
  };

  if (files.length === 0) {
    return (
      <div className="space-y-5">
        <h2 className="text-xl font-semibold sm:text-2xl">Recent files</h2>
        <EmptyState
          icon={HardDrive}
          title="No recent files"
          description="Files you upload or edit recently appear here."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-semibold sm:text-2xl">Recent files</h2>
      <section aria-label="Recent files" className="overflow-hidden rounded-lg border border-border bg-surface">
        <ActiveFileList
          files={files}
          onPreview={(file) => actions.openPreview(file)}
          onDownload={(file) => {
            window.open(`${API_PREFIX}/files/${file.id}/download`, "_blank");
          }}
          onRename={(file) => actions.openRenameFile(file)}
          onMove={(file) => actions.openMoveFile(file)}
          onTrash={(file) => actions.openTrashFile(file)}
          onToggleFavorite={toggleFavorite}
          onShare={(file) => setShareFile(file)}
        />
      </section>
      {shareFile !== null ? (
        <ShareDialog file={shareFile} onClose={() => setShareFile(null)} />
      ) : null}
      <FileActionsDialogs actions={actions} />
    </div>
  );
}
