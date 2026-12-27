import { useSearchParams } from "react-router-dom";
import { useState } from "react";
import { FolderOpen, HardDrive, Search, UploadCloud } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { API_PREFIX, type FileDto } from "@cloudvault/shared";

import {
  useActiveFiles,
  useFolders,
  useFolderPath,
  useSetFavorite,
  type SortDirection,
} from "./files-api";
import { isFileCategory, CATEGORY_LABELS, CATEGORY_ORDER } from "./file-format";
import { ActiveFileList } from "./components/active-file-list";
import { FolderList } from "./components/folder-list";
import { Pagination } from "./components/pagination";
import { FileActionsDialogs, useFileActions } from "./use-file-actions";
import { ShareDialog } from "@/features/shares/share-dialog";

type FileSort = "name" | "createdAt" | "size" | "mimeType";

const SORT_LABELS: Record<FileSort, string> = {
  name: "Name",
  createdAt: "Date",
  size: "Size",
  mimeType: "Type",
};

export function FilesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const actions = useFileActions();
  const favorite = useSetFavorite();
  const [shareFile, setShareFile] = useState<FileDto | null>(null);

  const folderParam = searchParams.get("folder");
  const categoryParam = searchParams.get("category");
  const qParam = searchParams.get("q");
  const sortParam = searchParams.get("sort");
  const dirParam = searchParams.get("dir");
  const pageParam = searchParams.get("page");

  const sort: FileSort = (["name", "createdAt", "size", "mimeType"] as FileSort[]).includes(
    sortParam as FileSort,
  )
    ? (sortParam as FileSort)
    : "name";
  const dir: SortDirection = dirParam === "desc" ? "desc" : "asc";
  const page =
    pageParam !== null && Number.isFinite(Number(pageParam)) && Number(pageParam) > 0
      ? Math.floor(Number(pageParam))
      : 1;

  const updateParam = (key: string, value: string | null) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value === null || value === "") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
      return next;
    });
  };

  const filesQuery = useActiveFiles({
    folderId: folderParam ?? "root",
    category: categoryParam !== null && isFileCategory(categoryParam) ? categoryParam : undefined,
    q: qParam ?? undefined,
    sort,
    dir,
    page,
  });
  const foldersQuery = useFolders(folderParam);
  const pathQuery = useFolderPath(folderParam);

  const files = filesQuery.data?.data ?? [];
  const folders = foldersQuery.data?.data ?? [];
  const path = pathQuery.data ?? [];

  const isPending = filesQuery.isPending || foldersQuery.isPending;
  const isError = filesQuery.isError || foldersQuery.isError;

  const openFolder = (id: string) => {
    updateParam("folder", id);
    updateParam("page", null);
  };

  const toggleFavorite = (file: FileDto) => {
    void favorite.mutateAsync({ file, favorite: !file.favorite });
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="min-w-0">
        <h2 className="break-words text-xl font-semibold sm:text-2xl">
          {folderParam ? path[path.length - 1]?.name ?? "Folder" : "All files"}
        </h2>
        <p className="mt-1 text-sm text-muted">
          Browse your files, folders and favorites.
        </p>
      </div>

      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm">
        {[{ id: null as string | null, name: "Root" }, ...path].map((entry, index) => (
          <span key={`${entry.id ?? "root"}-${index}`} className="flex items-center gap-1">
            {index > 0 ? <span className="text-muted" aria-hidden="true">&rsaquo;</span> : null}
            {entry.id !== null ? (
              <button
                type="button"
                onClick={() => openFolder(entry.id as string)}
                className="rounded px-1 font-medium text-primary hover:underline"
              >
                {entry.name}
              </button>
            ) : (
              <span aria-current="page" className="font-medium">{entry.name}</span>
            )}
          </span>
        ))}
      </nav>

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center sm:gap-2 sm:p-5">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const input = event.currentTarget.querySelector("input");
            if (input instanceof HTMLInputElement) {
              updateParam("q", input.value.trim() || null);
              updateParam("page", null);
            }
          }}
          className="flex min-w-0 flex-1 gap-2"
          role="search"
        >
          <input
            name="q"
            defaultValue={qParam ?? ""}
            placeholder="Search files"
            className="h-11 min-w-0 flex-1 rounded-md border border-border bg-surface px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-border-focus sm:h-9"
          />
          <Button type="submit" size="sm" className="w-full sm:w-auto">
            <Search className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Search
          </Button>
        </form>
        <select
          aria-label="Category"
          defaultValue={categoryParam ?? ""}
          onChange={(event) => {
            updateParam("category", event.target.value || null);
            updateParam("page", null);
          }}
          className="h-11 rounded-md border border-border bg-surface px-2 text-sm sm:h-9"
        >
          <option value="">All categories</option>
          {CATEGORY_ORDER.map((category) => (
            <option key={category} value={category}>{CATEGORY_LABELS[category]}</option>
          ))}
        </select>
        <select
          aria-label="Sort by"
          defaultValue={sort}
          onChange={(event) => {
            updateParam("sort", event.target.value);
            updateParam("page", null);
          }}
          className="h-11 rounded-md border border-border bg-surface px-2 text-sm sm:h-9"
        >
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <select
          aria-label="Sort direction"
          defaultValue={dir}
          onChange={(event) => {
            updateParam("dir", event.target.value);
            updateParam("page", null);
          }}
          className="h-11 rounded-md border border-border bg-surface px-2 text-sm sm:h-9"
        >
          <option value="asc">A to Z</option>
          <option value="desc">Z to A</option>
        </select>
      </div>

      {isPending ? (
        <p role="status" className="text-sm text-muted">Loading files…</p>
      ) : null}
      {isError ? (
        <p role="alert" className="break-words text-sm text-danger">Could not load files or folders.</p>
      ) : null}

      {!isPending && !isError && files.length === 0 ? (
        <EmptyState
          icon={HardDrive}
          title="No files here"
          description="Upload files or create a folder to see them here."
        />
      ) : null}

      {!isPending && !isError && files.length > 0 ? (
        <section aria-label="Files" className="overflow-hidden rounded-lg border border-border bg-surface">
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
      ) : null}

      {shareFile !== null ? (
        <ShareDialog file={shareFile} onClose={() => setShareFile(null)} />
      ) : null}

      {!isPending && !isError && folders.length > 0 ? (
        <section aria-label="Folders" className="overflow-hidden rounded-lg border border-border bg-surface">
          <FolderList
            folders={folders}
            onOpen={(folder) => openFolder(folder.id)}
            onRename={(folder) => actions.openRenameFolder(folder)}
            onDelete={(folder) => actions.openTrashFolder(folder)}
          />
        </section>
      ) : null}

      {filesQuery.data?.meta ? (
        <Pagination
          page={page}
          totalPages={filesQuery.data.meta.totalPages}
          total={filesQuery.data.meta.total}
          onPage={(next) => updateParam("page", String(next))}
        />
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={() => actions.openNewFolder(folderParam)}>
          <FolderOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          New folder
        </Button>
        <Button onClick={() => actions.openUpload(folderParam ?? null)}>
          <UploadCloud className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Upload files
        </Button>
      </div>

      <FileActionsDialogs actions={actions} />
    </div>
  );
}
