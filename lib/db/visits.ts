import "server-only";
import { and, asc, eq, gt, ilike, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { CurrentUser } from "@/lib/auth/access";
import { can } from "@/lib/auth/roles";
import { joinChoices, type VisitInput } from "@/lib/visits/form";
import { checkTime } from "@/lib/visits/rules";
import { db } from "./client";
import { NotAllowedError } from "./people";
import * as schema from "./schema";
import { writeAs } from "./write";

const { allergies, people, visits } = schema;
type Database = NodePgDatabase<typeof schema>;

function mustLogVisits(viewer: CurrentUser) {
  if (!can(viewer.role, "logAndEditVisits")) throw new NotAllowedError();
}

export type VisitPerson = {
  id: string;
  fullName: string;
  kind: string;
  className: string | null;
  allergyStatus: string;
  allergies: { substance: string; reaction: string | null }[];
  conditions: string | null;
};

/** People still at school whose name matches, for choosing who came in. */
export async function searchPeopleForVisit(viewer: CurrentUser, q: string, database: Database = db) {
  mustLogVisits(viewer);
  const text = q.trim().replace(/[\\%_]/g, "\\$&");
  if (text.length < 1) return [];
  return database
    .select({
      id: people.id,
      fullName: people.fullName,
      kind: people.kind,
      className: people.className,
      allergyStatus: people.allergyStatus,
    })
    .from(people)
    .where(and(eq(people.active, true), ilike(people.fullName, `%${text}%`)))
    .orderBy(asc(sql`lower(${people.fullName})`))
    .limit(10);
}

/** What the nurse must see as soon as she picks someone: allergies and conditions. */
export async function getVisitPerson(viewer: CurrentUser, personId: string, database: Database = db): Promise<VisitPerson | null> {
  mustLogVisits(viewer);
  const [person] = await database
    .select({
      id: people.id,
      fullName: people.fullName,
      kind: people.kind,
      className: people.className,
      allergyStatus: people.allergyStatus,
      conditions: people.conditions,
    })
    .from(people)
    .where(and(eq(people.id, personId), eq(people.active, true)))
    .limit(1);
  if (!person) return null;
  const listed = await database
    .select({ substance: allergies.substance, reaction: allergies.reaction })
    .from(allergies)
    .where(eq(allergies.personId, personId))
    .orderBy(asc(allergies.substance));
  return { ...person, allergies: listed };
}

export type CreateVisitResult =
  | { ok: true; id: string; alreadySaved: boolean }
  | { ok: false; reason: "person-not-found" }
  | { ok: false; reason: "confirm-time"; future: boolean; outsideHours: boolean };

/**
 * Saves a visit. A time in the future or outside school hours needs the nurse's
 * "yes". Pressing Save twice returns the first visit instead of adding another.
 */
export async function createVisit(
  viewer: CurrentUser,
  input: VisitInput,
  database: Database = db,
  now: Date = new Date(),
): Promise<CreateVisitResult> {
  mustLogVisits(viewer);
  const occurredAt = new Date(input.occurredAt);
  const time = checkTime(occurredAt, now);
  if ((time.future || time.outsideHours) && !input.timeConfirmed) {
    return { ok: false, reason: "confirm-time", ...time };
  }

  const complaint = joinChoices(input.complaints, input.otherComplaint) ?? "";

  return writeAs(
    viewer.id,
    async (tx) => {
      // One save at a time per person, so a double tap cannot slip two visits in together.
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${input.personId}))`);

      const [person] = await tx
        .select({ id: people.id })
        .from(people)
        .where(and(eq(people.id, input.personId), eq(people.active, true)))
        .limit(1);
      if (!person) return { ok: false, reason: "person-not-found" } as const;

      // The same visit, saved moments ago by the same nurse: return it instead of adding a copy.
      const [same] = await tx
        .select({ id: visits.id })
        .from(visits)
        .where(
          and(
            eq(visits.personId, input.personId),
            eq(visits.enteredBy, viewer.id),
            eq(visits.occurredAt, occurredAt),
            eq(visits.complaint, complaint),
            sql`${visits.removedAt} is null`,
            gt(visits.createdAt, sql`now() - interval '10 minutes'`),
          ),
        )
        .limit(1);
      if (same) return { ok: true, id: same.id, alreadySaved: true } as const;

      const [created] = await tx
        .insert(visits)
        .values({
          personId: input.personId,
          occurredAt,
          complaint,
          description: input.description || null,
          cause: input.cause || null,
          place: input.place || null,
          temperatureC: input.temperature || null,
          firstAid: joinChoices(input.firstAid),
          followUp: joinChoices(input.followUp),
          parentInformedAt: input.parentInformed ? now : null,
          checkBackChoice: input.checkBack,
          enteredBy: viewer.id,
          entryMethod: "typed",
        })
        .returning({ id: visits.id });
      return { ok: true, id: created.id, alreadySaved: false } as const;
    },
    database,
  );
}
