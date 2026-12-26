import { zodResolver } from "@hookform/resolvers/zod";
import {
  changeEmailSchema,
  changePasswordSchema,
  deleteAccountSchema,
  updateProfileSchema,
} from "@cloudvault/shared";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { useCurrentUser } from "@/features/auth/auth-api";
import { AvatarSection } from "@/features/settings/avatar-section";
import { ApiRequestError } from "@/lib/api-client";
import {
  useChangePassword,
  useDeleteAccount,
  useRequestEmailChange,
  useRevokeSession,
  useSessions,
  useUpdateProfile,
} from "./settings-api";

type ProfileForm = z.infer<typeof updateProfileSchema>;
type PasswordForm = z.infer<typeof changePasswordSchema>;
type EmailForm = z.infer<typeof changeEmailSchema>;
type DeleteForm = z.infer<typeof deleteAccountSchema>;

function ProfileSection() {
  const { data: user } = useCurrentUser();
  const update = useUpdateProfile();
  const [status, setStatus] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProfileForm>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { fullName: "", username: "", bio: null },
  });

  useEffect(() => {
    if (user !== null && user !== undefined) {
      reset({ fullName: user.fullName, username: user.username, bio: user.bio });
    }
  }, [user, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setStatus(null);
    try {
      // The shared schema allows any single field; the form always sends all.
      await update.mutateAsync({
        fullName: values.fullName,
        username: values.username,
        bio: values.bio ?? null,
      });
      setStatus("Profile saved.");
    } catch (error) {
      if (error instanceof ApiRequestError && error.details !== undefined) {
        for (const [field, message] of Object.entries(error.details)) {
          if (field === "fullName" || field === "username" || field === "bio") {
            setError(field, { message });
          }
        }
        return;
      }
      setStatus(error instanceof Error ? error.message : "Could not save the profile.");
    }
  });

  return (
    <section aria-labelledby="profile-heading" className="rounded-lg border border-border bg-surface p-4 sm:p-5">
      <h3 id="profile-heading" className="text-base font-semibold">
        Profile
      </h3>
      <p className="mt-1 text-sm text-muted">
        Usernames can be changed once every 30 days.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-4 max-w-md space-y-4">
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
          error={errors.username?.message}
          {...register("username")}
        />
        <div className="min-w-0 space-y-1">
          <label htmlFor="field-bio" className="block text-sm font-medium">
            Bio
          </label>
          <textarea
            id="field-bio"
            rows={3}
            maxLength={500}
            className="w-full min-w-0 rounded-md border border-border-strong bg-surface px-3 py-2 text-base transition-colors duration-150 sm:text-sm"
            {...register("bio")}
          />
          {errors.bio ? <p className="text-xs text-danger">{errors.bio.message}</p> : null}
        </div>

        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
            {isSubmitting ? "Saving…" : "Save changes"}
          </Button>
          {status !== null ? (
            <p role="status" className="break-words text-sm text-muted">
              {status}
            </p>
          ) : null}
        </div>
      </form>
    </section>
  );
}

function PasswordSection() {
  const change = useChangePassword();
  const navigate = useNavigate();
  const [status, setStatus] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PasswordForm>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setStatus(null);
    try {
      await change.mutateAsync(values);
      reset();
      navigate("/login?changed=1", { replace: true });
    } catch (error) {
      if (error instanceof ApiRequestError && error.details !== undefined) {
        for (const [field, message] of Object.entries(error.details)) {
          if (field === "currentPassword" || field === "newPassword") {
            setError(field, { message });
          }
        }
        return;
      }
      setStatus(error instanceof Error ? error.message : "Could not change the password.");
    }
  });

  return (
    <section aria-labelledby="password-heading" className="rounded-lg border border-border bg-surface p-4 sm:p-5">
      <h3 id="password-heading" className="text-base font-semibold">
        Password
      </h3>
      <p className="mt-1 text-sm text-muted">
        Changing your password signs out every device, including this one.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-4 max-w-md space-y-4">
        <Field
          label="Current password"
          type="password"
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register("currentPassword")}
        />
        <Field
          label="New password"
          type="password"
          autoComplete="new-password"
          error={errors.newPassword?.message}
          {...register("newPassword")}
        />
        <Field
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        {status !== null ? (
          <p role="alert" className="text-sm text-danger">
            {status}
          </p>
        ) : null}

        <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting ? "Changing…" : "Change password"}
        </Button>
      </form>
    </section>
  );
}

