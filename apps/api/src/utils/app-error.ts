import { ERROR_CODE, type ErrorCode } from "@cloudvault/shared";

/**
 * Operational error raised by services and middleware. The central error
 * handler converts it into the standard error envelope (PRD §14.14).
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details?: Record<string, string | number>;
  readonly isOperational = true;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: Record<string, string | number>,
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(
    message = "Invalid request",
    details?: Record<string, string | number>,
  ): AppError {
    return new AppError(400, ERROR_CODE.VALIDATION_ERROR, message, details);
  }

  static unauthenticated(message = "Authentication required"): AppError {
    return new AppError(401, ERROR_CODE.UNAUTHENTICATED, message);
  }

  static invalidCredentials(message = "Email or password is incorrect"): AppError {
    return new AppError(401, ERROR_CODE.INVALID_CREDENTIALS, message);
  }

  static emailNotVerified(
    message = "Verify your email address before you log in",
  ): AppError {
    return new AppError(403, ERROR_CODE.EMAIL_NOT_VERIFIED, message);
  }

  static accountInactive(message = "This account is not active"): AppError {
    return new AppError(403, ERROR_CODE.ACCOUNT_INACTIVE, message);
  }

  static csrfFailure(message = "Your session security token is missing or invalid"): AppError {
    return new AppError(403, ERROR_CODE.CSRF_FAILURE, message);
  }

  static forbidden(message = "You do not have permission to do that"): AppError {
    return new AppError(403, ERROR_CODE.FORBIDDEN, message);
  }

  /** Ownership failures return 404 so other users' resources are not revealed. */
  static notFound(message = "Resource not found"): AppError {
    return new AppError(404, ERROR_CODE.NOT_FOUND, message);
  }

  static shareNotFound(message = "Share link not found"): AppError {
    return new AppError(404, ERROR_CODE.SHARE_NOT_FOUND, message);
  }

  static shareExpired(message = "This share link has expired"): AppError {
    return new AppError(410, ERROR_CODE.SHARE_EXPIRED, message);
  }

  static shareDownloadLimitReached(
    message = "This share link has reached its download limit",
  ): AppError {
    return new AppError(410, ERROR_CODE.SHARE_DOWNLOAD_LIMIT_REACHED, message);
  }

  static sharePasswordRequired(
    message = "This share link is protected by a password",
  ): AppError {
    return new AppError(401, ERROR_CODE.SHARE_PASSWORD_REQUIRED, message);
  }

  static conflict(message = "The resource changed. Reload and try again."): AppError {
    return new AppError(409, ERROR_CODE.CONFLICT_STALE, message);
  }

  static fileNameConflict(message = "A file with this name already exists"): AppError {
    return new AppError(409, ERROR_CODE.FILE_NAME_CONFLICT, message, {
      name: message,
    });
  }

  /** Rename extension or extension/content mismatch (PRD §7.6). */
  static extensionMismatch(
    message = "The new extension does not match the file content",
  ): AppError {
    return new AppError(400, ERROR_CODE.EXTENSION_MISMATCH, message, {
      name: message,
    });
  }

  /** A trashed file cannot be favorited (PRD §7.8). */
  static fileTrashed(message = "A file in Trash cannot be favorited"): AppError {
    return new AppError(409, ERROR_CODE.FILE_TRASHED, message);
  }

  /** Folder nesting limit exceeded (PRD §7.7). */
  static folderDepthExceeded(
    message = "Folders can be nested at most 20 levels deep",
  ): AppError {
    return new AppError(400, ERROR_CODE.FOLDER_DEPTH_EXCEEDED, message, {
      name: message,
    });
  }

  /** Folder still has active or trashed descendants (PRD §7.7). */
  static folderNotEmpty(
    message = "This folder still contains files or folders. Empty it before deleting it permanently.",
  ): AppError {
    return new AppError(409, ERROR_CODE.FOLDER_NOT_EMPTY, message);
  }

  /** Restoring a file whose original folder is still in Trash (PRD §7.7, §7.9). */
  static ancestorTrashed(
    message = "The original folder is in Trash. Restore the folder first.",
  ): AppError {
    return new AppError(409, ERROR_CODE.ANCESTOR_TRASHED, message);
  }

  static fileTooLarge(message = "The file is larger than the allowed limit"): AppError {
    return new AppError(413, ERROR_CODE.FILE_TOO_LARGE, message);
  }

  /** PRD §9.5: quota errors include the required and available byte counts. */
  static storageQuotaExceeded(requiredBytes: number, availableBytes: number): AppError {
    return new AppError(
      413,
      ERROR_CODE.STORAGE_QUOTA_EXCEEDED,
      "This upload would exceed your storage limit",
      { requiredBytes, availableBytes },
    );
  }

  static unsupportedMediaType(
    message = "This file type is not allowed",
    details?: Record<string, string>,
  ): AppError {
    return new AppError(415, ERROR_CODE.UNSUPPORTED_MEDIA_TYPE, message, details);
  }

  static tooManyRequests(message = "Too many attempts. Try again later."): AppError {
    return new AppError(429, ERROR_CODE.TOO_MANY_ATTEMPTS, message);
  }

  static idempotencyConflict(
    message = "This idempotency key was already used with a different request",
  ): AppError {
    return new AppError(409, ERROR_CODE.IDEMPOTENCY_CONFLICT, message);
  }

  static paymentExpired(message = "This payment session has expired"): AppError {
    return new AppError(410, ERROR_CODE.PAYMENT_EXPIRED, message);
  }

  static internal(message = "Something went wrong"): AppError {
    return new AppError(500, ERROR_CODE.INTERNAL_ERROR, message);
  }
}
