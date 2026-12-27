import { Router } from "express";

import { adminRouter } from "./admin.routes";
import { authRouter, userRouter } from "./auth.routes";
import { favoriteRouter } from "./favorite.routes";
import { fileRouter } from "./file.routes";
import { folderRouter } from "./folder.routes";
import { notificationRouter } from "./notification.routes";
import { shareRouter } from "./share.routes";
import { healthRouter } from "./health.routes";
import { readinessRouter } from "./readiness.routes";
import { env } from "../config/env";
import { planRoutes } from "./plan.routes";
import { paymentRoutes } from "./payment.routes";
import { subscriptionRoutes } from "./subscription.routes";
import { trashRouter } from "./trash.routes";

export const apiRouter = Router();

apiRouter.use(healthRouter);
apiRouter.use(readinessRouter);
apiRouter.use(authRouter);
apiRouter.use("/plans", planRoutes);
apiRouter.use("/shares", shareRouter);
apiRouter.use("/notifications", notificationRouter);
apiRouter.use(userRouter);
apiRouter.use(fileRouter);
apiRouter.use(folderRouter);
apiRouter.use(favoriteRouter);
apiRouter.use("/subscriptions", subscriptionRoutes);
apiRouter.use(trashRouter);
if (env.MOCK_PAYMENTS_ENABLED) {
  apiRouter.use(paymentRoutes);
}
apiRouter.use(adminRouter);
