import "server-only";
import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { CurrentUser } from "@/lib/auth/access";
import { can } from "@/lib/auth/roles";
import { CONSENT_MEDICINES } from "@/lib/people/display";
import type { ImportRequest } from "@/lib/import/schema";
import { namesLookAlike } from "@/lib/people/similar";
import { db } from "./client";
import { NotAllowedError, type LookAlike } from "./people";
import * as schema from "./schema";
import { writeAs } from "./write";

const { allergies, appUsers, contacts, importBatches, medicineConsents, people, visits } = schema;
type Database = NodePgDatabase<typeof schema>;

function mustBeNurse(viewer: CurrentUser) {
  if (!can(viewer.role, "logAndEditVisits") || !can(viewer.role, "seeHealthProfiles")) throw new NotAllowedError();
}

/** People already in the app whose names look like rows in the file. */
export async function importLookAlikes(
  viewer: CurrentUser,
  rows: { rowNumber: number; fullName: string }[],
  database: Database = db,
): Promise<Record<number, LookAlike[]>> {
  mustBeNurse(viewer);
  const everyone = await database
    .select({ id: people.id, fullName: people.fullName, kind: people.kind, className: people.className, active: people.active })
    .from(people);
  const result: Record<number, LookAlike[]> = {};
  for (const row of rows) {
    const matches = everyone.filter((p) => namesLookAlike(p.fullName, row.fullName)).slice(0, 3);
    if (matches.length) result[row.rowNumber] = matches;
  }
  return result;
}

/** Adds everyone in one step: either all are saved, or none. Returns the import's id. */
export async function importPeople(viewer: CurrentUser, request: ImportRequest, database: Database = db) {
  mustBeNurse(viewer);
  return writeAs(
    viewer.id,
    async (tx) => {
      const [batch] = await tx
        .insert(importBatches)
        .values({ peopleCount: request.people.length, createdBy: viewer.id })
        .returning({ id: importBatches.id });

      // Ids are made here so each person's allergies, contacts and consent can be
      // saved in a few large steps, instead of one trip to the database per detail.
      const rows = request.people.map((p) => ({ id: crypto.randomUUID(), p }));
      const allergyRows: (typeof allergies.$inferInsert)[] = [];
      const contactRows: (typeof contacts.$inferInsert)[] = [];
      const consentRows: (typeof medicineConsents.$inferInsert)[] = [];

      for (const { id, p } of rows) {
        if (p.allergyStatus === "listed" && p.allergySubstance) allergyRows.push({ personId: id, substance: p.allergySubstance });
        if (p.parentEmail) {
          contactRows.push({
            personId: id,
            fullName: p.parentName ?? "Parent or guardian",
            relation: "Parent or guardian",
            email: p.parentEmail,
            isPrimary: true,
          });
        }
        if (p.physicianName && p.physicianPhone) {
          contactRows.push({ personId: id, fullName: p.physicianName, relation: "Doctor", phone: p.physicianPhone, isPrimary: false });
        }
        for (const medicine of CONSENT_MEDICINES) {
          const answer = p.consents[medicine];
          // A blank answer saves nothing, so the medicine check says Not recorded.
          if (answer === "allowed" || answer === "refused") {
            consentRows.push({ personId: id, medicine, allowed: answer === "allowed", schoolYear: request.schoolYear });
          }
        }
      }

      await tx.insert(people).values(
        rows.map(({ id, p }) => ({
          id,
          kind: "pupil",
          fullName: p.fullName,
          sex: p.sex,
          dateOfBirth: p.dateOfBirth,
          className: p.className,
          bloodGroup: p.bloodGroup,
          genotype: p.genotype,
          conditions: p.conditions,
          surgeries: p.surgeries,
          dietaryNeeds: p.dietaryNeeds,
          prescriptions: p.prescriptions,
          mobilityNeeds: p.mobilityNeeds,
          menstruation: p.menstruation,
          vaccines: p.vaccines,
          allergyStatus: p.allergyStatus,
          allergyNotes: p.allergyNotes,
          parentFormAt: p.parentFormAt ? new Date(p.parentFormAt) : null,
          agreementsAccepted: p.agreementsAccepted,
          notebookNumber: p.notebookNumber,
          importBatchId: batch.id,
        })),
      );
      if (allergyRows.length) await tx.insert(allergies).values(allergyRows);
      if (contactRows.length) await tx.insert(contacts).values(contactRows);
      if (consentRows.length) await tx.insert(medicineConsents).values(consentRows);
      return batch.id;
    },
    database,
  );
}

export type ImportSummary = {
  id: string;
  peopleCount: number;
  createdAt: Date;
  createdBy: string;
  undoneAt: Date | null;
  visitsSince: number;
};

export async function listImports(viewer: CurrentUser, database: Database = db): Promise<ImportSummary[]> {
  mustBeNurse(viewer);
  return database
    .select({
      id: importBatches.id,
      peopleCount: importBatches.peopleCount,
      createdAt: importBatches.createdAt,
      createdBy: appUsers.fullName,
      undoneAt: importBatches.undoneAt,
      visitsSince: sql<number>`(select count(*)::int from visits v join people p on p.id = v.person_id where p.import_batch_id = ${importBatches.id})`,
    })
    .from(importBatches)
    .innerJoin(appUsers, eq(appUsers.id, importBatches.createdBy))
    .orderBy(desc(importBatches.createdAt))
    .limit(10);
}

export type UndoResult = { ok: true; removed: number } | { ok: false; reason: "not-found" | "already-undone" | "has-visits" };

/**
 * Removes everyone an import added, as long as no visit has been logged for them.
 * Every removed record stays in the history (audit_log).
 */
export async function undoImport(viewer: CurrentUser, batchId: string, database: Database = db): Promise<UndoResult> {
  mustBeNurse(viewer);
  return writeAs(
    viewer.id,
    async (tx) => {
      const [batch] = await tx
        .select({ undoneAt: importBatches.undoneAt })
        .from(importBatches)
        .where(eq(importBatches.id, batchId))
        .for("update");
      if (!batch) return { ok: false, reason: "not-found" } as const;
      if (batch.undoneAt) return { ok: false, reason: "already-undone" } as const;

      const added = await tx.select({ id: people.id }).from(people).where(eq(people.importBatchId, batchId));
      const ids = added.map((p) => p.id);
      if (ids.length) {
        const [withVisits] = await tx.select({ n: sql<number>`count(*)::int` }).from(visits).where(inArray(visits.personId, ids));
        if (withVisits.n > 0) return { ok: false, reason: "has-visits" } as const;
        // Allergies, contacts and consent are removed with each person (and kept in the history).
        await tx.delete(people).where(and(eq(people.importBatchId, batchId), isNotNull(people.importBatchId)));
      }
      await tx.update(importBatches).set({ undoneAt: new Date(), undoneBy: viewer.id }).where(eq(importBatches.id, batchId));
      return { ok: true, removed: ids.length } as const;
    },
    database,
  );
}
