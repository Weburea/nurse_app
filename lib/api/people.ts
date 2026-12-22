import "server-only";
import { z } from "zod";
import type { Deps } from "@/lib/auth/access";
import { apiUser } from "@/lib/auth/api";
import { getPersonProfile } from "@/lib/db/people";

/** GET /api/people/[id]: nurse only. Tests pass the test branch in through deps. */
export async function handleGetPerson(request: Request, id: string, deps?: Deps): Promise<Response> {
  const result = await apiUser(request, "seeHealthProfiles", deps);
  if ("response" in result) return result.response;

  const personId = z.guid().safeParse(id);
  if (!personId.success) return Response.json({ error: "Not found" }, { status: 404 });

  const profile = await getPersonProfile(result.user, personId.data, deps?.db);
  if (!profile) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(profile, { headers: { "cache-control": "no-store" } });
}
