import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { withVerifiedTls } from "@/lib/database-url";
import { env } from "@/lib/env";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Executor = Database | Transaction;

const globalForDb = globalThis as unknown as { slotlyPool?: Pool; slotlyDb?: Database };

export function createDatabase(url: string, max = 10): { db: Database; pool: Pool } {
  const pool = new Pool({
    connectionString: withVerifiedTls(url),
    max,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
  });
  pool.on("error", (error) => {
    console.error("[db] idle client error:", error.message);
  });
  return { db: drizzle({ client: pool, schema }), pool };
}

export function getDatabase(): Database {
  if (globalForDb.slotlyDb) return globalForDb.slotlyDb;
  const { DATABASE_URL, NODE_ENV } = env();
  const { db, pool } = createDatabase(DATABASE_URL, NODE_ENV === "production" ? 5 : 10);
  attachDatabasePool(pool);
  globalForDb.slotlyPool = pool;
  globalForDb.slotlyDb = db;
  return db;
}

export const db: Database = new Proxy({} as Database, {
  get(_target, property) {
    const instance = getDatabase();
    const value: unknown = Reflect.get(instance, property);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
