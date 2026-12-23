"use client";

import { ConnectionProblem } from "@/components/connection-problem";

export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ConnectionProblem error={error} retry={retry} />;
}
