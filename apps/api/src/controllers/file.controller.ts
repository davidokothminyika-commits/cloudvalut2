import {
  ERROR_CODE,
  type ApiSuccess,
  type FileDto,
  type ListFilesQuery,
  type MoveFileInput,
  type RecentFilesQuery,
  type SearchFilesQuery,
  type TrashPurgeResult,
  type UpdateFileInput,
  type UploadFilesBody,
} from "@cloudvault/shared";
import type { NextFunction, Request, Response } from "express";

import { logger } from "../config/logger";
import { requireUser } from "../middleware/authenticate";
import { fileService, type FileStreamOutcome } from "../services/files/file.service";
import { AppError } from "../utils/app-error";
import { contentDisposition } from "../utils/content-disposition";

function fileIdFrom(req: Request): string {
  const id = req.params.id;
  if (typeof id !== "string" || id.length === 0) {
    throw AppError.badRequest("Invalid file id");
  }
  return id;
}

function firstHeader(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

function sendStreamOutcome(
  res: Response,
  next: NextFunction,
  outcome: FileStreamOutcome,
): void {
  if (outcome.kind === "not-modified") {
    res.status(304).set("ETag", outcome.etag).end();
    return;
  }

  if (outcome.kind === "range-not-satisfiable") {
    res
      .status(416)
      .set({
        "Content-Range": `bytes */${outcome.size}`,
        "Accept-Ranges": "bytes",
        ETag: outcome.etag,
        "X-Content-Type-Options": "nosniff",
      })
      .json({
        success: false,
        message: "The requested range is not satisfiable",
        code: ERROR_CODE.VALIDATION_ERROR,
      });
    return;
  }

  res.status(outcome.status);
  res.set({
    "Content-Type": outcome.mimeType,
    "Content-Length": String(outcome.contentLength),
    "Content-Disposition": contentDisposition(outcome.disposition, outcome.file.originalName),
    ETag: outcome.etag,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
  });
  if (outcome.contentRange !== undefined) {
    res.set("Content-Range", outcome.contentRange);
  }

  const { stream } = outcome;
  stream.on("error", (error) => {
    logger.error({ err: error, fileId: outcome.file.id }, "File stream failed");
    if (!res.headersSent) {
      next(error);
    } else {
      res.destroy(error);
    }
  });
  res.on("close", () => {
    stream.destroy();
  });
  stream.pipe(res);
}

export const fileController = {
  async upload(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const uploaded = Array.isArray(req.files)
      ? req.files
      : req.file !== undefined
        ? [req.file]
        : [];

    const formBody = req.body as UploadFilesBody;
    const files = await fileService.uploadFiles(user.id, uploaded, formBody.folderId ?? null);

    const body: ApiSuccess<FileDto[]> = {
      success: true,
      message: files.length === 1 ? "File uploaded" : "Files uploaded",
      data: files,
    };
    res.status(201).json(body);
  },

  async list(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const query = req.query as unknown as ListFilesQuery;
    const result = await fileService.listFiles(user.id, query);

    const body: ApiSuccess<FileDto[]> = {
      success: true,
      message: "Files",
      data: result.files,
      meta: result.meta,
    };
    res.status(200).json(body);
  },

  async details(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const file = await fileService.getFile(user.id, fileIdFrom(req));

    const body: ApiSuccess<FileDto> = {
      success: true,
      message: "File details",
      data: file,
    };
    res.status(200).json(body);
  },

  async download(req: Request, res: Response, next: NextFunction): Promise<void> {
    const user = requireUser(req);
    const fileId = fileIdFrom(req);
    const outcome = await fileService.openFileStream(user.id, fileId, "download", {
      rangeHeader: firstHeader(req.headers.range),
      ifNoneMatch: firstHeader(req.headers["if-none-match"]),
    });

    if (outcome.kind === "stream") {
      await fileService.recordDownload(user.id, fileId);
    }
    sendStreamOutcome(res, next, outcome);
  },

  async preview(req: Request, res: Response, next: NextFunction): Promise<void> {
    const user = requireUser(req);
    const outcome = await fileService.openFileStream(user.id, fileIdFrom(req), "preview", {
      rangeHeader: firstHeader(req.headers.range),
      ifNoneMatch: firstHeader(req.headers["if-none-match"]),
    });
    sendStreamOutcome(res, next, outcome);
  },

  async deleteFile(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const file = await fileService.deleteFile(user.id, fileIdFrom(req));

    const body: ApiSuccess<FileDto> = {
      success: true,
      message: "File moved to Trash",
      data: file,
    };
    res.status(200).json(body);
  },

  async recent(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const query = req.query as unknown as RecentFilesQuery;
    const files = await fileService.listRecentFiles(user.id, query);

    const body: ApiSuccess<FileDto[]> = {
      success: true,
      message: "Recent files",
      data: files,
    };
    res.status(200).json(body);
  },

  async search(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const query = req.query as unknown as SearchFilesQuery;
    const result = await fileService.searchFiles(user.id, query);

    const body: ApiSuccess<FileDto[]> = {
      success: true,
      message: "Search results",
      data: result.files,
      meta: result.meta,
    };
    res.status(200).json(body);
  },

  async rename(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const input = req.body as UpdateFileInput;
    const file = await fileService.renameFile(
      user.id,
      fileIdFrom(req),
      input,
      firstHeader(req.headers["x-expected-updated-at"]),
    );

    const body: ApiSuccess<FileDto> = {
      success: true,
      message: "File renamed",
      data: file,
    };
    res.status(200).json(body);
  },

  async move(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const input = req.body as MoveFileInput;
    const file = await fileService.moveFile(
      user.id,
      fileIdFrom(req),
      input,
      firstHeader(req.headers["x-expected-updated-at"]),
    );

    const body: ApiSuccess<FileDto> = {
      success: true,
      message: "File moved",
      data: file,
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
};
