import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";
import { profiles, users } from "@/server/db/schema";

export async function resetDatabase(): Promise<void> {
  const rows = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  );
  const tables = rows.rows.map((row) => `"public"."${row.tablename}"`);
  if (tables.length === 0) return;
  await db.execute(sql.raw(`truncate table ${tables.join(", ")} restart identity cascade`));
}

export async function createTestUser(
  overrides: { email?: string; name?: string; slug?: string; timeZone?: string } = {},
): Promise<{ id: string; email: string; slug: string }> {
  const suffix = crypto.randomUUID().slice(0, 8);
  const email = overrides.email ?? `user-${suffix}@example.com`;
  const slug = overrides.slug ?? `user-${suffix}`;
  const [user] = await db
    .insert(users)
    .values({ email, name: overrides.name ?? "Test User" })
    .returning({ id: users.id });
  if (!user) throw new Error("User insert failed");
  await db.insert(profiles).values({
    userId: user.id,
    slug,
    timeZone: overrides.timeZone ?? "Europe/Warsaw",
    onboardingCompleted: true,
    onboardingStep: 4,
  });
  return { id: user.id, email, slug };
}
