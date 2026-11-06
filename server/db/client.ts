import "server-only";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Executor = Database | Transaction;

const globalForDb = globalThis as unknown as { slotlySql?: postgres.Sql; slotlyDb?: Database };

export function createDatabase(url: string, max = 10): { db: Database; sql: postgres.Sql } {
  const sql = postgres(url, { max, prepare: false, idle_timeout: 20, connect_timeout: 10 });
  return { db: drizzle(sql, { schema }), sql };
}

function initialize(): Database {
  if (globalForDb.slotlyDb) return globalForDb.slotlyDb;
  const { DATABASE_URL, NODE_ENV } = env();
  const { db, sql } = createDatabase(DATABASE_URL, NODE_ENV === "production" ? 5 : 10);
  globalForDb.slotlySql = sql;
  globalForDb.slotlyDb = db;
  return db;
}

export const db: Database = new Proxy({} as Database, {
  get(_target, property) {
    const instance = initialize();
    const value: unknown = Reflect.get(instance, property);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
