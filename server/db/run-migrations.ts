import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { withVerifiedTls } from "@/lib/database-url";

const migrationsFolder = fileURLToPath(new URL("./migrations", import.meta.url));

export async function runMigrations(databaseUrl: string): Promise<void> {
  const pool = new Pool({ connectionString: withVerifiedTls(databaseUrl), max: 1 });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder });
  } finally {
    await pool.end();
  }
}
