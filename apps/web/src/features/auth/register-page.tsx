import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, type RegisterInput } from "@cloudvault/shared";
import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { AuthLayout } from "@/layouts/auth-layout";
import { ApiRequestError } from "@/lib/api-client";
import { useRegister } from "./auth-api";

export function RegisterPage() {
  const registerAccount = useRegister();
  const [created, setCreated] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await registerAccount.mutateAsync(values);
      setCreated(true);
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.details !== undefined) {
          for (const [field, message] of Object.entries(error.details)) {
            if (field in values) {
              setError(field as keyof RegisterInput, { message });
            }
          }
          return;
        }
        setServerError(error.message);
        return;
      }
      setServerError("Something went wrong. Try again.");
    }
  });

  if (created) {
    return (
      <AuthLayout
        title="Check your email"
        description="We sent a link to confirm your address."
        footer={
          <Link to="/login" className="font-medium text-primary hover:underline">
            Back to sign in
          </Link>
        }
      >
        <div className="flex gap-3 rounded-lg border border-border bg-surface p-4 sm:p-5">
          <CheckCircle2
            className="mt-0.5 h-5 w-5 shrink-0 text-success"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="text-sm text-muted">
            Open the link in the email to activate your account, then sign in. The
            link works once and expires in 24 hours.
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create your account"
      description="Free to start. Upgrade when you need more space."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field
          label="Full name"
          type="text"
          autoComplete="name"
          error={errors.fullName?.message}
          {...register("fullName")}
        />
        <Field
          label="Username"
          type="text"
          autoComplete="username"
          hint="Lowercase letters, numbers and underscores."
          error={errors.username?.message}
          {...register("username")}
        />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number."
          error={errors.password?.message}
          {...register("password")}
        />
        <Field
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        {serverError !== null ? (
          <p role="alert" className="break-words text-sm text-danger">
            {serverError}
          </p>
        ) : null}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
}
