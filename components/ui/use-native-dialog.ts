"use client";

import { useEffect, useRef, type MouseEvent } from "react";

/**
 * Opens and closes a native <dialog> from an `open` prop. The browser then
 * handles focus, the Escape key and hiding the page behind it.
 */
export function useNativeDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // A click on the dialog element itself is a click on the dimmed backdrop.
  function onBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  return { ref, onBackdropClick };
}
