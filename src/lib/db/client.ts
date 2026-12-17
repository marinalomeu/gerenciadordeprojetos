import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema";

export function getDb(connectionString: string) {
  const sql = neon(connectionString);
  return drizzle({ client: sql, schema });
}