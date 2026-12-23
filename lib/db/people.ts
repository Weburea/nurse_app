import "server-only";
import { and, asc, desc, eq, ilike, isNotNull, isNull, notInArray, sql, type SQL } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { CurrentUser } from "@/lib/auth/access";
import { can } from "@/lib/auth/roles";
import { CONSENT_MEDICINES, schoolYear, type ConsentAnswer } from "@/lib/people/display";
import type { PersonInput } from "@/lib/people/form";
import { namesLookAlike } from "@/lib/people/similar";
import { db } from "./client";
import * as schema from "./schema";
import { writeAs, type WriteTx } from "./write";

const { allergies, contacts, medicineConsents, people, visits } = schema;
type Database = NodePgDatabase<typeof schema>;

export class NotAllowedError extends Error {
  constructor() {
    super("Not allowed for your role");
  }
}

/** People data is health data: nurse only (docs/flow.md). Checked here, next to the data. */
function mustSeeProfiles(viewer: CurrentUser) {
  if (!can(viewer.role, "seeHealthProfiles")) throw new NotAllowedError();
}

// ---------- List ----------

export type PeopleFilter = { q?: string; kind?: "pupil" | "staff"; className?: string; showLeft?: boolean };

export type PersonRow = {
  id: string;
  fullName: string;
  kind: string;
  className: string | null;
  allergyStatus: string;
  allergyNames: string[];
  active: boolean;
};

export async function listPeople(viewer: CurrentUser, filter: PeopleFilter, database: Database = db): Promise<PersonRow[]> {
  mustSeeProfiles(viewer);
  const where: SQL[] = [];
  if (!filter.showLeft) where.push(eq(people.active, true));
  if (filter.kind) where.push(eq(people.kind, filter.kind));
  if (filter.className) where.push(eq(people.className, filter.className));
  const q = filter.q?.trim();
  if (q) where.push(ilike(people.fullName, `%${q.replace(/[\\%_]/g, "\\$&")}%`));

  return database
    .select({
      id: people.id,
      fullName: people.fullName,
      kind: people.kind,
      className: people.className,
      allergyStatus: people.allergyStatus,
      allergyNames: sql<string[]>`coalesce((select array_agg(a.substance order by a.substance) from allergies a where a.person_id = ${people.id}), '{}')`,
      active: people.active,
    })
    .from(people)
    .where(and(...where))
    .orderBy(asc(sql`lower(${people.fullName})`))
    .limit(500);
}

export async function listClasses(viewer: CurrentUser, database: Database = db): Promise<string[]> {
  mustSeeProfiles(viewer);
  const rows = await database
    .selectDistinct({ className: people.className })
    .from(people)
    .where(and(isNotNull(people.className), eq(people.active, true)))
    .orderBy(asc(people.className));
  return rows.flatMap((r) => (r.className ? [r.className] : []));
}

// ---------- Profile ----------

export type PersonProfile = typeof people.$inferSelect & {
  allergies: { id: string; substance: string; reaction: string | null }[];
  contacts: (typeof contacts.$inferSelect)[];
  consents: { medicine: string; answer: ConsentAnswer }[];
  otherConsents: { medicine: string; answer: ConsentAnswer }[];
  schoolYear: string;
  visits: { id: string; occurredAt: Date; complaint: string; status: string }[];
};

