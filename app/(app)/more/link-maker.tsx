"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { Check, Copy, Link as LinkIcon, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MadeLink } from "./actions";

type LinkMakerProps = {
  buttonLabel: string;
  /** Who the link is for, so the nurse sends it to the right person. */
  forWhom: string;
  makeLink: () => Promise<MadeLink>;
};

export function LinkMaker({ buttonLabel, forWhom, makeLink }: LinkMakerProps) {
  const [result, setResult] = useState<MadeLink | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();
  // The phone's share menu exists only in some browsers, and never on the server.
  const canShare = useSyncExternalStore(
    () => () => undefined,
    () => typeof navigator.share === "function",
    () => false,
  );

  function create() {
    setCopied(false);
    startTransition(async () => setResult(await makeLink()));
  }

  async function copy(url: string) {
    await navigator.clipboard.writeText(url);
    setCopied(true);
  }

  return (
    <div className="flex flex-col gap-3">
      <Button variant="secondary" onClick={create} loading={pending} icon={<LinkIcon aria-hidden className="size-5" />}>
        {buttonLabel}
      </Button>

      {result && !result.ok && (
        <p role="alert" className="text-label font-medium text-alert">
          {result.message}
        </p>
      )}

      {result?.ok && (
        <div role="status" className="flex flex-col gap-3 rounded-control bg-waiting-soft p-4">
          <p className="text-label text-waiting">
            Send this only to {forWhom}. It works once, until {result.until}.
          </p>
          <input
            readOnly
            value={result.url}
            aria-label="Link"
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-12 w-full rounded-control border border-line-strong bg-card px-3 text-label text-ink"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => copy(result.url)}
              icon={copied ? <Check aria-hidden className="size-5" /> : <Copy aria-hidden className="size-5" />}
            >
              {copied ? "Copied" : "Copy link"}
            </Button>
            {canShare && (
              <Button
                variant="secondary"
                onClick={() => navigator.share({ url: result.url }).catch(() => undefined)}
                icon={<Share2 aria-hidden className="size-5" />}
              >
                Share
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
