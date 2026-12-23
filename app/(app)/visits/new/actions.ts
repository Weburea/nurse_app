"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { createVisit, getVisitPerson, searchPeopleForVisit, type VisitPerson } from "@/lib/db/visits";
import { formErrors } from "@/lib/people/form";
import { visitInput } from "@/lib/visits/form";

export async function searchPeopleAction(q: string) {
  const nurse = await requireRole("nurse");
  const text = z.string().max(100).safeParse(q);
  return text.success ? searchPeopleForVisit(nurse, text.data) : [];
}

export async function visitPersonAction(personId: string): Promise<VisitPerson | null> {
  const nurse = await requireRole("nurse");
  const id = z.guid().safeParse(personId);
  return id.success ? getVisitPerson(nurse, id.data) : null;
}

export type SaveVisitState =
  | { status: "saved"; id: string; alreadySaved: boolean }
  | { status: "invalid"; errors: Record<string, string> }
  | { status: "confirm-time"; future: boolean; outsideHours: boolean }
  | { status: "person-not-found" };

export async function createVisitAction(values: unknown): Promise<SaveVisitState> {
  const nurse = await requireRole("nurse");
  const parsed = visitInput.safeParse(values);
  if (!parsed.success) return { status: "invalid", errors: formErrors(parsed.error) };

  const result = await createVisit(nurse, parsed.data);
  if (result.ok) {
    revalidatePath("/today");
    revalidatePath(`/people/${parsed.data.personId}`);
    return { status: "saved", id: result.id, alreadySaved: result.alreadySaved };
  }
  if (result.reason === "confirm-time") return { status: "confirm-time", future: result.future, outsideHours: result.outsideHours };
  return { status: "person-not-found" };
}
