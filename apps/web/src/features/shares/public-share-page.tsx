import { Download, File as FileIcon, Lock } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { API_PREFIX } from "@cloudvault/shared";
import { ApiRequestError } from "@/lib/api-client";
import { usePublicShare, useVerifySharePassword } from "./shares-api";

function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(0)} MB`;
  return `${bytes} B`;
}

export function PublicSharePage() {
  const params = useParams<{ token: string }>();
  const token = params.token ?? "";
  const share = usePublicShare(token);
  const verify = useVerifySharePassword(token);
  const [password, setPassword] = useState("");
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const handleVerify = async () => {
    setVerifyError(null);
    try {
      await verify.mutateAsync(password);
      setPassword("");
    } catch (caught) {
      setVerifyError(caught instanceof Error ? caught.message : "Incorrect password.");
    }
  };

  const isPasswordRequired =
    share.isError &&
    share.error instanceof ApiRequestError &&
    share.error.code === "SHARE_PASSWORD_REQUIRED";

  if (token === "") {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <EmptyState icon={FileIcon} title="Invalid link" description="This share link is not valid." />
      </div>
    );
  }

  if (isPasswordRequired) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="w-full max-w-sm space-y-4 rounded-lg border border-border bg-surface p-5">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-muted" strokeWidth={1.75} aria-hidden="true" />
            <h1 className="text-lg font-semibold">Password required</h1>
          </div>
          <p className="text-sm text-muted">Enter the password to view this shared file.</p>
          <Field
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {verifyError !== null ? (
            <p role="alert" className="text-sm text-danger">{verifyError}</p>
          ) : null}
          <Button className="w-full" onClick={() => void handleVerify()} disabled={verify.isPending}>
            {verify.isPending ? "Verifying…" : "Unlock"}
          </Button>
        </div>
      </div>
    );
  }

  if (share.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <p className="text-sm text-muted">Loading shared file…</p>
      </div>
    );
  }

  if (share.isError) {
    const message =
      share.error instanceof ApiRequestError ? share.error.message : "This share link is not available.";
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <EmptyState icon={FileIcon} title="Share unavailable" description={message} />
      </div>
    );
  }

  const data = share.data;
  if (data === undefined) {
    return null;
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md space-y-4 rounded-lg border border-border bg-surface p-5">
        <h1 className="text-lg font-semibold break-words">{data.fileName}</h1>
        <dl className="space-y-1 text-sm text-muted">
          <div className="flex justify-between gap-2">
            <dt>Type</dt>
            <dd className="truncate">{data.mimeType}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Size</dt>
            <dd>{formatBytes(data.size)}</dd>
          </div>
          {data.expiresAt !== null ? (
            <div className="flex justify-between gap-2">
              <dt>Expires</dt>
              <dd>{new Date(data.expiresAt).toLocaleString()}</dd>
            </div>
          ) : null}
          {data.downloadLimit !== null ? (
            <div className="flex justify-between gap-2">
              <dt>Downloads</dt>
              <dd>
                {data.downloadCount} / {data.downloadLimit}
              </dd>
            </div>
          ) : null}
        </dl>
        <Button
          className="w-full"
          onClick={() => {
            window.open(`${API_PREFIX}/shares/${token}/download`, "_blank");
          }}
        >
          <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Download
        </Button>
      </div>
    </div>
  );
}