import type { ApiSuccess } from "@cloudvault/shared";
import { Router } from "express";

import { env } from "../config/env";

export const healthRouter = Router();

interface HealthPayload {
  status: "ok";
  environment: string;
  uptimeSeconds: number;
}

healthRouter.get("/health", (_req, res) => {
  const body: ApiSuccess<HealthPayload> = {
    success: true,
    message: "Service is healthy",
    data: {
      status: "ok",
      environment: env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime()),
    },
  };

  res.status(200).json(body);
});
