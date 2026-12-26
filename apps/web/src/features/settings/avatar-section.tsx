import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { API_PREFIX } from "@cloudvault/shared";
import { ApiRequestError } from "@/lib/api-client";
import { useCurrentUser } from "@/features/auth/auth-api";
import { useDeleteAvatar, useUploadAvatar } from "./settings-api";

export function AvatarSection() {
  const { data: user } = useCurrentUser();
  const upload = useUploadAvatar();
  const remove = useDeleteAvatar();
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  if (user === null || user === undefined) {
    return null;
  }

  const pickFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file === undefined) {
      return;
    }
    setError(null);
    void upload.mutateAsync(file).catch((caught: unknown) => {
      setError(caught instanceof ApiRequestError ? caught.message : "Could not upload the avatar.");
    });
  };

  return (
    <section aria-labelledby="avatar-heading" className="rounded-lg border border-border bg-surface p-4 sm:p-5">
      <h3 id="avatar-heading" className="text-base font-semibold">Avatar</h3>
      <p className="mt-1 text-sm text-muted">Your avatar is shown in the account menu.</p>
      {user.hasAvatar ? (
        <div className="mt-4">
          <img
            src={`${API_PREFIX}/users/me/avatar`}
            alt="Your avatar"
            className="h-24 w-24 rounded-full object-cover"
          />
        </div>
      ) : null}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label="Avatar image"
        onChange={pickFile}
      />
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-start">
        <Button onClick={() => inputRef.current?.click()}>Choose image</Button>
        {user.hasAvatar ? (
          <Button
            variant="secondary"
            onClick={() => {
              setError(null);
              void remove.mutateAsync().catch((caught: unknown) => {
                setError(caught instanceof ApiRequestError ? caught.message : "Could not remove the avatar.");
              });
            }}
          >
            Remove avatar
          </Button>
        ) : null}
      </div>
      {error !== null ? (
        <p role="alert" className="mt-2 break-words text-sm text-danger">{error}</p>
      ) : null}
    </section>
  );
}
