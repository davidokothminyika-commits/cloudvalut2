import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@cloudvault/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { AuthLayout } from "@/layouts/auth-layout";
import { ApiRequestError } from "@/lib/api-client";
import { useLogin } from "./auth-api";

export function LoginPage() {
  const login = useLogin();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await login.mutateAsync(values);
      const returnTo = searchParams.get("returnTo");
      navigate(returnTo !== null && returnTo.startsWith("/") ? returnTo : "/", {
        replace: true,
      });
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.code === "INVALID_CREDENTIALS" || error.code === "EMAIL_NOT_VERIFIED") {
          setServerError(error.message);
          return;
        }
        if (error.code === "ACCOUNT_INACTIVE") {
          setServerError(error.message);
          return;
        }
        if (error.details !== undefined) {
          for (const [field, message] of Object.entries(error.details)) {
            if (field === "identifier" || field === "password") {
              setError(field, { message });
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

  return (
    <AuthLayout
      title="Sign in"
      description="Use your email address or username."
      footer={
        <>
          New to CloudVault?{" "}
          <Link to="/register" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field
          label="Email or username"
          type="text"
          autoComplete="username"
          error={errors.identifier?.message}
          {...register("identifier")}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />

        {serverError !== null ? (
          <p role="alert" className="break-words text-sm text-danger">
            {serverError}
          </p>
        ) : null}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>

        <div className="text-right">
          <Link
            to="/forgot-password"
            className="text-sm text-muted hover:text-text hover:underline"
          >
            Forgot your password?
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
