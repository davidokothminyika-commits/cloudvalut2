import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/files": "My Files",
  "/files/recent": "Recent files",
  "/files/favorites": "Favorites",
  "/files/trash": "Trash",
  "/settings": "Account settings",
  "/billing": "Billing and plans",
  "/shares": "Shared links",
};

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const title = pageTitles[location.pathname] ?? "CloudVault";

  return (
    <div className="min-h-screen overflow-x-hidden bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-medium"
      >
        Skip to content
      </a>

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="min-w-0 lg:pl-sidebar">
        <Topbar title={title} onOpenSidebar={() => setSidebarOpen(true)} />
        <main
          id="main-content"
          className="min-w-0 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
