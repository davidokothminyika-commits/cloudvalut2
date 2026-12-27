import type { Request, Response } from "express";

import { AppError } from "../utils/app-error";
import { planService } from "../services/plan/plan.service";

export const planController = {
  async list(_req: Request, res: Response): Promise<void> {
    const plans = await planService.listActive();
    res.status(200).json({ success: true, data: plans });
  },

  async get(req: Request, res: Response): Promise<void> {
    const plan = await planService.getById(req.params.id!);
    if (plan === null) {
      throw AppError.notFound("Plan not found");
    }
    res.status(200).json({ success: true, data: plan });
  },
};
