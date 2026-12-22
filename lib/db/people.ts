import "server-only";
import { asc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { CurrentUser } from "@/lib/auth/access";
import { can } from "@/lib/auth/roles";
import { db } from "./client";
import * as schema from "./schema";

const { allergies, people } = schema;

export class NotAllowedError extends Error {
  constructor() {
    super("Not allowed for your role");
  }
}

export type PersonProfile = {
  id: string;
  fullName: string;
  kind: string;
  className: string | null;
  allergyStatus: string;
  allergies: string[];
};

/**
 * Health profiles are for the nurse only (docs/flow.md). The role is checked
 * here, next to the data, so no page or API route can forget it.
 */
export async function getPersonProfile(
  viewer: CurrentUser,
  personId: string,
  database: NodePgDatabase<typeof schema> = db,
): Promise<PersonProfile | null> {
  if (!can(viewer.role, "seeHealthProfiles")) throw new NotAllowedError();

  const [person] = await database
    .select({
      id: people.id,
      fullName: people.fullName,
      kind: people.kind,
      className: people.className,
      allergyStatus: people.allergyStatus,
    })
    .from(people)
    .where(eq(people.id, personId))
    .limit(1);
  if (!person) return null;

  const listed = await database
    .select({ substance: allergies.substance })
    .from(allergies)
    .where(eq(allergies.personId, personId))
    .orderBy(asc(allergies.substance));

  return { ...person, allergies: listed.map((a) => a.substance) };
}
