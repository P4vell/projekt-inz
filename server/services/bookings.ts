import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { fail, notFoundError, type Failure } from "@/lib/result";
import { nearestSlots } from "@/lib/scheduling/alternatives";
import { findConflicts, type Conflict } from "@/lib/scheduling/conflicts";
import { dayMs, minuteMs, type Interval } from "@/lib/scheduling/intervals";
import { generateSlots, type Slot } from "@/lib/scheduling/slots";
import { addDaysToIsoDate, dayStartInZone, zonedDateTime } from "@/lib/format";
import {
  type BookingTab,
  type ConflictView,
  type ManualBookingInput,
} from "@/lib/validation/manual-booking";
import { db, type Executor } from "@/server/db/client";
import { isExclusionViolation } from "@/server/db/errors";
import { bookingAnswers, bookings, eventTypes, profiles, users } from "@/server/db/schema";
import { getDefaultSchedule, scheduleForEventType } from "./availability";
import { bookingBusyBlocks, externalBusyBlocks } from "./booking/busy";
import { lockHost, type Booking, type NotificationHost } from "./booking/public";
import { issueBookingTokens, revokeBookingTokens, type BookingTokenPair } from "./booking/tokens";

export const bookingsPageSize = 20;

export type HostBookingListItem = {
  id: string;
  title: string;
  startAt: Date;
  endAt: Date;
  status: Booking["status"];
  inviteeName: string;
  inviteeEmail: string;
  locationKind: Booking["locationKind"];
  eventTypeName: string | null;
  eventTypeColor: string | null;
};

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

function tabCondition(tab: BookingTab, now: Date): SQL {
  switch (tab) {
    case "upcoming":
      return and(eq(bookings.status, "confirmed"), gte(bookings.endAt, now)) as SQL;
    case "pending":
      return and(eq(bookings.status, "pending"), gte(bookings.endAt, now)) as SQL;
    case "past":
      return and(
        inArray(bookings.status, ["confirmed", "pending"]),
        lt(bookings.endAt, now),
      ) as SQL;
    case "cancelled":
      return inArray(bookings.status, ["cancelled", "declined"]);
  }
}

export async function listHostBookings(
  userId: string,
  query: { tab: BookingTab; q: string | null; eventType: string | null; page: number },
  now: Date = new Date(),
) {
  const filters: SQL[] = [eq(bookings.hostId, userId)];
  if (query.q) {
    const pattern = `%${escapeLike(query.q)}%`;
    const search = or(
      ilike(bookings.inviteeName, pattern),
      ilike(bookings.inviteeEmail, pattern),
      ilike(bookings.title, pattern),
    );
    if (search) filters.push(search);
  }
  if (query.eventType) filters.push(eq(bookings.eventTypeId, query.eventType));
  const base = and(...filters);
  const where = and(base, tabCondition(query.tab, now));
  const ascending = query.tab === "upcoming" || query.tab === "pending";

  const [items, [counts]] = await Promise.all([
    db
      .select({
        id: bookings.id,
        title: bookings.title,
        startAt: bookings.startAt,
        endAt: bookings.endAt,
        status: bookings.status,
        inviteeName: bookings.inviteeName,
        inviteeEmail: bookings.inviteeEmail,
        locationKind: bookings.locationKind,
        eventTypeName: eventTypes.name,
        eventTypeColor: eventTypes.color,
      })
      .from(bookings)
      .leftJoin(eventTypes, eq(eventTypes.id, bookings.eventTypeId))
      .where(where)
      .orderBy(ascending ? asc(bookings.startAt) : desc(bookings.startAt))
      .limit(bookingsPageSize)
      .offset((query.page - 1) * bookingsPageSize),
    db
      .select({
        upcoming: sql<number>`count(*) filter (where ${tabCondition("upcoming", now)})`.mapWith(
          Number,
        ),
        pending: sql<number>`count(*) filter (where ${tabCondition("pending", now)})`.mapWith(
          Number,
        ),
        past: sql<number>`count(*) filter (where ${tabCondition("past", now)})`.mapWith(Number),
        cancelled: sql<number>`count(*) filter (where ${tabCondition("cancelled", now)})`.mapWith(
          Number,
        ),
      })
      .from(bookings)
      .where(base),
  ]);
  const tabCounts: Record<BookingTab, number> = counts ?? {
    upcoming: 0,
    pending: 0,
    past: 0,
    cancelled: 0,
  };
  return { items, counts: tabCounts, total: tabCounts[query.tab], pageSize: bookingsPageSize };
}

