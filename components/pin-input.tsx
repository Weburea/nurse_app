"use client";

import { forwardRef } from "react";
import { cn } from "@/lib/cn";

type PinInputProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Called once 6 numbers are typed. */
  onComplete?: (value: string) => void;
  error?: string;
  disabled?: boolean;
};

/** One real input, so the phone shows its number pad and screen readers read it. Dots show progress. */
export const PinInput = forwardRef<HTMLInputElement, PinInputProps>(function PinInput(
  { id, label, value, onChange, onComplete, error, disabled },
  ref,
) {
  return (
    <div className="flex flex-col items-center gap-3">
      <label htmlFor={id} className="text-body font-medium text-ink">
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        type="password"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        maxLength={6}
        disabled={disabled}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => {
          const digits = e.currentTarget.value.replace(/\D/g, "").slice(0, 6);
          onChange(digits);
          if (digits.length === 6) onComplete?.(digits);
        }}
        className={cn(
          "h-16 w-full max-w-xs rounded-control border-2 bg-card text-center text-number tracking-[0.6em] text-ink",
          error ? "border-alert" : "border-line-strong",
        )}
      />
      <div aria-hidden className="flex gap-3">
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className={cn("size-3 rounded-full", i < value.length ? "bg-navy" : "border border-line-strong")}
          />
        ))}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-center text-label font-medium text-alert">
          {error}
        </p>
      )}
    </div>
  );
});
