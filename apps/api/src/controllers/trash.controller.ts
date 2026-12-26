import type {
  ApiSuccess,
  FileDto,
  ListTrashQuery,
  TrashedFileDto,
  TrashPaginationMeta,
  TrashPurgeResult,
} from "@cloudvault/shared";
import type { Request, Response } from "express";

import { requireUser } from "../middleware/authenticate";
import { fileService } from "../services/files/file.service";
import { AppError } from "../utils/app-error";

function fileIdFrom(req: Request): string {
  const id = req.params.id;
  if (typeof id !== "string" || id.length === 0) {
    throw AppError.badRequest("Invalid file id");
  }
  return id;
}

export const trashController = {
  async list(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const query = req.query as unknown as ListTrashQuery;
    const result = await fileService.listTrash(user.id, query);

    const body: ApiSuccess<TrashedFileDto[], TrashPaginationMeta> = {
      success: true,
      message: "Trash",
      data: result.files,
      meta: result.meta,
    };
    res.status(200).json(body);
  },

  async restore(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const file = await fileService.restoreFile(user.id, fileIdFrom(req));

    const body: ApiSuccess<FileDto> = {
      success: true,
      message: "File restored",
      data: file,
    };
    res.status(200).json(body);
  },

  async permanentDelete(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const result = await fileService.permanentlyDeleteFile(user.id, fileIdFrom(req));

    const body: ApiSuccess<TrashPurgeResult> = {
      success: true,
      message: "File permanently deleted",
      data: result,
    };
    res.status(200).json(body);
  },

  async empty(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const result = await fileService.emptyTrash(user.id);

    const body: ApiSuccess<TrashPurgeResult> = {
      success: true,
      message:
        result.deletedCount === 0
          ? "Trash is already empty"
          : `Permanently deleted ${result.deletedCount} file${result.deletedCount === 1 ? "" : "s"}`,
      data: result,
    };
    res.status(200).json(body);
  },
};
