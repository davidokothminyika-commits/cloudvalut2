import { Navigate, Outlet, useLocation } from "react-router-dom";

import { useCurrentUser } from "./auth-api";

/** Renders child routes only for signed-in users; otherwise sends them to login. */
export function AuthGuard() {
  const { data, isPending, isError } = useCurrentUser();
  const location = useLocation();

  if (isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p role="status" className="text-sm text-muted">
          Checking your session…
        </p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div role="alert" className="max-w-sm text-center">
          <p className="text-sm text-danger">
            We could not check your session. Check your connection and reload the page.
          </p>
        </div>
      </div>
    );
  }

  if (data === null) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />;
  }

  return <Outlet />;
}
