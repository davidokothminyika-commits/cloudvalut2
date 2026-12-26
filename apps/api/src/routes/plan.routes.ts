import { Router } from "express";

import { planController } from "../controllers/plan.controller";

export const planRoutes = Router();

planRoutes.get("/", planController.list);
