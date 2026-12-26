import type { FileDto } from "@cloudvault/shared";

import { ConfirmDialog } from "./confirm-dialog";
import { MoveFileDialog } from "./move-dialog";
import { NameDialog } from "./name-dialog";
import { FilePreviewDialog } from "./preview-dialog";
import { useRenameFile, useTrashFile } from "../files-api";

interface FileDialogProps {
  file: FileDto | null;
  onClose: () => void;
  onDone: (message: string) => void;
}

/** Rename dialog bound to the optimistic-concurrency rename endpoint. */
export function RenameFileDialog({ file, onClose, onDone }: FileDialogProps) {
  const rename = useRenameFile();

  if (file === null) {
    return null;
  }

  return (
    <NameDialog
      open
      onClose={onClose}
      title="Rename file"
      label="File name"
      submitLabel="Rename"
      initialValue={file.name}
      field="file"
      hint="Keep or change the extension. The file contents are not changed."
      onSubmit={async (name) => {
        await rename.mutateAsync({ file, name });
        onDone(`Renamed to "${name}"`);
      }}
    />
  );
}

export function MoveFileDialogBound({ file, onClose, onDone }: FileDialogProps) {
  if (file === null) {
    return null;
  }
  return <MoveFileDialog key={file.id} file={file} onClose={onClose} onMoved={onDone} />;
}

export function TrashFileDialog({ file, onClose, onDone }: FileDialogProps) {
  const trash = useTrashFile();

  return (
    <ConfirmDialog
      open={file !== null}
      onClose={onClose}
      title={file !== null ? `Move "${file.name}" to Trash?` : "Move to Trash?"}
      description="The file stays in Trash for 30 days and still counts toward your storage. You can restore it before it is purged."
      confirmLabel="Move to Trash"
      pendingLabel="Moving…"
      onConfirm={async () => {
        if (file !== null) {
          await trash.mutateAsync(file.id);
          onDone(`Moved "${file.name}" to Trash`);
        }
      }}
    />
  );
}

export function FilePreviewBound({ file, onClose }: { file: FileDto | null; onClose: () => void }) {
  return <FilePreviewDialog file={file} onClose={onClose} />;
}
