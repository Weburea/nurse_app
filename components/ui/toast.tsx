"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";

const SHOW_FOR_MS = 8000;

type ToastInput = {
  message: string;
  /** For example "Undo". */
  actionLabel?: string;
  onAction?: () => void;
};

type Toast = ToastInput & { id: number };

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast must be used inside ToastProvider");
  return show;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [paused, setPaused] = useState(false);

  const show = useCallback((input: ToastInput) => {
    setToast({ ...input, id: Date.now() });
  }, []);

  // Stays while touched or focused, so there is time to reach Undo.
  useEffect(() => {
    if (!toast || paused) return;
    const timer = setTimeout(() => setToast(null), SHOW_FOR_MS);
    return () => clearTimeout(timer);
  }, [toast, paused]);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+6rem)] z-50 flex justify-center px-4 md:bottom-6"
      >
        {toast && (
          <div
            key={toast.id}
            onPointerEnter={() => setPaused(true)}
            onPointerLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className="pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-control bg-navy py-1 pr-1 pl-4 text-white shadow-raised motion-safe:animate-fade-in"
          >
            <p className="flex-1 py-2 text-body">{toast.message}</p>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.();
                  setToast(null);
                }}
                className="min-h-11 rounded-control px-3 text-body font-semibold text-white underline underline-offset-4 hover:bg-navy-hover"
              >
                {toast.actionLabel}
              </button>
            )}
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setToast(null)}
              className="flex size-11 items-center justify-center rounded-control hover:bg-navy-hover"
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
