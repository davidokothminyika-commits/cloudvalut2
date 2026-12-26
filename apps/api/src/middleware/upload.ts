import { mkdirSync } from "node:fs";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

import {
  AVATAR_MAX_SIZE_BYTES,
  MAX_UPLOAD_FILES_PER_REQUEST,
} from "@cloudvault/shared";
import type { Request, RequestHandler } from "express";
import multer, { MulterError } from "multer";

import { env } from "../config/env";
import { AppError } from "../utils/app-error";

/** Temporary folder under the storage root; never exposed as a storage key. */
export const UPLOAD_TEMP_DIR = path.resolve(env.UPLOAD_DIR, ".tmp");

function ensureTempDir(): void {
  mkdirSync(UPLOAD_TEMP_DIR, { recursive: true });
}

const diskStorage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    ensureTempDir();
    callback(null, UPLOAD_TEMP_DIR);
  },
  filename: (_req, _file, callback) => {
    callback(null, `${randomUUID()}.upload`);
  },
});

function uploadedFiles(req: Request): Express.Multer.File[] {
  if (req.file !== undefined) {
    return [req.file];
  }
  if (Array.isArray(req.files)) {
    return req.files;
  }
  return [];
}

/** Removes temporary files created by Multer. Safe to call more than once. */
async function cleanupTempFiles(req: Request): Promise<void> {
  const files = uploadedFiles(req);
  await Promise.all(
    files.map((file) => unlink(file.path).catch(() => undefined)),
  );
}

function mapMulterError(error: unknown, maxSizeMessage: string): unknown {
  if (!(error instanceof MulterError)) {
    return error;
  }

  switch (error.code) {
    case "LIMIT_FILE_SIZE":
      return AppError.fileTooLarge(maxSizeMessage);
    case "LIMIT_FILE_COUNT":
      return AppError.badRequest(
        `You can upload at most ${MAX_UPLOAD_FILES_PER_REQUEST} files at a time`,
        { files: `Use at most ${MAX_UPLOAD_FILES_PER_REQUEST} files in one request` },
      );
    case "LIMIT_UNEXPECTED_FILE":
      return AppError.badRequest("Unexpected file field in the upload", {
        files: "Send files in the expected multipart field",
      });
    default:
      return AppError.badRequest("The upload could not be processed", {
        files: error.message,
      });
  }
}

/**
 * Wraps a Multer middleware: converts Multer errors to AppError and always
 * removes temporary files, whether the request succeeds, fails or is aborted
 * (PRD §7.1 upload interruption cleanup).
 */
function withUpload(
  handler: RequestHandler,
  options: { maxSizeMessage: string },
): RequestHandler {
  return (req, res, next) => {
    const cleanupOnClose = (): void => {
      void cleanupTempFiles(req);
    };
    res.once("close", cleanupOnClose);

    handler(req, res, (error?: unknown) => {
      if (error !== undefined && error !== null) {
        void cleanupTempFiles(req).finally(() => {
          res.off("close", cleanupOnClose);
          next(mapMulterError(error, options.maxSizeMessage));
        });
        return;
      }
      next();
    });
  };
}

const fileMulter = multer({
  storage: diskStorage,
  // Busboy defaults to latin1; browsers send UTF-8 filenames.
  defParamCharset: "utf8",
  limits: {
    fileSize: env.MAX_FILE_SIZE,
    files: MAX_UPLOAD_FILES_PER_REQUEST,
    fields: 20,
    fieldSize: 1024,
  },
});

export const uploadFilesMiddleware = withUpload(fileMulter.array("files", MAX_UPLOAD_FILES_PER_REQUEST), {
  maxSizeMessage: `Each file must be at most ${Math.floor(env.MAX_FILE_SIZE / (1024 * 1024))} MB`,
});

const avatarMulter = multer({
  storage: diskStorage,
  defParamCharset: "utf8",
  limits: {
    fileSize: AVATAR_MAX_SIZE_BYTES,
    files: 1,
    fields: 5,
    fieldSize: 1024,
  },
});

export const uploadAvatarMiddleware = withUpload(avatarMulter.single("avatar"), {
  maxSizeMessage: "An avatar must be 2 MB or smaller",
});
