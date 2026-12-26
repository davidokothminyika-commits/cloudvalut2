import { USER_ROLE, type ApiSuccess } from "@cloudvault/shared";
import { Router } from "express";

import { authenticate, requireUser } from "../middleware/authenticate";
import { requireRole } from "../middleware/authorize";

export const adminRouter = Router();

// Every admin route requires a session and the ADMIN role from the database.
adminRouter.use(authenticate, requireRole(USER_ROLE.ADMIN));

/**
 * Availability check for administrators. It exists so the role guard protects a
 * real endpoint now; dashboard endpoints arrive in Phase 8.
 */
adminRouter.get("/admin/ping", (req, res) => {
  const admin = requireUser(req);

  const body: ApiSuccess<{ ok: true; adminId: string }> = {
    success: true,
    message: "Administrator access confirmed",
    data: { ok: true, adminId: admin.id },
  };

  res.status(200).json(body);
});
