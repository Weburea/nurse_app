"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { addChoice, CHOICE_LISTS, moveChoice, renameChoice, setChoiceActive, type ChoiceResult } from "@/lib/db/quick-choices";

const label = z.string().trim().min(1, "Type a name").max(80, "Use 80 characters or fewer");

function done(result: ChoiceResult): ChoiceResult {
  revalidatePath("/more/quick-choices");
  revalidatePath("/visits/new");
  return result;
}

export async function addChoiceAction(list: string, text: string): Promise<ChoiceResult> {
  const nurse = await requireRole("nurse");
  const l = z.enum(CHOICE_LISTS).safeParse(list);
  const t = label.safeParse(text);
  if (!l.success) return { ok: false, message: "Unknown list." };
  if (!t.success) return { ok: false, message: t.error.issues[0]?.message ?? "Type a name" };
  return done(await addChoice(nurse, l.data, t.data));
}

export async function renameChoiceAction(id: string, text: string): Promise<ChoiceResult> {
  const nurse = await requireRole("nurse");
  const i = z.guid().safeParse(id);
  const t = label.safeParse(text);
  if (!i.success) return { ok: false, message: "That item was not found." };
  if (!t.success) return { ok: false, message: t.error.issues[0]?.message ?? "Type a name" };
  return done(await renameChoice(nurse, i.data, t.data));
}

export async function setChoiceActiveAction(id: string, active: boolean): Promise<ChoiceResult> {
  const nurse = await requireRole("nurse");
  const i = z.guid().safeParse(id);
  if (!i.success || typeof active !== "boolean") return { ok: false, message: "That item was not found." };
  return done(await setChoiceActive(nurse, i.data, active));
}

export async function moveChoiceAction(id: string, direction: string): Promise<ChoiceResult> {
  const nurse = await requireRole("nurse");
  const i = z.guid().safeParse(id);
  const d = z.enum(["up", "down"]).safeParse(direction);
  if (!i.success || !d.success) return { ok: false, message: "That item was not found." };
  return done(await moveChoice(nurse, i.data, d.data));
}
