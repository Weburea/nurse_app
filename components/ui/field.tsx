import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { ChevronDown, CircleAlert, CircleHelp } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * "error" blocks saving. "unclear" marks something the assistant was not sure
 * about, so the nurse checks it before saving.
 */
export type FieldState = "normal" | "error" | "unclear";

type FieldFrameProps = {
  id: string;
  label: string;
  hint?: string;
  state?: FieldState;
  message?: string;
  optional?: boolean;
  children: ReactNode;
};

const controlBase =
  "w-full rounded-control border bg-card px-4 text-body text-ink placeholder:text-muted " +
  "disabled:cursor-not-allowed disabled:bg-strip disabled:text-muted";

function stateClasses(state: FieldState): string {
  if (state === "error") return "border-alert border-2";
  if (state === "unclear") return "border-waiting border-2 bg-waiting-soft";
  return "border-line-strong";
}

function describedBy(id: string, hint?: string, message?: string): string | undefined {
  const ids = [hint && `${id}-hint`, message && `${id}-message`].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

function FieldFrame({ id, label, hint, state = "normal", message, optional, children }: FieldFrameProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label font-medium text-ink">
        {label}
        {optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {hint && (
        <p id={`${id}-hint`} className="text-label text-muted">
          {hint}
        </p>
      )}
      {children}
      {message && state !== "normal" && (
        <p
          id={`${id}-message`}
          className={cn(
            "flex items-start gap-1.5 text-label font-medium",
            state === "error" ? "text-alert" : "text-waiting",
          )}
        >
          {state === "error" ? (
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          ) : (
            <CircleHelp aria-hidden className="mt-0.5 size-4 shrink-0" />
          )}
          {message}
        </p>
      )}
    </div>
  );
}

type SharedProps = {
  id: string;
  label: string;
  hint?: string;
  state?: FieldState;
  message?: string;
  optional?: boolean;
};

export function TextField({
  id,
  label,
  hint,
  state = "normal",
  message,
  optional,
  className,
  ...rest
}: SharedProps & Omit<InputHTMLAttributes<HTMLInputElement>, "id">) {
  return (
    <FieldFrame {...{ id, label, hint, state, message, optional }}>
      <input
        id={id}
        aria-invalid={state === "error" || undefined}
        aria-describedby={describedBy(id, hint, message)}
        className={cn(controlBase, "min-h-12", stateClasses(state), className)}
        {...rest}
      />
    </FieldFrame>
  );
}

export function TextArea({
  id,
  label,
  hint,
  state = "normal",
  message,
  optional,
  className,
  rows = 4,
  ...rest
}: SharedProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id">) {
  return (
    <FieldFrame {...{ id, label, hint, state, message, optional }}>
      <textarea
        id={id}
        rows={rows}
        aria-invalid={state === "error" || undefined}
        aria-describedby={describedBy(id, hint, message)}
        className={cn(controlBase, "py-3", stateClasses(state), className)}
        {...rest}
      />
    </FieldFrame>
  );
}

export function SelectField({
  id,
  label,
  hint,
  state = "normal",
  message,
  optional,
  className,
  children,
  ...rest
}: SharedProps & Omit<SelectHTMLAttributes<HTMLSelectElement>, "id">) {
  return (
    <FieldFrame {...{ id, label, hint, state, message, optional }}>
      <div className="relative">
        <select
          id={id}
          aria-invalid={state === "error" || undefined}
          aria-describedby={describedBy(id, hint, message)}
          className={cn(controlBase, "min-h-12 appearance-none pr-11", stateClasses(state), className)}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-muted"
        />
      </div>
    </FieldFrame>
  );
}