export async function getPersonProfile(
  viewer: CurrentUser,
  personId: string,
  database: Database = db,
): Promise<PersonProfile | null> {
  mustSeeProfiles(viewer);
  const [person] = await database.select().from(people).where(eq(people.id, personId)).limit(1);
  if (!person) return null;

  const year = schoolYear();
  const [allergyRows, contactRows, consentRows, visitRows] = await Promise.all([
    database
      .select({ id: allergies.id, substance: allergies.substance, reaction: allergies.reaction })
      .from(allergies)
      .where(eq(allergies.personId, personId))
      .orderBy(asc(allergies.substance)),
    database
      .select()
      .from(contacts)
      .where(eq(contacts.personId, personId))
      .orderBy(desc(contacts.isPrimary), asc(contacts.fullName)),
    database
      .select({ medicine: medicineConsents.medicine, allowed: medicineConsents.allowed })
      .from(medicineConsents)
      .where(and(eq(medicineConsents.personId, personId), eq(medicineConsents.schoolYear, year))),
    database
      .select({ id: visits.id, occurredAt: visits.occurredAt, complaint: visits.complaint, status: visits.status })
      .from(visits)
      .where(and(eq(visits.personId, personId), isNull(visits.removedAt)))
      .orderBy(desc(visits.occurredAt))
      .limit(20),
  ]);

  const answerFor = (medicine: string): ConsentAnswer => {
    const row = consentRows.find((c) => c.medicine.toLowerCase() === medicine.toLowerCase());
    return !row ? "not_recorded" : row.allowed ? "allowed" : "refused";
  };
  const standard = new Set(CONSENT_MEDICINES.map((m) => m.toLowerCase()));

  return {
    ...person,
    allergies: allergyRows,
    contacts: contactRows,
    consents: CONSENT_MEDICINES.map((medicine) => ({ medicine, answer: answerFor(medicine) })),
    otherConsents: consentRows
      .filter((c) => !standard.has(c.medicine.toLowerCase()))
      .map((c) => ({ medicine: c.medicine, answer: c.allowed ? "allowed" : "refused" })),
    schoolYear: year,
    visits: visitRows,
  };
}

// ---------- Similar names ----------

export type LookAlike = { id: string; fullName: string; kind: string; className: string | null; active: boolean };

/** People whose name could be the same person, to warn before adding a duplicate. */
export async function findLookAlikes(
  viewer: CurrentUser,
  fullName: string,
  excludeId: string | null,
  database: Database = db,
): Promise<LookAlike[]> {
  mustSeeProfiles(viewer);
  const everyone = await database
    .select({
      id: people.id,
      fullName: people.fullName,
      kind: people.kind,
      className: people.className,
      active: people.active,
    })
    .from(people);
  return everyone.filter((p) => p.id !== excludeId && namesLookAlike(p.fullName, fullName)).slice(0, 5);
}

// ---------- Save ----------

export type SaveResult = { ok: true; id: string } | { ok: false; lookAlikes: LookAlike[] } | { ok: false; notFound: true };

async function syncAllergies(tx: WriteTx, personId: string, input: PersonInput) {
  const keep = input.allergies.flatMap((a) => (a.id ? [a.id] : []));
  await tx
    .delete(allergies)
    .where(and(eq(allergies.personId, personId), keep.length ? notInArray(allergies.id, keep) : undefined));
  for (const a of input.allergies) {
    if (a.id) {
      await tx
        .update(allergies)
        .set({ substance: a.substance, reaction: a.reaction })
        .where(and(eq(allergies.id, a.id), eq(allergies.personId, personId)));
    } else {
      await tx.insert(allergies).values({ personId, substance: a.substance, reaction: a.reaction });
    }
  }
}

async function syncContacts(tx: WriteTx, personId: string, input: PersonInput) {
  const keep = input.contacts.flatMap((c) => (c.id ? [c.id] : []));
  await tx
    .delete(contacts)
    .where(and(eq(contacts.personId, personId), keep.length ? notInArray(contacts.id, keep) : undefined));
  for (const c of input.contacts) {
    const values = { fullName: c.fullName, relation: c.relation, phone: c.phone, email: c.email, isPrimary: c.isPrimary };
    if (c.id) {
      await tx.update(contacts).set(values).where(and(eq(contacts.id, c.id), eq(contacts.personId, personId)));
    } else {
      await tx.insert(contacts).values({ personId, ...values });
    }
  }
}

