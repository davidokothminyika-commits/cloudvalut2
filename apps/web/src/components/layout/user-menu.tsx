import { LogOut, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useCurrentUser, useLogout } from "@/features/auth/auth-api";

/** Account menu in the top bar: identity, settings link and sign out. */
export function UserMenu() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    const onClickOutside = (event: MouseEvent) => {
      if (containerRef.current !== null && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, [open]);

  if (user === null || user === undefined) {
    return null;
  }

  const initials = user.fullName
    .split(" ")
    .filter((part) => part.length > 0)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  async function handleLogout(): Promise<void> {
    await logout.mutateAsync();
    navigate("/login", { replace: true });
  }

  return (
    <div ref={containerRef} className="relative ml-auto shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-[transform,background-color] duration-press ease-out hover:bg-surface-muted active:scale-[0.97] motion-reduce:active:scale-100"
      >
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-xs font-semibold text-primary-hover"
        >
          {initials}
        </span>
        <span className="hidden max-w-[10rem] text-left sm:block">
          <span className="block truncate font-medium leading-tight">{user.fullName}</span>
          <span className="block truncate text-xs leading-tight text-muted">
            @{user.username}
          </span>
        </span>
      </button>

      <div
        role="menu"
        aria-hidden={!open}
        inert={!open}
        className={[
          "menu-popover absolute right-0 top-full z-30 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-surface p-1 shadow-sm",
          open
            ? "visible scale-100 opacity-100"
            : "pointer-events-none invisible scale-95 opacity-0",
        ].join(" ")}
      >
        <p className="break-all px-3 py-2 text-xs text-muted">{user.email}</p>
        <Link
          role="menuitem"
          to="/settings"
          onClick={() => setOpen(false)}
          className="flex min-h-11 items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors duration-150 hover:bg-surface-hover sm:min-h-0"
        >
          <UserRound className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          Account settings
        </Link>
        <button
          type="button"
          role="menuitem"
          onClick={() => void handleLogout()}
          disabled={logout.isPending}
          className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-danger transition-colors duration-150 hover:bg-danger-subtle disabled:opacity-60 sm:min-h-0"
        >
          <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          {logout.isPending ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </div>
  );
}
