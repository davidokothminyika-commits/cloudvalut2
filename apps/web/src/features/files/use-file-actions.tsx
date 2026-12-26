import { useState } from "react";
import type { FileDto, FolderDto, TrashedFileDto } from "@cloudvault/shared";

import {
  FilePreviewBound,
  MoveFileDialogBound,
  RenameFileDialog,
  TrashFileDialog,
} from "./components/file-dialogs";
import { DeleteFolderDialog, NewFolderDialog, RenameFolderDialog } from "./components/folder-dialogs";
import { ConfirmDialog } from "./components/confirm-dialog";
import { UploadDialog } from "./components/upload-dialog";
import {
  useEmptyTrash,
  usePermanentlyDeleteFile,
  useRestoreFile,
} from "./files-api";

export interface FileActionsState {
  previewFile: FileDto | null;
  renameFile: FileDto | null;
  renameFolder: FolderDto | null;
  newFolder: { parentId: string | null } | null;
  moveFile: FileDto | null;
  trashFile: FileDto | null;
  trashFolder: FolderDto | null;
  restoreFile: TrashedFileDto | null;
  permanentFile: TrashedFileDto | null;
  emptyTrash: boolean;
  uploadFolderId: string | null;
  notice: string | null;
}

export interface FileActions {
  state: FileActionsState;
  showNotice: (message: string) => void;
  openPreview: (file: FileDto) => void;
  openRenameFile: (file: FileDto) => void;
  openMoveFile: (file: FileDto) => void;
  openTrashFile: (file: FileDto) => void;
  openNewFolder: (parentId: string | null) => void;
  openRenameFolder: (folder: FolderDto) => void;
  openTrashFolder: (folder: FolderDto) => void;
  openRestoreFile: (file: TrashedFileDto) => void;
  openPermanentFile: (file: TrashedFileDto) => void;
  openEmptyTrash: () => void;
  openUpload: (folderId: string | null) => void;
  closeRestore: () => void;
  closeAll: () => void;
}

const initialState: FileActionsState = {
  previewFile: null,
  renameFile: null,
  renameFolder: null,
  newFolder: null,
  moveFile: null,
  trashFile: null,
  trashFolder: null,
  restoreFile: null,
  permanentFile: null,
  emptyTrash: false,
  uploadFolderId: null,
  notice: null,
};

export function useFileActions(): FileActions {
  const [state, setState] = useState<FileActionsState>(initialState);

  const showNotice = (message: string) => {
    setState((previous) => ({ ...previous, notice: message }));
  };

  const patch = (changes: Partial<FileActionsState>) => {
    setState((previous) => ({ ...previous, ...changes }));
  };

  return {
    state,
    showNotice,
    openPreview: (file) => patch({ previewFile: file }),
    openRenameFile: (file) => patch({ renameFile: file }),
    openMoveFile: (file) => patch({ moveFile: file }),
    openTrashFile: (file) => patch({ trashFile: file }),
    openNewFolder: (parentId) => patch({ newFolder: { parentId } }),
    openRenameFolder: (folder) => patch({ renameFolder: folder }),
    openTrashFolder: (folder) => patch({ trashFolder: folder }),
    openRestoreFile: (file) => patch({ restoreFile: file }),
    openPermanentFile: (file) => patch({ permanentFile: file }),
    openEmptyTrash: () => patch({ emptyTrash: true }),
    openUpload: (folderId) => patch({ uploadFolderId: folderId }),
    closeRestore: () => patch({ restoreFile: null }),
    closeAll: () => setState(initialState),
  };
}

/** Renders every dialog owned by the file action hook. */
export function FileActionsDialogs({ actions }: { actions: FileActions }) {
  const state = actions.state;
  const restore = useRestoreFile();
  const permanent = usePermanentlyDeleteFile();
  const emptyTrash = useEmptyTrash();

  return (
    <>
      <RenameFileDialog
        file={state.renameFile}
        onClose={() => actions.closeAll()}
        onDone={actions.showNotice}
      />
      <MoveFileDialogBound
        file={state.moveFile}
        onClose={() => actions.closeAll()}
        onDone={actions.showNotice}
      />
      <TrashFileDialog
        file={state.trashFile}
        onClose={() => actions.closeAll()}
        onDone={actions.showNotice}
      />
      <FilePreviewBound file={state.previewFile} onClose={() => actions.closeAll()} />
      <NewFolderDialog
        parentId={state.newFolder?.parentId ?? null}
        onClose={() => actions.closeAll()}
        onCreated={(folder) => {
          actions.showNotice(`Folder "${folder.name}" created`);
          actions.closeAll();
        }}
      />
      <RenameFolderDialog
        folder={state.renameFolder}
        onClose={() => actions.closeAll()}
        onRenamed={(folder) => {
          actions.showNotice(`Renamed folder to "${folder.name}"`);
          actions.closeAll();
        }}
      />
      <DeleteFolderDialog
        folder={state.trashFolder}
        onClose={() => actions.closeAll()}
        onDeleted={(folder) => {
          actions.showNotice(`Moved "${folder.name}" to Trash`);
          actions.closeAll();
        }}
      />
      <UploadDialog
        folderId={state.uploadFolderId}
        locationLabel={state.uploadFolderId !== null ? "inside the current folder" : "at the root"}
        onClose={() => actions.closeAll()}
        onUploaded={(message) => actions.showNotice(message)}
      />
      <ConfirmDialog
        open={state.restoreFile !== null}
        onClose={actions.closeRestore}
        title="Restore file?"
        description="The file returns to its original folder."
        confirmLabel="Restore"
        pendingLabel="Restoring…"
        onConfirm={async () => {
          if (state.restoreFile === null) {
            return;
          }
          await restore.mutateAsync(state.restoreFile.id);
        }}
      />
      <ConfirmDialog
        open={state.permanentFile !== null}
        onClose={() => actions.closeAll()}
        title="Delete permanently?"
        description="This cannot be undone. The file is removed from the server."
        confirmLabel="Delete permanently"
        pendingLabel="Deleting…"
        onConfirm={async () => {
          if (state.permanentFile === null) {
            return;
          }
          await permanent.mutateAsync(state.permanentFile.id);
        }}
      />
      <ConfirmDialog
        open={state.emptyTrash}
        onClose={() => actions.closeAll()}
        title="Empty Trash?"
        description="All trashed files are deleted forever. This cannot be undone."
        confirmLabel="Empty Trash"
        pendingLabel="Deleting…"
        onConfirm={async () => {
          await emptyTrash.mutateAsync();
        }}
      />
      {state.notice !== null ? (
        <p role="status" className="rounded-md border border-border bg-surface-muted px-3 py-2 text-sm">
          {state.notice}
        </p>
      ) : null}
    </>
  );
}