/** "Not recorded" removes this year's answer, so a blank never turns into a yes or a no. */
async function syncConsents(tx: WriteTx, personId: string, input: PersonInput) {
  const year = schoolYear();
  for (const medicine of CONSENT_MEDICINES) {
    const answer = input.consents[medicine] ?? "not_recorded";
    const match = and(
      eq(medicineConsents.personId, personId),
      eq(medicineConsents.schoolYear, year),
      sql`lower(${medicineConsents.medicine}) = lower(${medicine})`,
    );
    if (answer === "not_recorded") {
      await tx.delete(medicineConsents).where(match);
      continue;
    }
    const allowed = answer === "allowed";
    const [existing] = await tx.select({ id: medicineConsents.id, allowed: medicineConsents.allowed }).from(medicineConsents).where(match);
    if (!existing) {
      await tx.insert(medicineConsents).values({ personId, medicine, allowed, schoolYear: year });
    } else if (existing.allowed !== allowed) {
      await tx.update(medicineConsents).set({ allowed, recordedAt: new Date() }).where(eq(medicineConsents.id, existing.id));
    }
  }
}

/**
 * Adds a person (personId null) or saves changes. Asks first when a similar
 * name exists that the nurse has not confirmed is someone else.
 */
export async function savePerson(
  viewer: CurrentUser,
  input: PersonInput,
  personId: string | null,
  database: Database = db,
): Promise<SaveResult> {
  mustSeeProfiles(viewer);
  if (!can(viewer.role, "logAndEditVisits")) throw new NotAllowedError();

  const confirmed = new Set(input.confirmedDifferent);
  const unconfirmed = (await findLookAlikes(viewer, input.fullName, personId, database)).filter((p) => !confirmed.has(p.id));
  if (unconfirmed.length > 0) {
    if (!personId) return { ok: false, lookAlikes: unconfirmed };
    // When editing, only warn if the name itself changed.
    const [current] = await database.select({ fullName: people.fullName }).from(people).where(eq(people.id, personId));
    if (current && current.fullName.trim().toLowerCase() !== input.fullName.trim().toLowerCase()) {
      return { ok: false, lookAlikes: unconfirmed };
    }
  }

  const details = {
    kind: input.kind,
    fullName: input.fullName,
    sex: input.sex,
    dateOfBirth: input.dateOfBirth,
    className: input.kind === "staff" ? null : input.className,
    bloodGroup: input.bloodGroup,
    genotype: input.genotype,
    conditions: input.conditions,
    surgeries: input.surgeries,
    dietaryNeeds: input.dietaryNeeds,
    vaccines: input.vaccines,
    allergyStatus: input.allergyStatus,
    prescriptions: input.prescriptions,
    mobilityNeeds: input.mobilityNeeds,
    menstruation: input.menstruation,
    allergyNotes: input.allergyNotes,
    notebookNumber: input.notebookNumber,
  };

  return writeAs(
    viewer.id,
    async (tx) => {
      let id = personId;
      if (id) {
        const updated = await tx.update(people).set(details).where(eq(people.id, id)).returning({ id: people.id });
        if (updated.length === 0) return { ok: false, notFound: true } as const;
      } else {
        const [created] = await tx.insert(people).values(details).returning({ id: people.id });
        id = created.id;
      }
      await syncAllergies(tx, id, input);
      await syncContacts(tx, id, input);
      await syncConsents(tx, id, input);
      return { ok: true, id } as const;
    },
    database,
  );
}

/** Nobody is deleted. Someone who has left is hidden from lists and can be brought back. */
export async function setPersonActive(
  viewer: CurrentUser,
  personId: string,
  active: boolean,
  database: Database = db,
): Promise<boolean> {
  mustSeeProfiles(viewer);
  if (!can(viewer.role, "logAndEditVisits")) throw new NotAllowedError();
  const updated = await writeAs(
    viewer.id,
    (tx) => tx.update(people).set({ active }).where(eq(people.id, personId)).returning({ id: people.id }),
    database,
  );
  return updated.length > 0;
}

