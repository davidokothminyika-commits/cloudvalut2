import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-surface px-4 py-10 text-center sm:px-6 sm:py-16">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-surface-muted">
        <Icon className="h-6 w-6 text-muted" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h2 className="text-base font-semibold sm:text-lg">{title}</h2>
      <p className="mt-2 max-w-sm text-sm text-muted">{description}</p>
      {action ? <div className="mt-6 w-full sm:w-auto">{action}</div> : null}
    </div>
  );
}
