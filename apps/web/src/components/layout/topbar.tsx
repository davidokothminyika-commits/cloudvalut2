import { Menu } from "lucide-react";

import { NotificationsBell } from "@/features/notifications/notifications-panel";
import { UserMenu } from "@/components/layout/user-menu";

interface TopbarProps {
  title: string;
  onOpenSidebar: () => void;
}

export function Topbar({ title, onOpenSidebar }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-topbar min-w-0 items-center gap-2 border-b border-border bg-surface/95 px-3 backdrop-blur-sm sm:gap-3 sm:px-4 lg:px-8">
      <button
        type="button"
        onClick={onOpenSidebar}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-text transition-colors duration-150 hover:bg-surface-muted lg:hidden"
        aria-label="Open navigation"
        aria-controls="app-sidebar"
      >
        <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </button>

      <h1 className="min-w-0 flex-1 truncate font-heading text-base font-semibold lg:text-lg">
        {title}
      </h1>

      <NotificationsBell />
      <UserMenu />
    </header>
  );
}
