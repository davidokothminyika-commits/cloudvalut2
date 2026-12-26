import type {
  FileCategory,
  FileDto,
  FolderDto,
  PaginationMeta,
  TrashPaginationMeta,
  TrashedFileDto,
  TrashPurgeResult,
} from "@cloudvault/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AUTH_QUERY_KEY } from "@/features/auth/auth-api";
import {
  apiGet,
  apiGetEnvelope,
  apiRequest,
  apiUpload,
  buildUploadFormData,
  type ApiUploadFile,
} from "@/lib/api-client";

export const FILES_KEY = ["files"] as const;
export const FOLDERS_KEY = ["folders"] as const;
export const FAVORITES_KEY = ["favorites"] as const;
export const TRASH_KEY = ["trash"] as const;

export type FileSort = "name" | "createdAt" | "size" | "mimeType";
export type TrashSort = "name" | "deletedAt" | "size" | "mimeType";
export type SortDirection = "asc" | "desc";

type QueryValue = string | number | boolean | undefined | null;

function buildQuery(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const serialized = search.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

export interface ActiveFileQuery {
  page?: number;
  pageSize?: number;
  category?: FileCategory;
  favorite?: boolean;
  sort?: FileSort;
  dir?: SortDirection;
  q?: string;
  folderId?: string | "root";
}

export function useActiveFiles(query: ActiveFileQuery) {
  return useQuery({
    queryKey: [...FILES_KEY, "list", query],
    queryFn: () =>
      apiGetEnvelope<FileDto[]>(`/files${buildQuery({ ...query })}`),
  });
}

export function useRecentFiles(limit = 10) {
  return useQuery({
    queryKey: [...FILES_KEY, "recent", limit],
    queryFn: () => apiGet<FileDto[]>(`/files/recent${buildQuery({ limit })}`),
  });
}

export function useFolders(parentId: string | null) {
  return useQuery({
    queryKey: [...FOLDERS_KEY, "children", parentId ?? "root"],
    queryFn: () =>
      apiGetEnvelope<FolderDto[]>(
        `/folders${buildQuery({
          parentId: parentId ?? "root",
          pageSize: 100,
          sort: "name",
          dir: "asc",
        })}`,
      ),
  });
}

/** Walks parent links to build a root-to-folder breadcrumb. */
export function useFolderPath(folderId: string | null) {
  return useQuery({
    queryKey: [...FOLDERS_KEY, "path", folderId ?? "root"],
    enabled: folderId !== null,
    queryFn: async () => {
      const path: FolderDto[] = [];
      let current: string | null = folderId;
      while (current !== null && path.length <= 20) {
        const folder: FolderDto = await apiGet<FolderDto>(`/folders/${current}`);
        path.unshift(folder);
        current = folder.parentId;
      }
      return path;
    },
  });
}

export interface FavoritesQuery {
  page?: number;
  pageSize?: number;
  category?: FileCategory;
  sort?: FileSort;
  dir?: SortDirection;
  q?: string;
}

export function useFavorites(query: FavoritesQuery) {
  return useQuery({
    queryKey: [...FAVORITES_KEY, query],
    queryFn: () =>
      apiGetEnvelope<FileDto[], PaginationMeta>(`/favorites${buildQuery({ ...query })}`),
  });
}

export interface TrashQuery {
  page?: number;
  pageSize?: number;
  category?: FileCategory;
  sort?: TrashSort;
  dir?: SortDirection;
}

export function useTrash(query: TrashQuery) {
  return useQuery({
    queryKey: [...TRASH_KEY, query],
    queryFn: () =>
      apiGetEnvelope<TrashedFileDto[], TrashPaginationMeta>(
        `/trash${buildQuery({ ...query })}`,
      ),
  });
}

/** Invalidates every file-related query and the profile storage counters. */
function useRefreshFiles() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: FILES_KEY });
    void queryClient.invalidateQueries({ queryKey: FOLDERS_KEY });
    void queryClient.invalidateQueries({ queryKey: FAVORITES_KEY });
    void queryClient.invalidateQueries({ queryKey: TRASH_KEY });
    void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
  };
}

