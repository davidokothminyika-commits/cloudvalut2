import { ERROR_CODE, type ApiError, type ApiSuccess } from "@cloudvault/shared";
import { Router } from "express";

import { logger } from "../config/logger";
import { prisma } from "../config/prisma";

export const readinessRouter = Router();

interface ReadinessPayload {
  status: "ready";
  database: "up";
  latencyMs: number;
}

const DB_CHECK_TIMEOUT_MS = 2_000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Database check timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

/**
 * Readiness probe for orchestration and monitoring. Unlike /health it depends
 * on downstream services, so a failing database returns 503 and the payload
 * stays free of connection details.
 */
readinessRouter.get("/readyz", async (_req, res) => {
  const startedAt = Date.now();

  try {
    await withTimeout(prisma.$queryRaw`SELECT 1`, DB_CHECK_TIMEOUT_MS);

    const body: ApiSuccess<ReadinessPayload> = {
      success: true,
      message: "Service is ready",
      data: {
        status: "ready",
        database: "up",
        latencyMs: Date.now() - startedAt,
      },
    };

    res.status(200).json(body);
  } catch (error) {
    logger.error({ err: error }, "Readiness check failed: database unreachable");

    const body: ApiError = {
      success: false,
      message: "The service is not ready. The database is not reachable.",
      code: ERROR_CODE.INTERNAL_ERROR,
    };

    res.status(503).json(body);
  }
});
