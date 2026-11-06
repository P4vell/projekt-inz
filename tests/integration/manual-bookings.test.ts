import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { eventTypeSchema } from "@/lib/validation/event-type";
import { bookingListQuerySchema, manualBookingSchema } from "@/lib/validation/manual-booking";
import { db } from "@/server/db/client";
import { bookings } from "@/server/db/schema";
import { upsertDefaultWorkingHours } from "@/server/services/availability";
import { findBookingByToken } from "@/server/services/booking/tokens";
import {
  approveBooking,
  cancelHostBooking,
  checkHostConflicts,
  declineBooking,
  getHostBookingDetails,
  listHostBookings,
  saveManualBooking,
} from "@/server/services/bookings";
import { createEventType } from "@/server/services/event-types";
import { createTestUser, resetDatabase } from "../support/db";

const now = new Date("2030-03-04T07:00:00Z");

async function setupHost(slug = "anna") {
  const host = await createTestUser({ slug, name: "Anna Kowalska" });
  await upsertDefaultWorkingHours(
    host.id,
    "Europe/Warsaw",
    [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: 9 * 60, end: 17 * 60 })),
  );
  return host;
}

async function bufferedEventType(hostId: string) {
  const created = await createEventType(
    hostId,
    eventTypeSchema.parse({
      name: "Konsultacja",
      slug: "konsultacja",
      description: "",
      durationMinutes: 30,
      color: "primary",
      locationKind: "phone",
      locationValue: "+48 600 100 200",
      scheduleId: null,
      minimumNoticeMinutes: 0,
      bookingWindowDays: 30,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 15,
      maxBookingsPerDay: null,
      slotIntervalMinutes: null,
      requiresConfirmation: false,
      isActive: true,
      questions: [],
    }),
  );
  if (!created.ok) throw new Error(created.error);
  return created.data.id;
}

function input(overrides: Record<string, unknown> = {}) {
  return manualBookingSchema.parse({
    id: null,
    title: "Spotkanie projektowe",
    eventTypeId: null,
    date: "2030-03-05",
    time: "10:00",
    durationMinutes: 30,
    inviteeName: "Piotr Nowak",
    inviteeEmail: "piotr@example.com",
    locationKind: "google_meet",
    locationValue: "",
    hostNotes: "",
    notifyInvitee: true,
    acknowledgeConflicts: false,
    ...overrides,
  });
}

async function create(hostId: string, overrides: Record<string, unknown> = {}) {
  const result = await saveManualBooking(hostId, input(overrides), now);
  if (!result.ok) throw new Error(result.error);
  return result.data.booking;
}

beforeEach(async () => {
  await resetDatabase();
});

