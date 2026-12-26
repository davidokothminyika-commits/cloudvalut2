import type { Request, Response } from "express";

import { planService } from "../services/plan/plan.service";

export const planController = {
  async list(_req: Request, res: Response): Promise<void> {
    const plans = await planService.listActive();
    res.status(200).json({ success: true, data: plans });
  },
};