export async function listHostBookingsInRange(userId: string, range: Interval) {
  return db
    .select({
      id: bookings.id,
      title: bookings.title,
      startAt: bookings.startAt,
      endAt: bookings.endAt,
      status: bookings.status,
      inviteeName: bookings.inviteeName,
      locationKind: bookings.locationKind,
      eventTypeColor: eventTypes.color,
    })
    .from(bookings)
    .leftJoin(eventTypes, eq(eventTypes.id, bookings.eventTypeId))
    .where(
      and(
        eq(bookings.hostId, userId),
        inArray(bookings.status, ["confirmed", "pending"]),
        lt(bookings.startAt, new Date(range.end)),
        gte(bookings.endAt, new Date(range.start)),
      ),
    )
    .orderBy(asc(bookings.startAt));
}

export async function getHostBookingDetails(userId: string, bookingId: string) {
  const [row] = await db
    .select({ booking: bookings, eventTypeName: eventTypes.name, eventTypeColor: eventTypes.color })
    .from(bookings)
    .leftJoin(eventTypes, eq(eventTypes.id, bookings.eventTypeId))
    .where(and(eq(bookings.id, bookingId), eq(bookings.hostId, userId)))
    .limit(1);
  if (!row) return null;
  const answers = await db
    .select({ label: bookingAnswers.label, answer: bookingAnswers.answer })
    .from(bookingAnswers)
    .where(eq(bookingAnswers.bookingId, bookingId))
    .orderBy(asc(bookingAnswers.position));
  return { ...row, answers };
}

async function hostTimeZone(userId: string, executor: Executor = db): Promise<string> {
  const [row] = await executor
    .select({ timeZone: profiles.timeZone })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);
  return row?.timeZone ?? "UTC";
}

export async function hostForNotifications(userId: string): Promise<NotificationHost | null> {
  const [row] = await db
    .select({ name: users.name, email: users.email, timeZone: profiles.timeZone })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) return null;
  return { name: row.name ?? row.email, email: row.email, timeZone: row.timeZone ?? "UTC" };
}

async function eventTypeBuffers(userId: string, eventTypeId: string | null, executor: Executor) {
  if (!eventTypeId)
    return { found: true, before: 0, after: 0, slotInterval: null, scheduleId: null };
  const [row] = await executor
    .select({
      before: eventTypes.bufferBeforeMinutes,
      after: eventTypes.bufferAfterMinutes,
      slotInterval: eventTypes.slotIntervalMinutes,
      scheduleId: eventTypes.scheduleId,
    })
    .from(eventTypes)
    .where(and(eq(eventTypes.id, eventTypeId), eq(eventTypes.userId, userId)))
    .limit(1);
  return row
    ? { found: true, ...row }
    : { found: false, before: 0, after: 0, slotInterval: null, scheduleId: null };
}

function toConflictView(conflict: Conflict): ConflictView {
  return {
    kind: conflict.kind,
    source: conflict.block.source,
    title: conflict.block.title ?? null,
    start: new Date(conflict.block.start).toISOString(),
    end: new Date(conflict.block.end).toISOString(),
  };
}

async function conflictsFor(
  userId: string,
  candidate: Interval & { bufferBefore: number; bufferAfter: number },
  options: {
    excludeBookingId?: string;
    executor?: Executor;
    externalBusy?: Awaited<ReturnType<typeof externalBusyBlocks>>;
  },
): Promise<Conflict[]> {
  const executor = options.executor ?? db;
  const range = { start: candidate.start - dayMs, end: candidate.end + dayMs };
  const [bookingBusy, external] = await Promise.all([
    bookingBusyBlocks(executor, userId, range, options.excludeBookingId),
    options.externalBusy ??
      externalBusyBlocks(userId, range, { executor, excludeBookingId: options.excludeBookingId }),
  ]);
  return findConflicts(candidate, [...bookingBusy, ...external]);
}

export async function checkHostConflicts(
  userId: string,
  input: {
    date: string;
    time: number;
    durationMinutes: number;
    bookingId: string | null;
    eventTypeId: string | null;
  },
  now: Date = new Date(),
): Promise<{ ok: true; data: { conflicts: ConflictView[]; suggestions: string[] } } | Failure> {
  const timeZone = await hostTimeZone(userId);
  const start = zonedDateTime(input.date, input.time, timeZone);
  if (!start) return fail("Ta godzina nie istnieje z powodu zmiany czasu.");
  const buffers = await eventTypeBuffers(userId, input.eventTypeId, db);
  const candidate = {
    start: start.getTime(),
    end: start.getTime() + input.durationMinutes * minuteMs,
    bufferBefore: buffers.before,
    bufferAfter: buffers.after,
  };
  const conflicts = await conflictsFor(userId, candidate, {
    excludeBookingId: input.bookingId ?? undefined,
  });
  const suggestions =
    conflicts.length > 0
      ? await suggestFreeSlots(userId, {
          date: input.date,
          target: start,
          durationMinutes: input.durationMinutes,
          buffers,
          excludeBookingId: input.bookingId ?? undefined,
          timeZone,
          now,
        })
      : [];
  return {
    ok: true,
    data: {
      conflicts: conflicts.map(toConflictView),
      suggestions: suggestions.map((slot) => slot.start.toISOString()),
    },
  };
}

