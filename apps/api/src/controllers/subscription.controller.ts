import type { Request, Response } from "express";

import { requireUser } from "../middleware/authenticate";
import { subscriptionService } from "../services/subscription/subscription.service";

export const subscriptionController = {
  async me(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const sub = await subscriptionService.getCurrent(user.id);
    res.status(200).json({ success: true, data: sub });
  },

  async cancel(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const sub = await subscriptionService.cancel(user.id, req.params.id!);
    res.status(200).json({ success: true, data: sub });
  },

  async history(req: Request, res: Response): Promise<void> {
    const user = requireUser(req);
    const items = await subscriptionService.history(user.id);
    res.status(200).json({ success: true, data: items });
  },
};
