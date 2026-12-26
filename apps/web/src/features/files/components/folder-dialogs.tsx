import type { FolderDto } from "@cloudvault/shared";

import { ConfirmDialog } from "./confirm-dialog";
import { NameDialog } from "./name-dialog";
import { useCreateFolder, useDeleteFolder, useRenameFolder } from "../files-api";

export function NewFolderDialog({
  parentId,
  onClose,
  onCreated,
}: {
  parentId: string | null;
  onClose: () => void;
  onCreated: (folder: FolderDto) => void;
}) {
  const createFolder = useCreateFolder();

  return (
    <NameDialog
      open
      onClose={onClose}
      title="New folder"
      label="Folder name"
      submitLabel="Create folder"
      field="folder"
      onSubmit={async (name) => {
        const folder = await createFolder.mutateAsync({ name, parentId });
        onCreated(folder);
      }}
    />
  );
}

export function RenameFolderDialog({
  folder,
  onClose,
  onRenamed,
}: {
  folder: FolderDto | null;
  onClose: () => void;
  onRenamed: (folder: FolderDto) => void;
}) {
  const renameFolder = useRenameFolder();

  if (folder === null) {
    return null;
  }

  return (
    <NameDialog
      open
      onClose={onClose}
      title="Rename folder"
      label="Folder name"
      submitLabel="Rename"
      initialValue={folder.name}
      field="folder"
      onSubmit={async (name) => {
        const updated = await renameFolder.mutateAsync({ id: folder.id, name });
        onRenamed(updated);
      }}
    />
  );
}

export function DeleteFolderDialog({
  folder,
  onClose,
  onDeleted,
}: {
  folder: FolderDto | null;
  onClose: () => void;
  onDeleted: (folder: FolderDto) => void;
}) {
  const deleteFolder = useDeleteFolder();

  if (folder === null) {
    return null;
  }

  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={`Move "${folder.name}" to Trash?`}
      description="The folder, its subfolders and every active file inside move to Trash. Files stay recoverable for 30 days."
      confirmLabel="Move folder to Trash"
      pendingLabel="Moving…"
      onConfirm={async () => {
        const deleted = await deleteFolder.mutateAsync(folder.id);
        onDeleted(deleted);
      }}
    />
  );
}
