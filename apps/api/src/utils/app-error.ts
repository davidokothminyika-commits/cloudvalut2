import { ERROR_CODE, type ErrorCode } from "@cloudvault/shared";

/**
 * Operational error raised by services and middleware. The central error
 * handler converts it into the standard error envelope.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details?: Record<string, string>;
  readonly isOperational = true;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: Record<string, string>,
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(message = "Invalid request", details?: Record<string, string>): AppError {
    return new AppError(400, ERROR_CODE.VALIDATION_ERROR, message, details);
  }

  static unauthorized(message = "Authentication required"): AppError {
    return new AppError(401, ERROR_CODE.UNAUTHORIZED, message);
  }

  static forbidden(message = "You do not have permission to do that"): AppError {
    return new AppError(403, ERROR_CODE.FORBIDDEN, message);
  }

  /** Ownership failures return 404 so other users' resources are not revealed. */
  static notFound(message = "Resource not found"): AppError {
    return new AppError(404, ERROR_CODE.NOT_FOUND, message);
  }

  static tooManyRequests(message = "Too many attempts. Try again later."): AppError {
    return new AppError(429, ERROR_CODE.TOO_MANY_ATTEMPTS, message);
  }

  static internal(message = "Something went wrong"): AppError {
    return new AppError(500, ERROR_CODE.INTERNAL_ERROR, message);
  }
}
