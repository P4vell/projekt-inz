import { existsSync } from "node:fs";
import { TZDate } from "@date-fns/tz";
import { addDays, startOfDay } from "date-fns";
import { eq } from "drizzle-orm";
import { hashPassword } from "@/server/auth/password";
import { windowsForTimesOfDay } from "@/lib/scheduling/time-of-day";
import { createDatabase } from "./client";
import * as schema from "./schema";

if (existsSync(".env")) process.loadEnvFile(".env");

const demoEmail = "anna@slotly.dev";
const demoPassword = "Slotly!2026demo";
const timeZone = "Europe/Warsaw";

function nextWeekday(from: Date, isoWeekday: number): Date {
  const local = new TZDate(from, timeZone);
  const current = local.getDay() === 0 ? 7 : local.getDay();
  const delta = (isoWeekday - current + 7) % 7 || 7;
  return addDays(startOfDay(local), delta);
}

function at(day: Date, hour: number, minute = 0): Date {
  const local = new TZDate(day, timeZone);
  return new Date(
    TZDate.tz(
      timeZone,
      local.getFullYear(),
      local.getMonth(),
      local.getDate(),
      hour,
      minute,
    ).getTime(),
  );
}

async function seed(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is required");
  const { db, sql } = createDatabase(databaseUrl, 1);

  try {
    await db.delete(schema.users).where(eq(schema.users.email, demoEmail));

    const [user] = await db
      .insert(schema.users)
      .values({ name: "Anna Kowalska", email: demoEmail, emailVerified: new Date() })
      .returning();
    if (!user) throw new Error("Failed to create demo user");

    await db
      .insert(schema.passwordCredentials)
      .values({ userId: user.id, passwordHash: await hashPassword(demoPassword) });

    await db.insert(schema.profiles).values({
      userId: user.id,
      slug: "anna-kowalska",
      bio: "Pomagam małym firmom układać skuteczną strategię.",
      timeZone,
      onboardingStep: 4,
      onboardingCompleted: true,
    });

    await db.insert(schema.schedulingPreferences).values({
      userId: user.id,
      preferredWindows: windowsForTimesOfDay(["afternoon"]),
      maxMeetingsPerDay: 4,
      minBufferMinutes: 15,
      groupMeetings: true,
      protectFocusBlocks: true,
      focusMinMinutes: 120,
      focusPreferredStartMinute: 9 * 60,
      focusPreferredEndMinute: 12 * 60,
      avoidWeekdays: [],
    });

    const [workHours, evenings] = await db
      .insert(schema.availabilitySchedules)
      .values([
        { userId: user.id, name: "Godziny pracy", timeZone, isDefault: true },
        { userId: user.id, name: "Korepetycje wieczorne", timeZone, isDefault: false },
      ])
      .returning();
    if (!workHours || !evenings) throw new Error("Failed to create schedules");

    await db.insert(schema.availabilityRules).values([
      ...[1, 2, 3, 4].map((weekday) => ({
        scheduleId: workHours.id,
        weekday,
        startMinute: 9 * 60,
        endMinute: 17 * 60,
      })),
      { scheduleId: workHours.id, weekday: 5, startMinute: 9 * 60, endMinute: 15 * 60 },
      ...[1, 2, 3, 4].map((weekday) => ({
        scheduleId: evenings.id,
        weekday,
        startMinute: 17 * 60,
        endMinute: 20 * 60,
      })),
    ]);

    const year = new TZDate(new Date(), timeZone).getFullYear();
    await db.insert(schema.availabilityOverrides).values({
      scheduleId: workHours.id,
      startDate: `${year}-12-24`,
      endDate: `${year}-12-26`,
      isUnavailable: true,
      label: "Urlop",
    });

    const [consultation, mentoring, projectCall] = await db
      .insert(schema.eventTypes)
      .values([
        {
          userId: user.id,
          scheduleId: workHours.id,
          name: "Konsultacja wstępna",
          slug: "konsultacja-wstepna",
          description:
            "30-minutowa rozmowa, podczas której poznam Twój projekt i zaproponuję kolejne kroki.",
          durationMinutes: 30,
          color: "primary",
          locationKind: "google_meet" as const,
          bufferAfterMinutes: 10,
          position: 0,
        },
        {
          userId: user.id,
          scheduleId: workHours.id,
          name: "Mentoring biznesowy",
          slug: "mentoring-biznesowy",
          description: "Godzinna sesja mentoringowa dla właścicieli małych firm.",
          durationMinutes: 60,
          color: "teal",
          locationKind: "google_meet" as const,
          bufferBeforeMinutes: 10,
          bufferAfterMinutes: 10,
          maxBookingsPerDay: 2,
          requiresConfirmation: true,
          position: 1,
        },
        {
          userId: user.id,
          scheduleId: workHours.id,
          name: "Konsultacja projektowa",
          slug: "konsultacja-projektowa",
          description: "Omówienie szczegółów projektu przez telefon.",
          durationMinutes: 45,
          color: "warning",
          locationKind: "phone" as const,
          locationValue: "+48 600 100 200",
          position: 2,
        },
        {
          userId: user.id,
          scheduleId: evenings.id,
          name: "Szybka rozmowa",
          slug: "szybka-rozmowa",
          description: "15 minut na krótkie pytania.",
          durationMinutes: 15,
          color: "success",
          locationKind: "google_meet" as const,
          isActive: false,
          position: 3,
        },
      ])
      .returning();
    if (!consultation || !mentoring || !projectCall) throw new Error("Failed to create types");

    await db.insert(schema.eventTypeQuestions).values([
      {
        eventTypeId: consultation.id,
        label: "O czym chcesz porozmawiać?",
        kind: "textarea" as const,
        required: true,
        position: 0,
      },
      {
        eventTypeId: consultation.id,
        label: "Wielkość firmy",
        kind: "select" as const,
        required: false,
        options: ["1–10 osób", "11–50 osób", "Powyżej 50 osób"],
        position: 1,
      },
      {
        eventTypeId: mentoring.id,
        label: "Największe wyzwanie w tym kwartale",
        kind: "text" as const,
        required: true,
        position: 0,
      },
    ]);

    const now = new Date();
    const monday = nextWeekday(now, 1);
    const tuesday = addDays(monday, 1);
    const wednesday = addDays(monday, 2);
    const thursday = addDays(monday, 3);
    const lastWeek = addDays(monday, -7);

    const base = {
      hostId: user.id,
      inviteeTimeZone: timeZone,
      createdBy: "invitee" as const,
      locationKind: "google_meet" as const,
    };

    await db.insert(schema.bookings).values([
      {
        ...base,
        eventTypeId: consultation.id,
        title: "Konsultacja wstępna",
        startAt: at(monday, 11),
        endAt: at(monday, 11, 30),
        status: "confirmed" as const,
        inviteeName: "Piotr Nowak",
        inviteeEmail: "piotr.nowak@example.com",
        bufferAfterMinutes: 10,
      },
      {
        ...base,
        eventTypeId: mentoring.id,
        title: "Mentoring biznesowy",
        startAt: at(tuesday, 9, 30),
        endAt: at(tuesday, 10, 30),
        status: "pending" as const,
        inviteeName: "Julia Zielińska",
        inviteeEmail: "julia.zielinska@example.com",
        bufferBeforeMinutes: 10,
        bufferAfterMinutes: 10,
      },
      {
        ...base,
        eventTypeId: projectCall.id,
        title: "Konsultacja projektowa",
        startAt: at(wednesday, 13),
        endAt: at(wednesday, 13, 45),
        status: "confirmed" as const,
        inviteeName: "Tomasz Wójcik",
        inviteeEmail: "tomasz.wojcik@example.com",
        locationKind: "phone" as const,
        locationValue: "+48 600 100 200",
      },
      {
        ...base,
        eventTypeId: consultation.id,
        title: "Discovery call",
        startAt: at(thursday, 14, 30),
        endAt: at(thursday, 15),
        status: "confirmed" as const,
        inviteeName: "Marek Wiśniewski",
        inviteeEmail: "marek.wisniewski@example.com",
        createdBy: "host" as const,
      },
      {
        ...base,
        eventTypeId: consultation.id,
        title: "Konsultacja wstępna",
        startAt: at(thursday, 10),
        endAt: at(thursday, 10, 30),
        status: "cancelled" as const,
        inviteeName: "Ewa Lewandowska",
        inviteeEmail: "ewa.lewandowska@example.com",
        cancelReason: "Zmiana planów",
        cancelledAt: now,
        cancelledBy: "invitee" as const,
      },
      {
        ...base,
        eventTypeId: consultation.id,
        title: "Konsultacja wstępna",
        startAt: at(lastWeek, 12),
        endAt: at(lastWeek, 12, 30),
        status: "confirmed" as const,
        inviteeName: "Karolina Mazur",
        inviteeEmail: "karolina.mazur@example.com",
      },
    ]);

    console.warn(`Seed complete. Log in as ${demoEmail} / ${demoPassword}`);
  } finally {
    await sql.end();
  }
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
