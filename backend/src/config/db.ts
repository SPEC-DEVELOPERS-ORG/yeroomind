import knex from "knex";
import { env } from "./env.js";

export const db = knex({
  client: "pg",
  connection: env.databaseUrl,
  pool: {
    min: 2,
    max: 10,
  },
});

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await db.raw("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
