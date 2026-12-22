"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { requireUser } from "./session";

/** Ends this device's session. Also used by "Use my password instead" on the PIN screen. */
export async function signOutHere(): Promise<void> {
  await auth.api.signOut({ headers: await headers() });
  redirect("/sign-in?notice=signed-out");
}

/** For a lost phone: ends every session of this user, including this one. */
export async function signOutEverywhere(): Promise<void> {
  await requireUser();
  await auth.api.revokeSessions({ headers: await headers() });
  redirect("/sign-in?notice=signed-out-all");
}
