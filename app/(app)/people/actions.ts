"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { findLookAlikes, savePerson, setPersonActive, type LookAlike } from "@/lib/db/people";
import { formErrors, personInput } from "@/lib/people/form";

export type SaveState =
  | { status: "saved"; id: string }
  | { status: "invalid"; errors: Record<string, string> }
  | { status: "look-alikes"; lookAlikes: LookAlike[] }
  | { status: "not-found" };

/** Add (personId null) or edit. The nurse's role and every field are checked here. */
export async function savePersonAction(personId: string | null, values: unknown): Promise<SaveState> {
  const nurse = await requireRole("nurse");
  const id = personId === null ? null : z.guid().safeParse(personId);
  if (id && !id.success) return { status: "not-found" };

  const parsed = personInput.safeParse(values);
  if (!parsed.success) return { status: "invalid", errors: formErrors(parsed.error) };

  const result = await savePerson(nurse, parsed.data, id ? id.data : null);
  if (result.ok) {
    revalidatePath("/people");
    return { status: "saved", id: result.id };
  }
  if ("lookAlikes" in result) return { status: "look-alikes", lookAlikes: result.lookAlikes };
  return { status: "not-found" };
}

/** Shows a warning while typing a new name, before saving. */
export async function checkNameAction(fullName: string, excludeId: string | null): Promise<LookAlike[]> {
  const nurse = await requireRole("nurse");
  const name = z.string().trim().min(2).max(100).safeParse(fullName);
  const exclude = excludeId === null ? null : z.guid().safeParse(excludeId);
  if (!name.success || (exclude && !exclude.success)) return [];
  return findLookAlikes(nurse, name.data, exclude ? exclude.data : null);
}

export async function setActiveAction(personId: string, active: boolean): Promise<{ ok: boolean }> {
  const nurse = await requireRole("nurse");
  const id = z.guid().safeParse(personId);
  if (!id.success || typeof active !== "boolean") return { ok: false };
  const ok = await setPersonActive(nurse, id.data, active);
  revalidatePath("/people");
  revalidatePath(`/people/${id.data}`);
  return { ok };
}
