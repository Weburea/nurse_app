import { db } from "@/lib/db/client";
import { createAuth } from "./config";

export const auth = createAuth(db);
