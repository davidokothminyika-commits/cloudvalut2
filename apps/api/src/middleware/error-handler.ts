import { ERROR_CODE, type ApiError } from "@cloudvault/shared";
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

import { logger } from "../config/logger";
import { AppError } from "../utils/app-error";

/** Converts a Zod validation failure into field-level messages. */
function zodDetails(error: ZodError): Record<string, string> {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path.join(".") || "(root)";
    if (!(field in details)) {
      details[field] = issue.message;
    }
  }
  return details;
}

/**
 * Single place that turns thrown errors into HTTP responses. Unexpected errors
 * are logged and reported without internal details in production (PRD §14.6).
 */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  let statusCode = 500;
  let code: ApiError["error"]["code"] = ERROR_CODE.INTERNAL_ERROR;
  let message = "Something went wrong";
  let details: Record<string, string> | undefined;

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error instanceof ZodError) {
    statusCode = 400;
    code = ERROR_CODE.VALIDATION_ERROR;
    message = "Validation failed";
    details = zodDetails(error);
  }

  if (statusCode >= 500) {
    logger.error(
      { err: error, method: req.method, url: req.originalUrl },
      "Unhandled request error",
    );
  }

  const body: ApiError = {
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  };

  res.status(statusCode).json(body);
}
