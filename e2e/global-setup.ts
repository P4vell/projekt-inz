import { execFileSync } from "node:child_process";

export default function globalSetup(): void {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL;
  if (!testDatabaseUrl) throw new Error("TEST_DATABASE_URL is required for e2e tests");
  execFileSync(
    process.execPath,
    ["--import", "tsx", "--conditions=react-server", "e2e/fixtures/seed.ts"],
    { stdio: "inherit", env: { ...process.env, DATABASE_URL: testDatabaseUrl } },
  );
}
