import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAccess, requireUser } from "@/lib/auth/session";
import { AppLock } from "./app-lock";

/**
 * Renders the screen only after the server has confirmed the session, the PIN
 * and the lock. The lock timer on the phone starts from the server's answer.
 */
export async function SignedInOnly({ children }: { children: ReactNode }) {
  await requireUser();
  const access = await getAccess();
  if (access.status !== "ok") redirect("/sign-in");
  return <AppLock lockInMs={access.lockInMs}>{children}</AppLock>;
}
