import { Router } from "express";

import { planController } from "../controllers/plan.controller";
import { asyncHandler } from "../utils/async-handler";

export const planRoutes = Router();

planRoutes.get("/", asyncHandler((req, res) => planController.list(req, res)));
planRoutes.get("/:id", asyncHandler((req, res) => planController.get(req, res)));
