import { Router } from "express";

import { authenticate } from "../middleware/authenticate";
import { subscriptionController } from "../controllers/subscription.controller";

export const subscriptionRoutes = Router();

subscriptionRoutes.get("/me", authenticate, subscriptionController.me);
