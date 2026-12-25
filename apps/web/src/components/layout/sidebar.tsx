import { HardDrive, LayoutDashboard, X } from "lucide-react";
import { NavLink } from "react-router-dom";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

const navigation = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/files", label: "My Files", icon: HardDrive, end: false },
];

export function Sidebar({ open, onClose }: SidebarProps) {
  return (
    <>
      {/* Mobile overlay */}
      <div
        className={[
          "fixed inset-0 z-30 bg-text/40 transition-opacity lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        ].join(" ")}
        aria-hidden="true"
        onClick={onClose}
      />

      <aside
        id="app-sidebar"
        aria-label="Main navigation"
        className={[
          "fixed inset-y-0 left-0 z-40 flex w-sidebar flex-col border-r border-border bg-surface",
          "transition-transform duration-150 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        <div className="flex h-topbar items-center justify-between border-b border-border px-6">
          <span className="font-heading text-lg font-semibold tracking-tight">
            CloudVault
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted hover:bg-surface-muted lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                [
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition",
                  isActive
                    ? "bg-primary-subtle text-primary-hover"
                    : "text-text hover:bg-surface-hover",
                ].join(" ")
              }
            >
              <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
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
