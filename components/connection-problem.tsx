"use client";

import { useEffect } from "react";
import { RotateCw, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * Shown when a page cannot load, most often because the internet dropped.
 * Plain words, no technical details, and a way to try again.
 */
export function ConnectionProblem({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    // Logged for the developer. Never shown to the nurse, and holds no health details.
    console.error("Page could not load:", error instanceof Error ? error.message : error);
  }, [error]);

  return (
    <Card>
      <EmptyState
        icon={<WifiOff />}
        title="The records could not be reached"
        text="This usually means the internet connection dropped. Check the Wi-Fi or mobile data, then try again. Nothing you saved has been lost."
        action={
          <Button onClick={retry} icon={<RotateCw aria-hidden className="size-5" />}>
            Try again
          </Button>
        }
      />
    </Card>
  );
}
