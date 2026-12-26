import { CheckCircle2, XCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { AuthLayout } from "@/layouts/auth-layout";
import { useConfirmEmailChange } from "./settings-api";

export function ConfirmEmailChangePage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const confirm = useConfirmEmailChange();
  const started = useRef(false);

  useEffect(() => {
    // Consume the single-use token exactly once, even under Strict Mode.
    if (token !== null && !started.current) {
      started.current = true;
      confirm.mutate(token);
    }
  }, [token, confirm]);

  const footer = (
    <Link to="/settings" className="font-medium text-primary hover:underline">
      Back to settings
    </Link>
  );

  if (token === null) {
    return (
      <AuthLayout
        title="Confirmation link is incomplete"
        description="The address is missing its token."
        footer={footer}
      >
        <p className="text-sm text-muted">
          Open the link from your email again, or request a new email change from settings.
        </p>
      </AuthLayout>
    );
  }

  if (confirm.isPending || confirm.isIdle) {
    return (
      <AuthLayout title="Confirming your new email" description="This takes a moment." footer={footer}>
        <p role="status" className="text-sm text-muted">
          Checking your confirmation link…
        </p>
      </AuthLayout>
    );
  }

  if (confirm.isError) {
    return (
      <AuthLayout
        title="This link did not work"
        description="It may have expired or already been used."
        footer={footer}
      >
        <div className="flex gap-3 rounded-lg border border-border bg-surface p-4">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" strokeWidth={1.75} aria-hidden="true" />
          <p className="text-sm text-muted">
            {confirm.error instanceof Error
              ? confirm.error.message
              : "The confirmation link is invalid."}
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Email address updated"
      description="Your new email address is confirmed."
      footer={footer}
    >
      <div className="flex gap-3 rounded-lg border border-border bg-surface p-4">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" strokeWidth={1.75} aria-hidden="true" />
        <p className="text-sm text-muted">
          Sign in with {confirm.data?.email} from now on.
        </p>
      </div>
    </AuthLayout>
  );
}
