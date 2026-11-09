import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "@/lib/env";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Executor = Database | Transaction;

export const pool = new Pool({ connectionString: env().DATABASE_URL });
pool.on("error", (error) => console.error("[db] idle connection error:", error.message));
attachDatabasePool(pool);

export const db: Database = drizzle({ client: pool, schema });
