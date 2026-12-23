import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { CurrentUser } from "@/lib/auth/access";
import { can } from "@/lib/auth/roles";
import { db } from "./client";
import { NotAllowedError } from "./people";
import * as schema from "./schema";
import { writeAs } from "./write";

const { quickChoices } = schema;
type Database = NodePgDatabase<typeof schema>;

export const CHOICE_LISTS = ["complaint", "place", "cause", "first_aid", "follow_up"] as const;
export type ChoiceList = (typeof CHOICE_LISTS)[number];

export const LIST_NAMES: Record<ChoiceList, string> = {
  complaint: "Complaints",
  place: "Places",
  cause: "Causes",
  first_aid: "First aid",
  follow_up: "Follow-up",
};

export type QuickChoice = { id: string; label: string; active: boolean };
export type QuickChoices = Record<ChoiceList, QuickChoice[]>;

function mustBeNurse(viewer: CurrentUser) {
  if (!can(viewer.role, "logAndEditVisits")) throw new NotAllowedError();
}

/** All lists in the nurse's order. Hidden items are included only when asked for. */
export async function getQuickChoices(viewer: CurrentUser, includeHidden = false, database: Database = db): Promise<QuickChoices> {
  mustBeNurse(viewer);
  const rows = await database
    .select({ id: quickChoices.id, list: quickChoices.list, label: quickChoices.label, active: quickChoices.active })
    .from(quickChoices)
    .where(includeHidden ? undefined : eq(quickChoices.active, true))
    .orderBy(asc(quickChoices.sortOrder), asc(quickChoices.label));
  const result = Object.fromEntries(CHOICE_LISTS.map((l) => [l, [] as QuickChoice[]])) as QuickChoices;
  for (const r of rows) {
    if ((CHOICE_LISTS as readonly string[]).includes(r.list)) {
      result[r.list as ChoiceList].push({ id: r.id, label: r.label, active: r.active });
    }
  }
  return result;
}

export type ChoiceResult = { ok: true } | { ok: false; message: string };

export async function addChoice(viewer: CurrentUser, list: ChoiceList, label: string, database: Database = db): Promise<ChoiceResult> {
  mustBeNurse(viewer);
  const clean = label.trim().replace(/\s+/g, " ");
  return writeAs(
    viewer.id,
    async (tx) => {
      const [existing] = await tx
        .select({ id: quickChoices.id, active: quickChoices.active })
        .from(quickChoices)
        .where(and(eq(quickChoices.list, list), sql`lower(${quickChoices.label}) = lower(${clean})`));
      if (existing?.active) return { ok: false, message: `"${clean}" is already in the list.` } as const;
      if (existing) {
        await tx.update(quickChoices).set({ active: true }).where(eq(quickChoices.id, existing.id));
        return { ok: true } as const;
      }
      const [{ next }] = await tx
        .select({ next: sql<number>`coalesce(max(${quickChoices.sortOrder}), 0) + 10` })
        .from(quickChoices)
        .where(eq(quickChoices.list, list));
      await tx.insert(quickChoices).values({ list, label: clean, sortOrder: next });
      return { ok: true } as const;
    },
    database,
  );
}

export async function renameChoice(viewer: CurrentUser, id: string, label: string, database: Database = db): Promise<ChoiceResult> {
  mustBeNurse(viewer);
  const clean = label.trim().replace(/\s+/g, " ");
  return writeAs(
    viewer.id,
    async (tx) => {
      const [current] = await tx.select({ list: quickChoices.list }).from(quickChoices).where(eq(quickChoices.id, id));
      if (!current) return { ok: false, message: "That item was not found." } as const;
      const [clash] = await tx
        .select({ id: quickChoices.id })
        .from(quickChoices)
        .where(and(eq(quickChoices.list, current.list), sql`lower(${quickChoices.label}) = lower(${clean})`, sql`${quickChoices.id} <> ${id}`));
      if (clash) return { ok: false, message: `"${clean}" is already in the list.` } as const;
      await tx.update(quickChoices).set({ label: clean }).where(eq(quickChoices.id, id));
      return { ok: true } as const;
    },
    database,
  );
}

/** Hidden items leave New visit but stay in old visits and in the history. Nothing is deleted. */
export async function setChoiceActive(viewer: CurrentUser, id: string, active: boolean, database: Database = db): Promise<ChoiceResult> {
  mustBeNurse(viewer);
  await writeAs(viewer.id, (tx) => tx.update(quickChoices).set({ active }).where(eq(quickChoices.id, id)), database);
  return { ok: true };
}

/** Swaps an item with its neighbour, so the most used can sit first. */
export async function moveChoice(viewer: CurrentUser, id: string, direction: "up" | "down", database: Database = db): Promise<ChoiceResult> {
  mustBeNurse(viewer);
  return writeAs(
    viewer.id,
    async (tx) => {
      const [item] = await tx.select().from(quickChoices).where(eq(quickChoices.id, id));
      if (!item) return { ok: false, message: "That item was not found." } as const;
      const siblings = await tx
        .select({ id: quickChoices.id, sortOrder: quickChoices.sortOrder })
        .from(quickChoices)
        .where(eq(quickChoices.list, item.list))
        .orderBy(asc(quickChoices.sortOrder), asc(quickChoices.label));
      const i = siblings.findIndex((s) => s.id === id);
      const j = direction === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= siblings.length) return { ok: true } as const;
      // Renumber the list so the swap always works, even if two items shared a number.
      const order = siblings.map((s) => s.id);
      [order[i], order[j]] = [order[j], order[i]];
      for (const [n, sid] of order.entries()) {
        await tx.update(quickChoices).set({ sortOrder: (n + 1) * 10 }).where(eq(quickChoices.id, sid));
      }
      return { ok: true } as const;
    },
    database,
  );
}
