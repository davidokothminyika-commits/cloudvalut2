import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { NotificationDto } from "@cloudvault/shared";
import {
  useDeleteNotification,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
  useUnreadCount,
} from "./notifications-api";

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const unread = useUnreadCount();
  const notifications = useNotifications(1, 20);
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const remove = useDeleteNotification();

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (event: MouseEvent) => {
      if (ref.current !== null && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const count = unread.data ?? 0;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative flex h-11 w-11 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-surface-muted hover:text-text sm:h-9 sm:w-9"
      >
        <Bell className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        {count > 0 ? (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
            {count > 99 ? "99+" : count}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="menu-popover absolute right-0 top-full z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-surface p-2 shadow-sm">
          <div className="flex items-center justify-between px-2 py-1">
            <span className="text-sm font-semibold">Notifications</span>
            <Button
              variant="ghost"
              size="sm"
              disabled={markAll.isPending}
              onClick={() => void markAll.mutateAsync()}
            >
              <CheckCheck className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Mark all read
            </Button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {notifications.isPending ? (
              <p className="px-2 py-3 text-sm text-muted">Loading…</p>
            ) : null}
            {notifications.isError ? (
              <p role="alert" className="px-2 py-3 text-sm text-danger">
                Could not load notifications.
              </p>
            ) : null}
            {!notifications.isPending &&
            (notifications.data?.length ?? 0) === 0 ? (
              <EmptyState
                icon={Bell}
                title="No notifications"
                description="You are all caught up."
              />
            ) : null}
            <ul className="divide-y divide-border">
              {notifications.data?.map((n: NotificationDto) => (
                <li key={n.id} className="px-2 py-2">
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.isRead) {
                          void markRead.mutateAsync(n.id);
                        }
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p
                        className={[
                          "text-sm",
                          n.isRead ? "text-muted" : "font-medium text-text",
                        ].join(" ")}
                      >
                        {n.title}
                      </p>
                      <p className="text-xs text-muted break-words">{n.message}</p>
                      <p className="mt-1 text-[11px] text-muted">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove.mutateAsync(n.id)}
                      aria-label="Delete notification"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-muted hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}