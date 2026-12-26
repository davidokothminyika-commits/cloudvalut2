import { zodResolver } from "@hookform/resolvers/zod";
import { fileNameSchema, folderNameSchema } from "@cloudvault/shared";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { ApiRequestError } from "@/lib/api-client";

const nameFormSchema = z.object({ name: z.string() });

type NameFormValues = z.infer<typeof nameFormSchema>;

interface NameDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  label: string;
  submitLabel: string;
  initialValue?: string;
  field: "file" | "folder";
  hint?: string;
  /** Runs the mutation. Rejections are shown inside the dialog. */
  onSubmit: (name: string) => Promise<void>;
}

/** Shared form dialog for creating or renaming a file or folder. */
export function NameDialog({
  open,
  onClose,
  title,
  label,
  submitLabel,
  initialValue = "",
  field,
  hint,
  onSubmit,
}: NameDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const nameSchema = field === "folder" ? folderNameSchema : fileNameSchema;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<NameFormValues>({
    resolver: zodResolver(
      nameFormSchema.superRefine((values, ctx) => {
        const result = nameSchema.safeParse(values.name);
        if (!result.success) {
          ctx.addIssue({
            code: "custom",
            path: ["name"],
            message: result.error.issues[0]?.message ?? `Invalid ${field} name`,
          });
        }
      }),
    ),
    defaultValues: { name: initialValue },
  });

  useEffect(() => {
    if (open) {
      reset({ name: initialValue });
      setServerError(null);
    }
  }, [open, initialValue, reset]);

  const submit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      await onSubmit(values.name);
      onClose();
    } catch (error) {
      if (error instanceof ApiRequestError) {
        if (error.details?.name !== undefined) {
          setError("name", { message: error.details.name });
          return;
        }
        setServerError(error.message);
        return;
      }
      setServerError(error instanceof Error ? error.message : "The request failed. Try again.");
    }
  });

  return (
    <Dialog open={open} onClose={onClose} title={title} size="sm">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field
          label={label}
          type="text"
          autoComplete="off"
          autoFocus
          hint={hint}
          error={errors.name?.message}
          {...register("name")}
        />

        {serverError !== null ? (
          <p role="alert" className="break-words text-sm text-danger">
            {serverError}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} className="w-full sm:w-auto">
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
            {isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
