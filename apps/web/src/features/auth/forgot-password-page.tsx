import { zodResolver } from "@hookform/resolvers/zod";
import { forgotPasswordSchema } from "@cloudvault/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { AuthLayout } from "@/layouts/auth-layout";
import { useForgotPassword } from "./auth-api";

type ForgotForm = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordPage() {
  const forgot = useForgotPassword();
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    await forgot.mutateAsync(values.email);
    setSent(true);
  });

  return (
    <AuthLayout
      title="Reset your password"
      description="We will email you a link to choose a new password."
      footer={
        <Link to="/login" className="font-medium text-primary hover:underline">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <p role="status" className="break-words rounded-lg border border-border bg-surface p-4 text-sm text-muted">
          If that address is registered, a reset link is on its way. The link works
          once and expires in 1 hour.
        </p>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register("email")}
          />
          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
