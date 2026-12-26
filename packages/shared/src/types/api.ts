import type { ErrorCode } from "../constants/api.js";

/** Pagination metadata attached to collection responses (PRD §7.3). */
export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

/** Trash listings also return the configured retention window (PRD §7.9). */
export interface TrashPaginationMeta extends PaginationMeta {
  retentionDays: number;
}

/** Successful response envelope (PRD §14.14). */
export interface ApiSuccess<T, M = PaginationMeta> {
  success: true;
  message: string;
  data: T;
  meta?: M;
}

/** Error response envelope (PRD §14.14). */
export interface ApiError {
  success: false;
  message: string;
  code: ErrorCode;
  details?: Record<string, string | number>;
}

export type ApiResponse<T, M = PaginationMeta> = ApiSuccess<T, M> | ApiError;
