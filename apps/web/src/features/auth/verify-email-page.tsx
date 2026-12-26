import { CheckCircle2, XCircle } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { AuthLayout } from "@/layouts/auth-layout";
import { useVerifyEmail } from "./auth-api";

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const verify = useVerifyEmail();
  const started = useRef(false);

  useEffect(() => {
    // Consume the single-use token exactly once, even under Strict Mode.
    if (token !== null && !started.current) {
      started.current = true;
      verify.mutate(token);
    }
  }, [token, verify]);

  const footer = (
    <Link to="/login" className="font-medium text-primary hover:underline">
      Go to sign in
    </Link>
  );

  if (token === null) {
    return (
      <AuthLayout
        title="Verification link is incomplete"
        description="The address is missing its token."
        footer={footer}
      >
        <p className="text-sm text-muted">
          Open the link from your email again, or request a new one by registering
          with a different address.
        </p>
      </AuthLayout>
    );
  }

  if (verify.isPending || verify.isIdle) {
    return (
      <AuthLayout title="Confirming your email" description="This takes a moment." footer={footer}>
        <p role="status" className="text-sm text-muted">
          Checking your verification link…
        </p>
      </AuthLayout>
    );
  }

  if (verify.isError) {
    return (
      <AuthLayout
        title="This link did not work"
        description="It may have expired or already been used."
        footer={footer}
      >
        <div className="flex gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" strokeWidth={1.75} aria-hidden="true" />
          <p className="text-sm text-muted">
            {verify.error instanceof Error
              ? verify.error.message
              : "The verification link is invalid."}
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Email confirmed"
      description="Your account is active."
      footer={footer}
    >
      <div className="flex gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" strokeWidth={1.75} aria-hidden="true" />
        <p className="text-sm text-muted">You can now sign in with your new account.</p>
      </div>
    </AuthLayout>
  );
}
