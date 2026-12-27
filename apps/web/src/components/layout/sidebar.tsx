import { Clock, CreditCard, HardDrive, LayoutDashboard, Settings, Share2, Star, Trash2, X } from "lucide-react";
import { NavLink } from "react-router-dom";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const navigation = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/files", label: "My Files", icon: HardDrive, end: false },
  { to: "/files/recent", label: "Recent", icon: Clock, end: false },
  { to: "/files/favorites", label: "Favorites", icon: Star, end: false },
  { to: "/files/trash", label: "Trash", icon: Trash2, end: false },
  { to: "/settings", label: "Settings", icon: Settings, end: false },
  { to: "/billing", label: "Billing", icon: CreditCard, end: false },
  { to: "/shares", label: "Shared", icon: Share2, end: false },
];

export function Sidebar({ open, onClose }: SidebarProps) {
  return (
    <>
      {/* Mobile overlay: opacity only, follows the drawer motion budget. */}
      <div
        className={[
          "fixed inset-0 z-30 bg-text/40 transition-opacity duration-backdrop ease-out lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        ].join(" ")}
        aria-hidden="true"
        onClick={onClose}
      />

      <aside
        id="app-sidebar"
        aria-label="Main navigation"
        className={[
          "fixed inset-y-0 left-0 z-40 flex w-sidebar max-w-[85vw] flex-col border-r border-border bg-surface",
          "transition-[transform,visibility] duration-drawer ease-drawer lg:visible lg:translate-x-0",
          open ? "visible translate-x-0" : "invisible -translate-x-full",
        ].join(" ")}
      >
        <div className="flex h-topbar items-center justify-between border-b border-border px-4 sm:px-6">
          <span className="font-heading text-lg font-semibold tracking-tight">
            CloudVault
          </span>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-surface-muted lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                [
                  "flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 lg:min-h-0",
                  isActive
                    ? "bg-primary-subtle text-primary-hover"
                    : "text-text hover:bg-surface-hover",
                ].join(" ")
              }
            >
              <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-border p-4">
          <p className="text-xs text-muted">CloudVault v1.0</p>
        </div>
      </aside>
    </>
  );
}
