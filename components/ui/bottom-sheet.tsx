"use client";

import { useId, type ReactNode } from "react";
import { X } from "lucide-react";
import { IconButton } from "./icon-button";
import { useNativeDialog } from "./use-native-dialog";

type BottomSheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

/** Quick choices that slide up from the bottom, within thumb reach. Centred on desktop. */
export function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  const { ref, onBackdropClick } = useNativeDialog(open, onClose);
  const titleId = useId();

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={onBackdropClick}
      className="mx-auto mt-auto mb-0 max-h-[85dvh] w-full max-w-lg rounded-t-card bg-card text-ink shadow-raised motion-safe:animate-sheet-up md:my-auto md:rounded-card md:motion-safe:animate-fade-in"
    >
      <div className="flex flex-col gap-4 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-6">
        <div aria-hidden className="mx-auto h-1 w-10 rounded-full bg-line md:hidden" />
        <div className="flex items-center gap-3">
          <h2 id={titleId} className="flex-1 text-card-title font-semibold">
            {title}
          </h2>
          <IconButton label="Close" icon={<X />} onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>
  );
}
