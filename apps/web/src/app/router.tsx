import { createBrowserRouter, Navigate } from "react-router-dom";

import { NotFoundPage } from "@/app/not-found-page";
import { AuthGuard } from "@/features/auth/auth-guard";
import { ForgotPasswordPage } from "@/features/auth/forgot-password-page";
import { LoginPage } from "@/features/auth/login-page";
import { RegisterPage } from "@/features/auth/register-page";
import { ResetPasswordPage } from "@/features/auth/reset-password-page";
import { VerifyEmailPage } from "@/features/auth/verify-email-page";
import { BillingPage } from "@/features/billing/billing-page";
import { PublicSharePage } from "@/features/shares/public-share-page";
import { SharesPage } from "@/features/shares/shares-page";
import { DashboardPage } from "@/features/dashboard/dashboard-page";
import { FilesPage } from "@/features/files/files-page";
import { FavoritesPage } from "@/features/files/favorites-page";
import { RecentPage } from "@/features/files/recent-page";
import { TrashPage } from "@/features/files/trash-page";
import { ConfirmEmailChangePage } from "@/features/settings/confirm-email-change-page";
import { SettingsPage } from "@/features/settings/settings-page";
import { AppLayout } from "@/layouts/app-layout";

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/verify-email", element: <VerifyEmailPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/reset-password", element: <ResetPasswordPage /> },
  {
    element: <AuthGuard />,
    children: [
      { path: "/confirm-email-change", element: <ConfirmEmailChangePage /> },
      {
        path: "/",
        element: <AppLayout />,
        children: [
          { index: false, element: <DashboardPage /> },
          { path: "files", element: <FilesPage /> },
          { path: "files/recent", element: <RecentPage /> },
          { path: "files/favorites", element: <FavoritesPage /> },
          { path: "files/trash", element: <TrashPage /> },
          { path: "settings", element: <SettingsPage /> },
          { path: "billing", element: <BillingPage /> },
          { path: "shares", element: <SharesPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
  { path: "/s/:token", element: <PublicSharePage /> },
  { path: "*", element: <Navigate to="/" replace /> },
]);


