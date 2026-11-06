import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";
import { withVerifiedTls } from "./lib/database-url";

if (existsSync(".env")) process.loadEnvFile(".env");

const databaseUrl = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!databaseUrl)
  throw new Error("DATABASE_URL_UNPOOLED or DATABASE_URL is required for drizzle-kit");

export default defineConfig({
  dialect: "postgresql",
  schema: "./server/db/schema.ts",
  out: "./server/db/migrations",
  dbCredentials: { url: withVerifiedTls(databaseUrl) },
  strict: true,
  verbose: true,
});
