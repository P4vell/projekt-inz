import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { eventTypeSchema } from "@/lib/validation/event-type";
import { db } from "@/server/db/client";
import { isExclusionViolation } from "@/server/db/errors";
import { bookingAnswers, bookings } from "@/server/db/schema";
import { upsertDefaultWorkingHours } from "@/server/services/availability";
import {
  cancelByToken,
  createPublicBooking,
  findManageableBooking,
  getBookingSummary,
  rescheduleByToken,
  slotTakenMessage,
} from "@/server/services/booking/public";
import { findBookingByToken } from "@/server/services/booking/tokens";
import { createEventType } from "@/server/services/event-types";
import { createTestUser, resetDatabase } from "../support/db";

const now = new Date("2030-03-04T07:00:00Z");
const tuesdayTen = new Date("2030-03-05T09:00:00Z");
const invitee = { name: "Piotr Nowak", email: "piotr@example.com", timeZone: "Europe/Warsaw" };

async function setupHost(overrides: Record<string, unknown> = {}) {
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
      durationMinutes: 30,
      color: "primary",
      locationKind: "phone",
      locationValue: "+48 600 100 200",
      scheduleId: null,
      minimumNoticeMinutes: 60,
      bookingWindowDays: 30,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 15,
      maxBookingsPerDay: null,
      slotIntervalMinutes: null,
      requiresConfirmation: false,
      isActive: true,
      questions: [{ label: "Temat", kind: "text", required: true, options: [] }],
      ...overrides,
    }),
  );
  if (!created.ok) throw new Error(created.error);
  return host;
}

async function book(start: Date, answers: Record<string, unknown> = {}) {
  const [question] = await db.query.eventTypeQuestions.findMany({ limit: 1 });
  return createPublicBooking(
    {
      profileSlug: "anna",
      eventSlug: "konsultacja",
      start,
      invitee,
      answers: question ? { [question.id]: "Projekt strony", ...answers } : answers,
      notes: "Proszę o telefon",
    },
    now,
  );
}

beforeEach(async () => {
  await resetDatabase();
});

describe("public booking", () => {
  it("creates a confirmed booking with answers, notes and tokens", async () => {
    await setupHost();
    const result = await book(tuesdayTen);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { booking, tokens } = result.data;
    expect(booking.status).toBe("confirmed");
    expect(booking.endAt.toISOString()).toBe("2030-03-05T09:30:00.000Z");
    expect(booking.bufferAfterMinutes).toBe(15);
    expect(booking.createdBy).toBe("invitee");
    const answers = await db
      .select()
      .from(bookingAnswers)
      .where(eq(bookingAnswers.bookingId, booking.id));
    expect(answers.map((answer) => [answer.label, answer.answer])).toEqual([
      ["Temat", "Projekt strony"],
      ["Dodatkowe uwagi", "Proszę o telefon"],
    ]);
    expect((await findBookingByToken(tokens.reschedule))?.purpose).toBe("reschedule");
    expect((await getBookingSummary(tokens.cancel))?.eventSlug).toBe("konsultacja");
  });

  it("rejects missing required answers and unavailable times", async () => {
    await setupHost();
    const [question] = await db.query.eventTypeQuestions.findMany({ limit: 1 });
    const missing = await book(tuesdayTen, { [question?.id ?? ""]: "" });
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.fieldErrors?.[`answer.${question?.id}`]).toBeDefined();

    const night = await book(new Date("2030-03-05T22:00:00Z"));
    expect(night.ok).toBe(false);
    const offGrid = await book(new Date("2030-03-05T09:10:00Z"));
    expect(offGrid.ok).toBe(false);
  });

  it("maps a taken slot to an error with the nearest alternatives", async () => {
    await setupHost();
    expect((await book(tuesdayTen)).ok).toBe(true);
    const second = await book(tuesdayTen);
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.error).toBe(slotTakenMessage);
    expect(second.alternatives).toHaveLength(3);
    expect(second.alternatives).not.toContain(tuesdayTen.toISOString());
    expect(second.alternatives).not.toContain("2030-03-05T09:30:00.000Z");
  });

  it("allows exactly one of two concurrent bookings for the same slot", async () => {
    await setupHost();
    const results = await Promise.all([book(tuesdayTen), book(tuesdayTen), book(tuesdayTen)]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    const rows = await db.select().from(bookings);
    expect(rows).toHaveLength(1);
  });

  it("enforces the exclusion constraint at the database level", async () => {
    const host = await setupHost();
    const row = {
      hostId: host.id,
      title: "Ręczne",
      startAt: tuesdayTen,
      endAt: new Date(tuesdayTen.getTime() + 30 * 60_000),
      status: "confirmed" as const,
      inviteeName: "A",
      inviteeEmail: "a@example.com",
      inviteeTimeZone: "UTC",
      locationKind: "phone" as const,
      createdBy: "host" as const,
    };
    await db.insert(bookings).values(row);
    const error = await db
      .insert(bookings)
      .values({ ...row, startAt: new Date(tuesdayTen.getTime() + 15 * 60_000) })
      .then(() => null)
      .catch((caught: unknown) => caught);
    expect(isExclusionViolation(error)).toBe(true);
  });

  it("creates pending bookings when confirmation is required", async () => {
    await setupHost({ requiresConfirmation: true });
    const result = await book(tuesdayTen);
    expect(result.ok && result.data.booking.status).toBe("pending");
    expect((await book(tuesdayTen)).ok).toBe(false);
  });
});

