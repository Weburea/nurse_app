"use client";

import { useId } from "react";
import { Button, type ButtonVariant } from "./button";
import { useNativeDialog } from "./use-native-dialog";

type ConfirmDialogProps = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Use "danger" for actions such as Remove. */
  confirmVariant?: ButtonVariant;
};

/** Asks before an important action. Cancel gets focus first, so a stray tap is safe. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  text,
  confirmLabel,
  cancelLabel = "Cancel",
  confirmVariant = "primary",
}: ConfirmDialogProps) {
  const { ref, onBackdropClick } = useNativeDialog(open, onClose);
  const titleId = useId();
  const textId = useId();

  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={textId}
      onClose={onClose}
      onClick={onBackdropClick}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-card bg-card text-ink shadow-raised motion-safe:animate-fade-in"
    >
      <div className="flex flex-col gap-3 p-6">
        <h2 id={titleId} className="text-card-title font-semibold">
          {title}
        </h2>
        <p id={textId} className="text-body text-muted">
          {text}
        </p>
        <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} autoFocus>
            {cancelLabel}
          </Button>
          <Button
            variant={confirmVariant}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
