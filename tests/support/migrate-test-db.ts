import { existsSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

export default async function migrateTestDatabase(): Promise<void> {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is required for integration tests");
  const db = drizzle(url);
  try {
    await migrate(db, { migrationsFolder: "server/db/migrations" });
  } finally {
    await db.$client.end();
  }
}
