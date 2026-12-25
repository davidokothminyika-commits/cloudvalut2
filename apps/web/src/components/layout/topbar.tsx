import { Menu } from "lucide-react";

interface TopbarProps {
  title: string;
  onOpenSidebar: () => void;
}

export function Topbar({ title, onOpenSidebar }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-topbar items-center gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur-sm lg:px-8">
      <button
        type="button"
        onClick={onOpenSidebar}
        className="rounded-md p-2 text-text hover:bg-surface-muted lg:hidden"
        aria-label="Open navigation"
        aria-controls="app-sidebar"
      >
        <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </button>

      <h1 className="font-heading text-base font-semibold lg:text-lg">{title}</h1>
    </header>
  );
}
