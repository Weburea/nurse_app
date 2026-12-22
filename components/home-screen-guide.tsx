"use client";

import { useSyncExternalStore } from "react";
import { MonitorSmartphone, Share, EllipsisVertical, SquarePlus } from "lucide-react";

type Device = "iphone" | "android" | "other";

function detectDevice(): Device {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1)) return "iphone";
  if (/Android/.test(ua)) return "android";
  return "other";
}

const noSubscribe = () => () => undefined;

/** Shows how to add the app to the home screen, starting with this phone's steps. */
export function HomeScreenGuide() {
  const device = useSyncExternalStore(noSubscribe, detectDevice, () => "other" as Device);
  const installed = useSyncExternalStore(
    noSubscribe,
    () => window.matchMedia("(display-mode: standalone)").matches,
    () => false,
  );

  if (installed) {
    return (
      <p className="rounded-control bg-good-soft p-4 text-body text-good">
        You are already using the app from the home screen.
      </p>
    );
  }

  const iphone = (
    <section className="flex flex-col gap-2">
      <h3 className="text-body font-semibold text-ink">On iPhone (Safari)</h3>
      <ol className="flex list-decimal flex-col gap-2 pl-5 text-body text-ink">
        <li>
          Tap the Share button <Share aria-label="Share" className="inline size-4 align-text-bottom" /> at the bottom.
        </li>
        <li>
          Scroll down and tap <strong>Add to Home Screen</strong>{" "}
          <SquarePlus aria-hidden className="inline size-4 align-text-bottom" />.
        </li>
        <li>If you see Open as Web App, leave it on. Tap Add.</li>
        <li>Open the app from its new icon. Reminders on iPhone only work this way.</li>
      </ol>
    </section>
  );

  const android = (
    <section className="flex flex-col gap-2">
      <h3 className="text-body font-semibold text-ink">On Android (Chrome)</h3>
      <ol className="flex list-decimal flex-col gap-2 pl-5 text-body text-ink">
        <li>
          Tap the menu <EllipsisVertical aria-label="menu" className="inline size-4 align-text-bottom" /> at the top
          right.
        </li>
        <li>
          Tap <strong>Add to home screen</strong>, then <strong>Install</strong>.
        </li>
        <li>Open the app from its new icon.</li>
      </ol>
    </section>
  );

  return (
    <div className="flex flex-col gap-5">
      <p className="flex items-start gap-2 text-body text-muted">
        <MonitorSmartphone aria-hidden className="mt-0.5 size-5 shrink-0 text-navy" />
        Add the app to your home screen so it opens like a normal app, without the browser bar.
      </p>
      {device === "android" ? (
        <>
          {android}
          {iphone}
        </>
      ) : (
        <>
          {iphone}
          {android}
        </>
      )}
    </div>
  );
}
