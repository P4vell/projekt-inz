import { beforeEach, describe, expect, it } from "vitest";
import { windowsForTimesOfDay } from "@/lib/scheduling/time-of-day";
import { eventTypeSchema } from "@/lib/validation/event-type";
import { verifyPassword } from "@/server/auth/password";
import { db } from "@/server/db/client";
import { passwordCredentials } from "@/server/db/schema";
import { registerWithPassword } from "@/server/services/auth/registration";
import { getDefaultSchedule, upsertDefaultWorkingHours } from "@/server/services/availability";
import { createEventType, listEventTypes } from "@/server/services/event-types";
import { getPreferences, savePreferences } from "@/server/services/preferences";
import { completeOnboarding, getProfile, saveProfileBasics } from "@/server/services/profile";
import { resetDatabase } from "../support/db";

const registration = {
  name: "Ewa Organizatorka",
  email: "ewa@example.com",
  password: "E2eHaslo!2026",
};

beforeEach(async () => {
  await resetDatabase();
});

describe("registration and onboarding", () => {
  it("takes a new user from registration to a bookable event type", async () => {
    const registered = await registerWithPassword(registration);
    if (!registered.ok) throw new Error(registered.error);
    const { userId } = registered.data;

    const [credential] = await db.select().from(passwordCredentials);
    expect(credential?.userId).toBe(userId);
    expect(await verifyPassword(registration.password, credential?.passwordHash ?? "")).toBe(true);
    expect(await getProfile(userId)).toBeNull();

    const profile = await saveProfileBasics(userId, {
      name: registration.name,
      slug: "ewa-organizatorka",
      timeZone: "Europe/Warsaw",
    });
    expect(profile.ok).toBe(true);

    await upsertDefaultWorkingHours(userId, "Europe/Warsaw", [
      { weekday: 1, start: 9 * 60, end: 17 * 60 },
      { weekday: 3, start: 9 * 60, end: 17 * 60 },
    ]);
    await savePreferences(userId, {
      preferredWindows: windowsForTimesOfDay(["morning"]),
      maxMeetingsPerDay: 3,
      minBufferMinutes: 10,
    });
    await completeOnboarding(userId);

    const schedule = await getDefaultSchedule(userId);
    expect(schedule?.timeZone).toBe("Europe/Warsaw");
    expect((await getPreferences(userId)).maxMeetingsPerDay).toBe(3);
    expect(await getProfile(userId)).toMatchObject({
      slug: "ewa-organizatorka",
      onboardingCompleted: true,
    });

    const created = await createEventType(
      userId,
      eventTypeSchema.parse({
        name: "Konsultacja",
        slug: "konsultacja",
        description: "",
        durationMinutes: 30,
        color: "primary",
        locationKind: "google_meet",
        locationValue: "",
        scheduleId: schedule?.id ?? null,
        minimumNoticeMinutes: 60,
        bookingWindowDays: 30,
        bufferBeforeMinutes: 0,
        bufferAfterMinutes: 0,
        maxBookingsPerDay: null,
        slotIntervalMinutes: null,
        requiresConfirmation: false,
        isActive: true,
        questions: [],
      }),
    );
    expect(created.ok).toBe(true);
    const eventTypes = await listEventTypes(userId);
    expect(eventTypes.map((eventType) => eventType.slug)).toEqual(["konsultacja"]);
  });

  it("rejects a second registration with the same email", async () => {
    expect((await registerWithPassword(registration)).ok).toBe(true);
    const duplicate = await registerWithPassword({ ...registration, name: "Ktoś inny" });
    expect(duplicate.ok).toBe(false);
  });
});
