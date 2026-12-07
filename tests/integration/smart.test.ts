import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { eventTypeSchema } from "@/lib/validation/event-type";
import { manualBookingSchema } from "@/lib/validation/manual-booking";
import { db } from "@/server/db/client";
import { bookings, eventTypes, recommendations, schedulingPreferences } from "@/server/db/schema";
import { upsertDefaultWorkingHours } from "@/server/services/availability";
import { findBookingByToken } from "@/server/services/booking/tokens";
import { saveManualBooking } from "@/server/services/bookings";
import { createEventType } from "@/server/services/event-types";
import {
  applyRecommendation,
  dismissRecommendation,
  getSmartOverview,
} from "@/server/services/smart";
import { createTestUser, resetDatabase } from "../support/db";

const now = new Date("2030-03-03T12:00:00Z");

async function setup() {
  const host = await createTestUser({ slug: "anna", name: "Anna Kowalska" });
  await upsertDefaultWorkingHours(
    host.id,
    "Europe/Warsaw",
    [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: 9 * 60, end: 17 * 60 })),
  );
  const created = await createEventType(
    host.id,
    eventTypeSchema.parse({
      name: "Konsultacja",
      slug: "konsultacja",
      description: "",
      durationMinutes: 60,
      color: "primary",
      locationKind: "google_meet",
      locationValue: "",
      scheduleId: null,
      minimumNoticeMinutes: 0,
      bookingWindowDays: 60,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 0,
      maxBookingsPerDay: null,
      slotIntervalMinutes: null,
      requiresConfirmation: false,
      isActive: true,
      questions: [],
    }),
  );
  if (!created.ok) throw new Error(created.error);
  const eventTypeId = created.data.id;
  await db
    .insert(schedulingPreferences)
    .values({ userId: host.id, maxMeetingsPerDay: 4 })
    .onConflictDoUpdate({ target: schedulingPreferences.userId, set: { maxMeetingsPerDay: 4 } });
  for (const [time, duration] of [
    ["09:00", 60],
    ["10:00", 60],
    ["11:45", 60],
    ["14:00", 60],
    ["16:00", 30],
  ] as const) {
    const result = await saveManualBooking(
      host.id,
      manualBookingSchema.parse({
        id: null,
        title: "Konsultacja",
        eventTypeId,
        date: "2030-03-06",
        time,
        durationMinutes: duration,
        inviteeName: "Piotr Nowak",
        inviteeEmail: "piotr@example.com",
        locationKind: "google_meet",
        locationValue: "",
        hostNotes: "",
        notifyInvitee: false,
        acknowledgeConflicts: true,
      }),
      now,
    );
    if (!result.ok) throw new Error(result.error);
  }
  return { host, eventTypeId };
}

beforeEach(async () => {
  await resetDatabase();
});

describe("smart scheduling service", () => {
  it("scores the week and persists recommendations idempotently", async () => {
    const { host } = await setup();
    const first = await getSmartOverview(host.id, "next", now);
    expect(first.weekStart).toBe("2030-03-04");
    expect(first.score.score).toBeLessThan(91);
    expect(first.heatmap.rows).toHaveLength(7);
    const kinds = first.recommendations.map((row) => row.kind);
    expect(kinds).toContain("add_buffer");
    expect(kinds).toContain("limit_day");

    const second = await getSmartOverview(host.id, "next", now);
    expect(second.recommendations.map((row) => row.id)).toEqual(
      first.recommendations.map((row) => row.id),
    );
    const stored = await db
      .select()
      .from(recommendations)
      .where(eq(recommendations.userId, host.id));
    expect(stored).toHaveLength(first.recommendations.length);
  });

  it("applies buffer and limit recommendations to event types", async () => {
    const { host, eventTypeId } = await setup();
    const overview = await getSmartOverview(host.id, "next", now);
    for (const kind of ["add_buffer", "limit_day"] as const) {
      const row = overview.recommendations.find((candidate) => candidate.kind === kind);
      if (!row) throw new Error(`missing ${kind}`);
      const result = await applyRecommendation(host.id, row.id, now);
      expect(result.ok).toBe(true);
    }
    const [eventType] = await db.select().from(eventTypes).where(eq(eventTypes.id, eventTypeId));
    expect(eventType?.bufferAfterMinutes).toBe(15);
    expect(eventType?.maxBookingsPerDay).toBe(4);

    const applied = await db
      .select()
      .from(recommendations)
      .where(and(eq(recommendations.userId, host.id), eq(recommendations.status, "applied")));
    expect(applied).toHaveLength(2);
    const again = await applyRecommendation(host.id, applied[0]!.id, now);
    expect(again.ok).toBe(false);
  });

  it("moves host meetings and issues reschedule links for invitee bookings", async () => {
    const { host } = await setup();
    const overview = await getSmartOverview(host.id, "next", now);
    const move = overview.recommendations.find((row) => row.kind === "reschedule_meeting");
    if (!move) throw new Error("missing reschedule");
    const payload = move.payload as { bookingId: string; to: string };

    const moved = await applyRecommendation(host.id, move.id, now);
    expect(moved.ok).toBe(true);
    if (moved.ok) expect(moved.data.rescheduled?.bookingId).toBe(payload.bookingId);
    const [booking] = await db.select().from(bookings).where(eq(bookings.id, payload.bookingId));
    expect(booking?.startAt.toISOString()).toBe(new Date(payload.to).toISOString());

    await db.update(bookings).set({ createdBy: "invitee" }).where(eq(bookings.hostId, host.id));
    const refreshed = await getSmartOverview(host.id, "next", now);
    const inviteeMove = refreshed.recommendations.find((row) => row.kind === "reschedule_meeting");
    if (!inviteeMove) throw new Error("missing invitee reschedule");
    const result = await applyRecommendation(host.id, inviteeMove.id, now);
    expect(result.ok).toBe(true);
    const token = result.ok ? (result.data.link?.split("/booking/")[1] ?? "") : "";
    expect((await findBookingByToken(token))?.purpose).toBe("reschedule");
  });

  it("dismisses recommendations and enforces ownership", async () => {
    const { host } = await setup();
    const other = await createTestUser({ slug: "jan", name: "Jan Nowak" });
    const overview = await getSmartOverview(host.id, "next", now);
    const row = overview.recommendations[0];
    if (!row) throw new Error("missing recommendation");

    expect((await applyRecommendation(other.id, row.id, now)).ok).toBe(false);
    expect((await dismissRecommendation(other.id, row.id)).ok).toBe(false);
    expect((await dismissRecommendation(host.id, row.id)).ok).toBe(true);

    const after = await getSmartOverview(host.id, "next", now);
    expect(after.recommendations.map((candidate) => candidate.id)).not.toContain(row.id);
  });

  it("releases a claimed recommendation when it became stale", async () => {
    const { host } = await setup();
    const overview = await getSmartOverview(host.id, "next", now);
    const row = overview.recommendations.find((candidate) => candidate.kind === "limit_day");
    if (!row) throw new Error("missing limit");
    await db.update(eventTypes).set({ maxBookingsPerDay: 2 }).where(eq(eventTypes.userId, host.id));

    const result = await applyRecommendation(host.id, row.id, now);
    expect(result.ok).toBe(false);
    const [stored] = await db.select().from(recommendations).where(eq(recommendations.id, row.id));
    expect(stored?.status).toBe("proposed");
  });
});
