import { useEffect, useRef, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export interface FileMenuEntry {
  label: string;
  icon?: LucideIcon;
  danger?: boolean;
  divider?: boolean;
  onClick: () => void;
}

interface FileMenuProps {
  trigger: ReactNode;
  entries: FileMenuEntry[];
  label?: string;
}

/** Dropdown menu for row actions, following the menu-popover pattern. */
export function FileMenu({ trigger, entries, label = "Actions" }: FileMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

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
      if (ref.current !== null && !ref.current.contains(event.target as Node)) {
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

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        className="flex h-11 w-11 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-surface-muted sm:h-9 sm:w-9"
      >
        {trigger}
      </button>
      {open ? (
        <div
          role="menu"
          aria-label={label}
          className="menu-popover absolute right-0 top-full z-30 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-surface p-1 shadow-sm"
        >
          {entries.map((entry, index) => (
            <div key={`${index}-${entry.label}`}>
              {entry.divider ? (
                <div className="my-1 border-t border-border" />
              ) : null}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  entry.onClick();
                }}
                className={[
                  "flex min-h-11 w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors duration-150",
                  entry.danger
                    ? "text-danger hover:bg-danger-subtle"
                    : "text-text hover:bg-surface-hover",
                ].join(" ")}
              >
                {entry.icon ? (
                  <entry.icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                ) : null}
                {entry.label}
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