export interface UploadFilesPayload {
  files: ApiUploadFile[];
  folderId?: string | null;
  onProgress?: (percent: number) => void;
}

export function useUploadFiles() {
  const refresh = useRefreshFiles();

  return useMutation({
    mutationFn: ({ files, folderId, onProgress }: UploadFilesPayload) => {
      const formData = buildUploadFormData(
        files,
        folderId !== undefined && folderId !== null ? { folderId } : {},
      );
      return apiUpload<FileDto[]>("/files", formData, {
        ...(onProgress !== undefined ? { onProgress } : {}),
      });
    },
    onSuccess: refresh,
  });
}

export function useCreateFolder() {
  const refresh = useRefreshFiles();

  return useMutation({
    mutationFn: (payload: { name: string; parentId: string | null }) =>
      apiRequest<FolderDto>("/folders", { method: "POST", body: payload }),
    onSuccess: refresh,
  });
}

export function useRenameFolder() {
  const refresh = useRefreshFiles();

  return useMutation({
    mutationFn: (payload: { id: string; name: string }) =>
      apiRequest<FolderDto>(`/folders/${payload.id}`, {
        method: "PATCH",
        body: { name: payload.name },
      }),
    onSuccess: refresh,
  });
}

export function useDeleteFolder() {
  const refresh = useRefreshFiles();

  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<FolderDto>(`/folders/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
}

export function usePermanentlyDeleteFolder() {
  const refresh = useRefreshFiles();

  return useMutation({
    mutationFn: (id: string) =>
      apiRequest<{ id: string }>(`/folders/${id}/permanent`, { method: "DELETE" }),
    onSuccess: refresh,
  });
}

export function useRenameFile() {
  const refresh = useRefreshFiles();

  return useMutation({
    mutationFn: (payload: { file: FileDto; name: string }) =>
      apiRequest<FileDto>(`/files/${payload.file.id}`, {
        method: "PATCH",
        body: { name: payload.name },
        headers: { "X-Expected-Updated-At": payload.file.updatedAt },
      }),
    onSuccess: refresh,
  });
}

export function useMoveFile() {
  const refresh = useRefreshFiles();

  return useMutation({
    mutationFn: (payload: { file: FileDto; folderId: string | null }) =>
      apiRequest<FileDto>(`/files/${payload.file.id}/move`, {
        method: "PATCH",
        body: { folderId: payload.folderId },
        headers: { "X-Expected-Updated-At": payload.file.updatedAt },
      }),
    onSuccess: refresh,
  });
}

export function useTrashFile() {
  const refresh = useRefreshFiles();

  return useMutation({
    mutationFn: (fileId: string) =>
      apiRequest<FileDto>(`/files/${fileId}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
}

export function useRestoreFile() {
  const refresh = useRefreshFiles();

  return useMutation({
    mutationFn: (fileId: string) =>
      apiRequest<FileDto>(`/files/${fileId}/restore`, { method: "POST" }),
    onSuccess: refresh,
  });
}

export function usePermanentlyDeleteFile() {
  const refresh = useRefreshFiles();

  return useMutation({
    mutationFn: (fileId: string) =>
      apiRequest<TrashPurgeResult>(`/files/${fileId}/permanent`, { method: "DELETE" }),
    onSuccess: refresh,
  });
}

export function useEmptyTrash() {
  const refresh = useRefreshFiles();

  return useMutation({
    mutationFn: () => apiRequest<TrashPurgeResult>("/trash", { method: "DELETE" }),
    onSuccess: refresh,
  });
}

export function useSetFavorite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { file: FileDto; favorite: boolean }) =>
      apiRequest<FileDto>(`/favorites/${payload.file.id}`, {
        method: payload.favorite ? "POST" : "DELETE",
      }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: FILES_KEY });
      void queryClient.invalidateQueries({ queryKey: FAVORITES_KEY });
      void queryClient.invalidateQueries({ queryKey: TRASH_KEY });
    },
  });
}
