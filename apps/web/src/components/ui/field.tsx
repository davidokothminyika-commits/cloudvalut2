import { useId, type InputHTMLAttributes, type ReactNode } from "react";

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  error?: string;
  hint?: ReactNode;
}

/**
 * Labelled input with an inline error message and aria wiring. Mobile uses
 * 16px text and a 44px height so iOS does not zoom the page on focus.
 */
export function Field({ label, error, hint, className = "", ...props }: FieldProps) {
  const generatedId = useId();
  const id = props.name !== undefined ? `field-${props.name}` : generatedId;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-text">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error !== undefined}
        aria-describedby={[hint !== undefined ? hintId : null, error !== undefined ? errorId : null]
          .filter((value) => value !== null)
          .join(" ") || undefined}
        className={[
          "h-11 w-full min-w-0 rounded-md border bg-surface px-3 text-base text-text transition-colors duration-150 sm:h-10 sm:text-sm",
          "placeholder:text-muted disabled:cursor-not-allowed disabled:bg-surface-muted",
          error !== undefined ? "border-danger" : "border-border-strong",
          className,
        ].join(" ")}
        {...props}
      />
      {hint !== undefined ? (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
      {error !== undefined ? (
        <p id={errorId} className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