async function suggestFreeSlots(
  userId: string,
  input: {
    date: string;
    target: Date;
    durationMinutes: number;
    buffers: {
      before: number;
      after: number;
      slotInterval: number | null;
      scheduleId: string | null;
    };
    excludeBookingId?: string;
    timeZone: string;
    now: Date;
  },
): Promise<Slot[]> {
  const schedule = input.buffers.scheduleId
    ? await scheduleForEventType(userId, input.buffers.scheduleId)
    : await getDefaultSchedule(userId);
  if (!schedule) return [];
  const from = new Date(
    Math.max(input.now.getTime(), dayStartInZone(input.date, input.timeZone).getTime()),
  );
  const to = dayStartInZone(addDaysToIsoDate(input.date, 7), input.timeZone);
  if (to <= from) return [];
  const range = { start: from.getTime() - dayMs, end: to.getTime() + dayMs };
  const [bookingBusy, external] = await Promise.all([
    bookingBusyBlocks(db, userId, range, input.excludeBookingId),
    externalBusyBlocks(userId, range, { excludeBookingId: input.excludeBookingId }),
  ]);
  const slots = generateSlots({
    rules: {
      durationMinutes: input.durationMinutes,
      slotIntervalMinutes: input.buffers.slotInterval ?? 30,
      bufferBeforeMinutes: input.buffers.before,
      bufferAfterMinutes: input.buffers.after,
      minimumNoticeMinutes: 0,
      bookingWindowDays: 365,
      maxBookingsPerDay: null,
    },
    availability: {
      timeZone: schedule.timeZone,
      weekly: schedule.rules.map((rule) => ({
        weekday: rule.weekday,
        startMinute: rule.startMinute,
        endMinute: rule.endMinute,
      })),
      overrides: schedule.overrides.map((override) => ({
        startDate: override.startDate,
        endDate: override.endDate,
        isUnavailable: override.isUnavailable,
        ranges: override.ranges,
      })),
    },
    busy: [...bookingBusy, ...external],
    range: { from, to },
    now: input.now,
  });
  return nearestSlots(slots, input.target, 3);
}

export type ManualBookingFailure = Failure & { conflicts?: ConflictView[]; suggestions?: string[] };
export type ManualBookingSuccess = {
  ok: true;
  data: { booking: Booking; tokens: BookingTokenPair | null; timeChanged: boolean };
};

const overlapMessage = "Ten termin pokrywa się z innym spotkaniem w Slotly.";

