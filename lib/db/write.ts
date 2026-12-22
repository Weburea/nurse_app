import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { db } from "./client";
import type * as schema from "./schema";

export type WriteTx = Parameters<Parameters<NodePgDatabase<typeof schema>["transaction"]>[0]>[0];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs changes in one transaction, labelled with the user who made them.
 * The database refuses changes to recorded tables without this label, so the
 * history (audit_log) always knows who did what. Either all changes save, or none.
 */
export async function writeAs<T>(
  userId: string,
  work: (tx: WriteTx) => Promise<T>,
  database: NodePgDatabase<typeof schema> = db,
): Promise<T> {
  if (!UUID.test(userId)) throw new Error("writeAs needs the app_users id of the person making the change");

  return database.transaction(async (tx) => {
    // `true` keeps the setting inside this transaction only, which is safe with pooled connections.
    await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    return work(tx);
  });
}
