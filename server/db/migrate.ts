import { existsSync } from "node:fs";
import { runMigrations } from "./run-migrations";

if (existsSync(".env")) process.loadEnvFile(".env");

const useTestDatabase = process.argv.includes("--test");
const databaseUrl = useTestDatabase
  ? process.env.TEST_DATABASE_URL
  : (process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL);

if (!databaseUrl) {
  console.error(
    `${useTestDatabase ? "TEST_DATABASE_URL" : "DATABASE_URL_UNPOOLED or DATABASE_URL"} is not set`,
  );
  process.exit(1);
}

runMigrations(databaseUrl)
  .then(() => console.warn("Migrations applied"))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
