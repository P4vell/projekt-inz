import { sql } from "drizzle-orm";
import { zonedDateTime } from "@/lib/format";
import { hashPassword } from "@/server/auth/password";
import { createDatabase } from "@/server/db/client";
import { runMigrations } from "@/server/db/run-migrations";
import * as schema from "@/server/db/schema";
import { e2eHost, e2eTimeZone, warsawDate } from "./constants";

async function seed(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  if (databaseUrl !== process.env.TEST_DATABASE_URL) {
    throw new Error("E2E fixtures may only be written to TEST_DATABASE_URL");
  }
  await runMigrations(databaseUrl);
  const { db, sql: client } = createDatabase(databaseUrl, 1);
  try {
    const tables = await db.execute<{ tablename: string }>(
      sql`select tablename from pg_tables where schemaname = 'public'`,
    );
    const names = tables.map((row) => `"public"."${row.tablename}"`).join(", ");
    if (names) await db.execute(sql.raw(`truncate table ${names} restart identity cascade`));

    const [user] = await db
      .insert(schema.users)
      .values({ name: e2eHost.name, email: e2eHost.email, emailVerified: new Date() })
      .returning({ id: schema.users.id });
    if (!user) throw new Error("Failed to create E2E host");
    await db
      .insert(schema.passwordCredentials)
      .values({ userId: user.id, passwordHash: await hashPassword(e2eHost.password) });
    await db.insert(schema.profiles).values({
      userId: user.id,
      slug: e2eHost.slug,
      timeZone: e2eTimeZone,
      onboardingStep: 4,
      onboardingCompleted: true,
    });
    const [schedule] = await db
      .insert(schema.availabilitySchedules)
      .values({ userId: user.id, name: "Godziny pracy", timeZone: e2eTimeZone, isDefault: true })
      .returning({ id: schema.availabilitySchedules.id });
    if (!schedule) throw new Error("Failed to create schedule");
    await db.insert(schema.availabilityRules).values(
      [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
        scheduleId: schedule.id,
        weekday,
        startMinute: 7 * 60,
        endMinute: 22 * 60,
      })),
    );
    await db.insert(schema.eventTypes).values({
      userId: user.id,
      scheduleId: schedule.id,
      name: e2eHost.eventName,
      slug: e2eHost.eventSlug,
      durationMinutes: 30,
      locationKind: "phone",
      minimumNoticeMinutes: 0,
      bookingWindowDays: 60,
    });

    const tomorrow = warsawDate(1);
    const start = zonedDateTime(tomorrow, 10 * 60, e2eTimeZone);
    const end = zonedDateTime(tomorrow, 11 * 60, e2eTimeZone);
    if (!start || !end) throw new Error("Invalid fixture time");
    await db.insert(schema.bookings).values({
      hostId: user.id,
      title: e2eHost.existingMeeting,
      startAt: start,
      endAt: end,
      status: "confirmed",
      inviteeName: "Jan Kowalski",
      inviteeEmail: "jan@example.com",
      inviteeTimeZone: e2eTimeZone,
      locationKind: "phone",
      createdBy: "host",
    });
  } finally {
    await client.end();
  }
}

seed()
  .then(() => console.warn("E2E fixtures ready"))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
