"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/session";
import { importLookAlikes, importPeople, undoImport } from "@/lib/db/imports";
import type { LookAlike } from "@/lib/db/people";
import { importRequestSchema } from "@/lib/import/schema";

const namesSchema = z
  .array(z.object({ rowNumber: z.number().int().min(1), fullName: z.string().trim().max(100) }))
  .max(1000);

/** People already in the app with a name like a row in the file. */
export async function checkLookAlikesAction(rows: unknown): Promise<Record<number, LookAlike[]>> {
  const nurse = await requireRole("nurse");
  const parsed = namesSchema.safeParse(rows);
  if (!parsed.success) return {};
  return importLookAlikes(nurse, parsed.data.filter((r) => r.fullName.length >= 2));
}

export type ImportResult = { ok: true; batchId: string; count: number } | { ok: false; message: string };

export async function importAction(request: unknown): Promise<ImportResult> {
  const nurse = await requireRole("nurse");
  const parsed = importRequestSchema.safeParse(request);
  if (!parsed.success) {
    return { ok: false, message: "Some rows could not be checked. Go back to the check step and look at the rows marked in red." };
  }
  const batchId = await importPeople(nurse, parsed.data);
  revalidatePath("/people");
  return { ok: true, batchId, count: parsed.data.people.length };
}

const UNDO_PROBLEMS = {
  "not-found": "This import was not found.",
  "already-undone": "This import has already been undone.",
  "has-visits": "Visits have been logged for people from this import, so it cannot be undone as a whole. Mark people as left instead.",
} as const;

export async function undoImportAction(batchId: string): Promise<{ ok: true; removed: number } | { ok: false; message: string }> {
  const nurse = await requireRole("nurse");
  const id = z.guid().safeParse(batchId);
  if (!id.success) return { ok: false, message: UNDO_PROBLEMS["not-found"] };
  const result = await undoImport(nurse, id.data);
  revalidatePath("/people");
  revalidatePath("/people/import");
  return result.ok ? result : { ok: false, message: UNDO_PROBLEMS[result.reason] };
}