function EmailSection() {
  const { data: user } = useCurrentUser();
  const request = useRequestEmailChange();
  const [status, setStatus] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EmailForm>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: { newEmail: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setStatus(null);
    try {
      await request.mutateAsync(values.newEmail);
      reset();
      setStatus("Check the new address for a confirmation link. Your current email is unchanged for now.");
    } catch (error) {
      if (error instanceof ApiRequestError && error.details !== undefined) {
        for (const [field, message] of Object.entries(error.details)) {
          if (field === "newEmail") {
            setError("newEmail", { message });
          }
        }
        return;
      }
      setStatus(error instanceof Error ? error.message : "Could not start the email change.");
    }
  });

  return (
    <section aria-labelledby="email-heading" className="rounded-lg border border-border bg-surface p-4 sm:p-5">
      <h3 id="email-heading" className="text-base font-semibold">
        Email address
      </h3>
      <p className="mt-1 break-words text-sm text-muted">
        Current address: {user?.email ?? "…"}. The new address must be confirmed from a link we send to it.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-4 max-w-md space-y-4">
        <Field
          label="New email address"
          type="email"
          autoComplete="email"
          error={errors.newEmail?.message}
          {...register("newEmail")}
        />

        {status !== null ? (
          <p role="status" className="break-words text-sm text-muted">
            {status}
          </p>
        ) : null}

        <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting ? "Sending…" : "Send confirmation link"}
        </Button>
      </form>
    </section>
  );
}

function DangerSection() {
  const { data: user } = useCurrentUser();
  const remove = useDeleteAccount();
  const navigate = useNavigate();
  const [status, setStatus] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DeleteForm>({
    resolver: zodResolver(deleteAccountSchema),
    defaultValues: { password: "", confirmUsername: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setStatus(null);
    try {
      await remove.mutateAsync(values);
      navigate("/login", { replace: true });
    } catch (error) {
      if (error instanceof ApiRequestError && error.details !== undefined) {
        for (const [field, message] of Object.entries(error.details)) {
          if (field === "password" || field === "confirmUsername") {
            setError(field, { message });
          }
        }
        return;
      }
      setStatus(error instanceof Error ? error.message : "Could not delete the account.");
    }
  });

  return (
    <section aria-labelledby="danger-heading" className="rounded-lg border border-danger/40 bg-surface p-4 sm:p-5">
      <h3 id="danger-heading" className="text-base font-semibold text-danger">
        Delete account
      </h3>
      <p className="mt-1 text-sm text-muted">
        This marks your account as deleted, signs out every device, soft-deletes your files and
        folders and revokes share links. Payment records are kept without your name.
      </p>

      <form onSubmit={onSubmit} noValidate className="mt-4 max-w-md space-y-4">
        <Field
          label={`Type your username (${user?.username ?? ""}) to confirm`}
          type="text"
          autoComplete="off"
          error={errors.confirmUsername?.message}
          {...register("confirmUsername")}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />

        {status !== null ? (
          <p role="alert" className="text-sm text-danger">
            {status}
          </p>
        ) : null}

        <Button type="submit" variant="danger" disabled={isSubmitting} className="w-full sm:w-auto">
          {isSubmitting ? "Deleting…" : "Delete my account"}
        </Button>
      </form>
    </section>
  );
}

function SessionsSection() {
  const { data: sessions, isPending, isError } = useSessions();
  const revoke = useRevokeSession();

  return (
    <section aria-labelledby="sessions-heading" className="rounded-lg border border-border bg-surface p-4 sm:p-5">
      <h3 id="sessions-heading" className="text-base font-semibold">
        Signed-in devices
      </h3>
      <p className="mt-1 text-sm text-muted">Sign out a device you do not recognise.</p>

      {isPending ? <p className="mt-4 text-sm text-muted">Loading sessions…</p> : null}

      {isError ? (
        <p role="alert" className="mt-4 text-sm text-danger">
          Could not load your sessions.
        </p>
      ) : null}

      {sessions !== undefined ? (
        <ul className="mt-4 divide-y divide-border">
          {sessions.map((session) => (
            <li
              key={session.id}
              className="flex flex-col items-start gap-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium">
                  {session.current ? "This device" : "Other device"}
                </p>
                <p className="break-words text-xs text-muted">
                  Started {new Date(session.createdAt).toLocaleString()} · expires{" "}
                  {new Date(session.expiresAt).toLocaleDateString()}
                </p>
              </div>
              {session.current ? (
                <span className="shrink-0 text-xs text-success">Active</span>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full sm:w-auto"
                  disabled={revoke.isPending}
                  onClick={() => revoke.mutate(session.id)}
                >
                  Sign out
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function SettingsPage() {
  const { data: user } = useCurrentUser();

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h2 className="text-xl font-semibold sm:text-2xl">Account settings</h2>
        <p className="mt-1 break-words text-sm text-muted">
          {user ? `Signed in as ${user.email}` : "Manage your account details."}
        </p>
      </div>

      <ProfileSection />
      <AvatarSection />
      <EmailSection />
      <PasswordSection />
      <SessionsSection />
      <DangerSection />
    </div>
  );
}
