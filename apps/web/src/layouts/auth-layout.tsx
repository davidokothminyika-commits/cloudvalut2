import type { ReactNode } from "react";
import { Link } from "react-router-dom";

interface AuthLayoutProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Shared shell for sign-in, registration and recovery pages. Two columns on
 * large screens, a single readable column on small screens.
 */
export function AuthLayout({ title, description, children, footer }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-2/5 flex-col justify-between border-r border-border bg-surface px-10 py-10 lg:flex">
        <Link to="/" className="font-heading text-lg font-semibold">
          CloudVault
        </Link>
        <div className="max-w-sm">
          <p className="font-heading text-2xl font-semibold leading-snug">
            Secure storage for the files that matter.
          </p>
          <p className="mt-4 text-sm text-muted">
            Your files stay private, organised and recoverable. Storage scales with
            your plan, priced in Kenyan Shillings.
          </p>
        </div>
        <p className="text-xs text-muted">CloudVault v1.0</p>
      </aside>

      <main className="flex min-w-0 flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-12">
        <div className="w-full max-w-sm min-w-0 sm:max-w-md lg:max-w-sm">
          <Link to="/" className="mb-8 block font-heading text-lg font-semibold lg:hidden">
            CloudVault
          </Link>
          <h1 className="font-heading text-xl font-semibold sm:text-2xl">{title}</h1>
          <p className="mt-2 text-sm text-muted">{description}</p>
          <div className="mt-6 sm:mt-8">{children}</div>
          {footer !== undefined ? (
            <div className="mt-6 text-sm text-muted">{footer}</div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