export async function saveManualBooking(
  userId: string,
  input: ManualBookingInput,
  now: Date = new Date(),
): Promise<ManualBookingSuccess | ManualBookingFailure> {
  const timeZone = await hostTimeZone(userId);
  const start = zonedDateTime(input.date, input.time, timeZone);
  if (!start)
    return fail("Popraw zaznaczone pola.", { time: "Ta godzina nie istnieje (zmiana czasu)" });
  const end = new Date(start.getTime() + input.durationMinutes * minuteMs);
  const buffers = await eventTypeBuffers(userId, input.eventTypeId, db);
  if (!buffers.found) return fail(notFoundError);

  const existing = input.id
    ? (
        await db
          .select()
          .from(bookings)
          .where(and(eq(bookings.id, input.id), eq(bookings.hostId, userId)))
          .limit(1)
      )[0]
    : undefined;
  if (input.id && !existing) return fail(notFoundError);
  if (existing && !["confirmed", "pending"].includes(existing.status)) {
    return fail("Nie można edytować anulowanego spotkania.");
  }
  const timeChanged =
    !existing ||
    existing.startAt.getTime() !== start.getTime() ||
    existing.endAt.getTime() !== end.getTime();
  if (timeChanged && start < now && !existing) {
    return fail("Popraw zaznaczone pola.", { time: "Wybierz termin w przyszłości" });
  }

  const candidate = {
    start: start.getTime(),
    end: end.getTime(),
    bufferBefore: buffers.before,
    bufferAfter: buffers.after,
  };
  const externalBusy = await externalBusyBlocks(
    userId,
    { start: candidate.start - dayMs, end: candidate.end + dayMs },
    { excludeBookingId: existing?.id },
  );

  type Outcome =
    | { kind: "saved"; booking: Booking; tokens: BookingTokenPair | null }
    | { kind: "conflicts"; conflicts: Conflict[] };
  let outcome: Outcome;
  try {
    outcome = await db.transaction(async (tx): Promise<Outcome> => {
      await lockHost(tx, userId);
      const conflicts = timeChanged
        ? await conflictsFor(userId, candidate, {
            executor: tx,
            excludeBookingId: existing?.id,
            externalBusy,
          })
        : [];
      const hardConflict = conflicts.some(
        (conflict) => conflict.kind === "overlap" && conflict.block.source === "booking",
      );
      if (hardConflict || (conflicts.length > 0 && !input.acknowledgeConflicts)) {
        return { kind: "conflicts", conflicts };
      }
      const values = {
        title: input.title,
        eventTypeId: input.eventTypeId,
        startAt: start,
        endAt: end,
        inviteeName: input.inviteeName,
        inviteeEmail: input.inviteeEmail,
        locationKind: input.locationKind,
        locationValue: input.locationValue,
        hostNotes: input.hostNotes,
        bufferBeforeMinutes: buffers.before,
        bufferAfterMinutes: buffers.after,
      };
      const [booking] = existing
        ? await tx
            .update(bookings)
            .set({ ...values, updatedAt: now })
            .where(eq(bookings.id, existing.id))
            .returning()
        : await tx
            .insert(bookings)
            .values({
              ...values,
              hostId: userId,
              status: "confirmed",
              inviteeTimeZone: timeZone,
              createdBy: "host",
            })
            .returning();
      if (!booking) throw new Error("Booking write returned no row");
      let tokens: BookingTokenPair | null = null;
      if (timeChanged) {
        await revokeBookingTokens(tx, booking.id);
        tokens = await issueBookingTokens(tx, booking.id, end);
      }
      return { kind: "saved", booking, tokens };
    });
  } catch (error) {
    if (isExclusionViolation(error)) return fail(overlapMessage);
    throw error;
  }

  if (outcome.kind === "conflicts") {
    const hard = outcome.conflicts.some(
      (conflict) => conflict.kind === "overlap" && conflict.block.source === "booking",
    );
    const suggestions = await suggestFreeSlots(userId, {
      date: input.date,
      target: start,
      durationMinutes: input.durationMinutes,
      buffers,
      excludeBookingId: existing?.id,
      timeZone,
      now,
    });
    return {
      ...fail(
        hard
          ? overlapMessage
          : "Wybrany termin koliduje z innymi wydarzeniami. Potwierdź, aby utworzyć mimo to.",
      ),
      conflicts: outcome.conflicts.map(toConflictView),
      suggestions: suggestions.map((slot) => slot.start.toISOString()),
    };
  }
  return {
    ok: true,
    data: {
      booking: outcome.booking,
      tokens: outcome.tokens,
      timeChanged: Boolean(existing) && timeChanged,
    },
  };
}

type TransitionResult =
  { ok: true; data: { booking: Booking; tokens: BookingTokenPair | null } } | Failure;

async function transition(
  userId: string,
  bookingId: string,
  allowed: Booking["status"][],
  apply: (booking: Booking) => Partial<typeof bookings.$inferInsert>,
  tokens: "revoke" | "rotate",
): Promise<TransitionResult> {
  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(bookings)
      .where(and(eq(bookings.id, bookingId), eq(bookings.hostId, userId)))
      .for("update")
      .limit(1);
    if (!current) return fail(notFoundError);
    if (!allowed.includes(current.status)) return fail("Tego spotkania nie można już zmienić.");
    const [booking] = await tx
      .update(bookings)
      .set({ ...apply(current), updatedAt: new Date() })
      .where(eq(bookings.id, current.id))
      .returning();
    if (!booking) return fail(notFoundError);
    await revokeBookingTokens(tx, booking.id);
    const issued =
      tokens === "rotate" ? await issueBookingTokens(tx, booking.id, booking.endAt) : null;
    return { ok: true, data: { booking, tokens: issued } };
  });
}

export function cancelHostBooking(userId: string, bookingId: string, reason: string | null) {
  return transition(
    userId,
    bookingId,
    ["confirmed", "pending"],
    () => ({
      status: "cancelled",
      cancelledAt: new Date(),
      cancelledBy: "host",
      cancelReason: reason,
    }),
    "revoke",
  );
}

export function approveBooking(userId: string, bookingId: string) {
  return transition(userId, bookingId, ["pending"], () => ({ status: "confirmed" }), "rotate");
}

export function declineBooking(userId: string, bookingId: string, reason: string | null) {
  return transition(
    userId,
    bookingId,
    ["pending"],
    () => ({
      status: "declined",
      cancelledAt: new Date(),
      cancelledBy: "host",
      cancelReason: reason,
    }),
    "revoke",
  );
}
