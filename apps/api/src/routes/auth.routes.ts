import {
  changeEmailSchema,
  changePasswordSchema,
  confirmEmailChangeSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from "@cloudvault/shared";
import { Router } from "express";

import { authController } from "../controllers/auth.controller";
import { userController } from "../controllers/user.controller";
import { authenticate } from "../middleware/authenticate";
import {
  authenticatedRateLimiter,
  authRateLimiter,
  sensitiveAuthRateLimiter,
} from "../middleware/rate-limit";
import { uploadAvatarMiddleware } from "../middleware/upload";
import { validate } from "../middleware/validate";
import { asyncHandler } from "../utils/async-handler";

export const authRouter = Router();

authRouter.use(authRateLimiter);

authRouter.get("/auth/csrf", (req, res) => authController.csrf(req, res));

authRouter.post(
  "/auth/register",
  sensitiveAuthRateLimiter,
  validate({ body: registerSchema }),
  asyncHandler((req, res) => authController.register(req, res)),
);

authRouter.post(
  "/auth/verify-email",
  validate({ body: verifyEmailSchema }),
  asyncHandler((req, res) => authController.verifyEmail(req, res)),
);

authRouter.post(
  "/auth/login",
  validate({ body: loginSchema }),
  asyncHandler((req, res) => authController.login(req, res)),
);

authRouter.post("/auth/refresh", asyncHandler((req, res) => authController.refresh(req, res)));

authRouter.post("/auth/logout", asyncHandler((req, res) => authController.logout(req, res)));

authRouter.post(
  "/auth/logout-all",
  authenticate,
  asyncHandler((req, res) => authController.logoutAll(req, res)),
);

authRouter.get("/auth/me", authenticate, asyncHandler((req, res) => authController.me(req, res)));

authRouter.post(
  "/auth/forgot-password",
  sensitiveAuthRateLimiter,
  validate({ body: forgotPasswordSchema }),
  asyncHandler((req, res) => authController.forgotPassword(req, res)),
);

authRouter.post(
  "/auth/reset-password",
  validate({ body: resetPasswordSchema }),
  asyncHandler((req, res) => authController.resetPassword(req, res)),
);

export const userRouter = Router();

userRouter.use(authenticate, authenticatedRateLimiter);

userRouter.get("/users/me", asyncHandler((req, res) => userController.getMe(req, res)));

userRouter.post(
  "/users/me/avatar",
  uploadAvatarMiddleware,
  asyncHandler((req, res) => userController.uploadAvatar(req, res)),
);

userRouter.get(
  "/users/me/avatar",
  asyncHandler((req, res, next) => userController.getAvatar(req, res, next)),
);

userRouter.delete("/users/me/avatar", asyncHandler((req, res) => userController.removeAvatar(req, res)));

userRouter.patch(
  "/users/me",
  validate({ body: updateProfileSchema }),
  asyncHandler((req, res) => userController.updateMe(req, res)),
);

userRouter.patch(
  "/users/me/password",
  validate({ body: changePasswordSchema }),
  asyncHandler((req, res) => userController.changePassword(req, res)),
);

userRouter.get(
  "/users/me/sessions",
  asyncHandler((req, res) => userController.listSessions(req, res)),
);

userRouter.delete(
  "/users/me/sessions/:id",
  asyncHandler((req, res) => userController.revokeSession(req, res)),
);

userRouter.patch(
  "/users/me/email",
  validate({ body: changeEmailSchema }),
  asyncHandler((req, res) => userController.requestEmailChange(req, res)),
);

userRouter.post(
  "/users/me/email/verify",
  validate({ body: confirmEmailChangeSchema }),
  asyncHandler((req, res) => userController.confirmEmailChange(req, res)),
);

userRouter.delete(
  "/users/me",
  validate({ body: deleteAccountSchema }),
  asyncHandler((req, res) => userController.deleteAccount(req, res)),
);
