import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth/session";

/** Renders the screen only after the server has confirmed the session. */
export async function SignedInOnly({ children }: { children: ReactNode }) {
  await requireUser();
  return <>{children}</>;
}