describe("manual bookings", () => {
  it("creates a host booking in the host time zone", async () => {
    const host = await setupHost();
    const booking = await create(host.id);
    expect(booking.startAt.toISOString()).toBe("2030-03-05T09:00:00.000Z");
    expect(booking.createdBy).toBe("host");
    expect(booking.status).toBe("confirmed");
    expect(booking.locationValue).toBeNull();
  });

  it("blocks overlapping bookings and suggests free times", async () => {
    const host = await setupHost();
    await create(host.id);
    const check = await checkHostConflicts(
      host.id,
      {
        date: "2030-03-05",
        time: 10 * 60 + 15,
        durationMinutes: 30,
        bookingId: null,
        eventTypeId: null,
      },
      now,
    );
    expect(check.ok && check.data.conflicts.map((c) => [c.kind, c.source])).toEqual([
      ["overlap", "booking"],
    ]);
    expect(check.ok && check.data.suggestions.length).toBeGreaterThan(0);

    const overlapping = await saveManualBooking(
      host.id,
      input({ time: "10:15", acknowledgeConflicts: true }),
      now,
    );
    expect(overlapping.ok).toBe(false);
    if (!overlapping.ok) expect(overlapping.suggestions?.length).toBeGreaterThan(0);
  });

  it("requires acknowledgement for buffer conflicts", async () => {
    const host = await setupHost();
    const eventTypeId = await bufferedEventType(host.id);
    await create(host.id, { eventTypeId });

    const soft = await saveManualBooking(host.id, input({ time: "10:30" }), now);
    expect(soft.ok).toBe(false);
    if (!soft.ok) expect(soft.conflicts?.map((c) => c.kind)).toEqual(["buffer"]);

    const acknowledged = await saveManualBooking(
      host.id,
      input({ time: "10:30", acknowledgeConflicts: true }),
      now,
    );
    expect(acknowledged.ok).toBe(true);
  });

  it("edits a booking and rotates tokens only when the time changes", async () => {
    const host = await setupHost();
    const booking = await create(host.id);

    const renamed = await saveManualBooking(
      host.id,
      input({ id: booking.id, title: "Nowy tytuł" }),
      now,
    );
    expect(renamed.ok && renamed.data.timeChanged).toBe(false);
    expect(renamed.ok && renamed.data.tokens).toBeNull();

    const moved = await saveManualBooking(host.id, input({ id: booking.id, time: "13:00" }), now);
    expect(moved.ok && moved.data.timeChanged).toBe(true);
    if (!moved.ok || !moved.data.tokens) throw new Error("expected tokens");
    expect((await findBookingByToken(moved.data.tokens.reschedule))?.booking.id).toBe(booking.id);
    expect(moved.data.booking.startAt.toISOString()).toBe("2030-03-05T12:00:00.000Z");
  });

  it("enforces ownership on read, edit and transitions", async () => {
    const host = await setupHost();
    const other = await setupHost("jan");
    const booking = await create(host.id);

    expect(await getHostBookingDetails(other.id, booking.id)).toBeNull();
    expect((await saveManualBooking(other.id, input({ id: booking.id }), now)).ok).toBe(false);
    expect((await cancelHostBooking(other.id, booking.id, null)).ok).toBe(false);
    expect((await getHostBookingDetails(host.id, booking.id))?.booking.id).toBe(booking.id);
  });

  it("approves, declines and cancels with valid status transitions", async () => {
    const host = await setupHost();
    const first = await create(host.id);
    const second = await create(host.id, { time: "14:00" });
    await db.update(bookings).set({ status: "pending" }).where(eq(bookings.hostId, host.id));

    const approved = await approveBooking(host.id, first.id);
    expect(approved.ok && approved.data.booking.status).toBe("confirmed");
    expect(approved.ok && approved.data.tokens).not.toBeNull();
    expect((await approveBooking(host.id, first.id)).ok).toBe(false);

    const declined = await declineBooking(host.id, second.id, "Brak terminów");
    expect(declined.ok && declined.data.booking.status).toBe("declined");
    expect(declined.ok && declined.data.booking.cancelReason).toBe("Brak terminów");

    const cancelled = await cancelHostBooking(host.id, first.id, null);
    expect(cancelled.ok && cancelled.data.booking.cancelledBy).toBe("host");
    expect((await cancelHostBooking(host.id, first.id, null)).ok).toBe(false);
    expect((await saveManualBooking(host.id, input({ id: first.id }), now)).ok).toBe(false);
  });

  it("lists bookings per tab with counts, search and pagination", async () => {
    const host = await setupHost();
    await create(host.id, { inviteeName: "Julia Zielińska", inviteeEmail: "julia@example.com" });
    const toCancel = await create(host.id, { time: "12:00" });
    await cancelHostBooking(host.id, toCancel.id, null);
    await db.insert(bookings).values({
      hostId: host.id,
      title: "Stare spotkanie",
      status: "confirmed",
      startAt: new Date("2030-03-01T09:00:00Z"),
      endAt: new Date("2030-03-01T09:30:00Z"),
      inviteeName: "Tomasz Wójcik",
      inviteeEmail: "tomasz@example.com",
      inviteeTimeZone: "Europe/Warsaw",
      locationKind: "google_meet",
      createdBy: "host",
    });

    const upcoming = await listHostBookings(host.id, bookingListQuerySchema.parse({}), now);
    expect(upcoming.items.map((item) => item.inviteeName)).toEqual(["Julia Zielińska"]);
    expect(upcoming.counts).toEqual({ upcoming: 1, pending: 0, past: 1, cancelled: 1 });

    const searched = await listHostBookings(
      host.id,
      bookingListQuerySchema.parse({ tab: "past", q: "wójcik" }),
      now,
    );
    expect(searched.total).toBe(1);

    const empty = await listHostBookings(host.id, bookingListQuerySchema.parse({ q: "nikt" }), now);
    expect(empty.items).toEqual([]);

    const pageTwo = await listHostBookings(
      host.id,
      bookingListQuerySchema.parse({ page: "2" }),
      now,
    );
    expect(pageTwo.items).toEqual([]);
    expect(pageTwo.total).toBe(1);
  });
});