describe("token-based management", () => {
  it("reschedules with the reschedule token and rotates tokens", async () => {
    await setupHost();
    const created = await book(tuesdayTen);
    if (!created.ok) throw new Error(created.error);
    const { tokens } = created.data;

    const viaCancelToken = await rescheduleByToken(
      { token: tokens.cancel, start: new Date("2030-03-06T09:00:00Z") },
      now,
    );
    expect(viaCancelToken.ok).toBe(false);

    const overlappingSelf = await rescheduleByToken(
      { token: tokens.reschedule, start: new Date("2030-03-05T09:30:00Z") },
      now,
    );
    expect(overlappingSelf.ok).toBe(true);
    if (!overlappingSelf.ok) return;
    expect(overlappingSelf.data.booking.startAt.toISOString()).toBe("2030-03-05T09:30:00.000Z");
    expect(await findBookingByToken(tokens.reschedule)).toBeNull();
    expect(await findBookingByToken(tokens.cancel)).toBeNull();
    expect(
      await findManageableBooking(overlappingSelf.data.tokens.reschedule, "reschedule", now),
    ).not.toBeNull();
  });

  it("refuses to reschedule onto another booking", async () => {
    await setupHost();
    const first = await book(tuesdayTen);
    const second = await book(new Date("2030-03-05T11:00:00Z"));
    if (!first.ok || !second.ok) throw new Error("setup failed");
    const result = await rescheduleByToken(
      { token: second.data.tokens.reschedule, start: tuesdayTen },
      now,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.alternatives?.length).toBeGreaterThan(0);
  });

  it("cancels once with a reason and invalidates all tokens", async () => {
    await setupHost();
    const created = await book(tuesdayTen);
    if (!created.ok) throw new Error(created.error);
    const { tokens } = created.data;
    const cancelled = await cancelByToken({ token: tokens.cancel, reason: "Zmiana planów" }, now);
    expect(cancelled.ok).toBe(true);
    if (!cancelled.ok) return;
    expect(cancelled.data.booking.status).toBe("cancelled");
    expect(cancelled.data.booking.cancelledBy).toBe("invitee");
    expect(cancelled.data.booking.cancelReason).toBe("Zmiana planów");
    expect((await cancelByToken({ token: tokens.cancel }, now)).ok).toBe(false);
    expect((await cancelByToken({ token: tokens.reschedule }, now)).ok).toBe(false);
    expect((await book(tuesdayTen)).ok).toBe(true);
  });

  it("does not cancel meetings that already started", async () => {
    await setupHost();
    const created = await book(tuesdayTen);
    if (!created.ok) throw new Error(created.error);
    const later = new Date("2030-03-05T09:05:00Z");
    expect((await cancelByToken({ token: created.data.tokens.cancel }, later)).ok).toBe(false);
  });
});
