"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { stillHereAction } from "@/lib/auth/pin-actions";
import { UnlockForm } from "./unlock-form";

const PING_EVERY_MS = 30 * 1000;
const CHECK_EVERY_MS = 15 * 1000;
const ACTIVITY = ["pointerdown", "keydown", "touchstart", "wheel"] as const;

/**
 * Locks the screen after 10 minutes without use. The page stays underneath,
 * so typed text is still there after unlocking. The server keeps the same
 * clock, so a refresh or a direct call while locked is refused there too.
 */
export function AppLock({ lockInMs, children }: { lockInMs: number; children: ReactNode }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [locked, setLocked] = useState(false);
  const lockAt = useRef(0);
  const lastPing = useRef(0);

  const lock = useCallback(() => setLocked(true), []);

  // The server says how long is left. Counting from now avoids differences between clocks.
  useEffect(() => {
    lockAt.current = Date.now() + lockInMs;
    lastPing.current = Date.now();
  }, [lockInMs]);

  useEffect(() => {
    if (locked) return;

    function onActivity() {
      const now = Date.now();
      if (now >= lockAt.current) return lock();
      if (now - lastPing.current < PING_EVERY_MS) return;
      lastPing.current = now;
      stillHereAction().then((answer) => {
        if (answer.status === "ok") lockAt.current = Date.now() + answer.lockInMs;
        else if (answer.status === "locked") lock();
        else router.replace(answer.status === "needs-pin" ? "/setup-pin" : "/sign-in");
      });
    }

    function check() {
      if (Date.now() >= lockAt.current) lock();
    }

    ACTIVITY.forEach((name) => window.addEventListener(name, onActivity, { passive: true }));
    // Phones pause timers while asleep, so also check when the app comes back.
    document.addEventListener("visibilitychange", check);
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    return () => {
      ACTIVITY.forEach((name) => window.removeEventListener(name, onActivity));
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(timer);
    };
  }, [locked, lock, router]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (locked && !d.open) d.showModal();
    if (!locked && d.open) d.close();
  }, [locked]);

  return (
    <>
      {children}
      <dialog
        ref={dialog}
        aria-label="App locked"
        // Escape must not close the lock.
        onCancel={(e) => e.preventDefault()}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-page p-0 backdrop:bg-page"
      >
        {locked && (
          <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
            <UnlockForm
              onUnlocked={(ms) => {
                lockAt.current = Date.now() + ms;
                lastPing.current = Date.now();
                setLocked(false);
              }}
            />
          </div>
        )}
      </dialog>
    </>
  );
}
