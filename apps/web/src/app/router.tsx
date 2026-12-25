import { createBrowserRouter } from "react-router-dom";

import { NotFoundPage } from "@/app/not-found-page";
import { DashboardPage } from "@/features/dashboard/dashboard-page";
import { FilesPage } from "@/features/files/files-page";
import { AppLayout } from "@/layouts/app-layout";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "files", element: <FilesPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
