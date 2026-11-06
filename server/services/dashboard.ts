import "server-only";
import { and, asc, eq, gt, gte, inArray, lt } from "drizzle-orm";
import { startOfIsoWeek, weekDates } from "@/lib/calendar-grid";
import { addDaysToIsoDate, dayStartInZone, isoDateInZone } from "@/lib/format";
import { dayMs, minuteMs, type Interval } from "@/lib/scheduling/intervals";
import { rankSlots, type RankedSlot } from "@/lib/scheduling/scoring";
import { generateSlots } from "@/lib/scheduling/slots";
import { db } from "@/server/db/client";
import { bookings, calendarConnections, eventTypes } from "@/server/db/schema";
import { getDefaultSchedule } from "./availability";
import { bookingBusyBlocks, externalBusyBlocks } from "./booking/busy";
import { planningContext, scheduleAvailability } from "./smart/planning";

export type DashboardBooking = typeof bookings.$inferSelect & { eventTypeName: string | null };

export type DashboardData = {
  today: string;
  weekStart: string;
  weekDates: string[];
  stats: {
    weekCount: number;
    previousWeekCount: number;
    weekMinutes: number;
    cancellationRate: number | null;
    weekTotal: number;
  };
  todayBookings: DashboardBooking[];
  upcoming: DashboardBooking[];
  bestSlots: RankedSlot[];
  bestSlotMinutes: number;
  connection: {
    status: (typeof calendarConnections.$inferSelect)["status"];
    lastSyncedAt: Date | null;
  } | null;
};

const activeStatuses = ["confirmed", "pending"] as const;

async function bookingsBetween(
  userId: string,
  range: Interval,
  statuses: readonly ("confirmed" | "pending" | "cancelled" | "declined")[],
) {
  return db
    .select({ booking: bookings, eventTypeName: eventTypes.name })
    .from(bookings)
    .leftJoin(eventTypes, eq(eventTypes.id, bookings.eventTypeId))
    .where(
      and(
        eq(bookings.hostId, userId),
        inArray(bookings.status, [...statuses]),
        gte(bookings.startAt, new Date(range.start)),
        lt(bookings.startAt, new Date(range.end)),
      ),
    )
    .orderBy(asc(bookings.startAt));
}

async function bestSlots(userId: string, timeZone: string, now: Date) {
  const [schedule, firstType] = await Promise.all([
    getDefaultSchedule(userId),
    db
      .select({ duration: eventTypes.durationMinutes })
      .from(eventTypes)
      .where(and(eq(eventTypes.userId, userId), eq(eventTypes.isActive, true)))
      .orderBy(asc(eventTypes.createdAt))
      .limit(1),
  ]);
  const availability = scheduleAvailability(schedule);
  const durationMinutes = firstType[0]?.duration ?? 30;
  if (!availability) return { slots: [], durationMinutes };
  const range = { start: now.getTime(), end: now.getTime() + 7 * dayMs };
  const search = { start: range.start - dayMs, end: range.end + dayMs };
  const [bookingBusy, external] = await Promise.all([
    bookingBusyBlocks(db, userId, search),
    externalBusyBlocks(userId, search),
  ]);
  const busy = [...bookingBusy, ...external];
  const slots = generateSlots({
    rules: {
      durationMinutes,
      slotIntervalMinutes: 30,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 0,
      minimumNoticeMinutes: 60,
      bookingWindowDays: 7,
      maxBookingsPerDay: null,
    },
    availability,
    busy,
    range: { from: new Date(range.start), to: new Date(range.end) },
    now,
  });
  const planning = await planningContext({ hostId: userId, timeZone, availability, busy });
  return { slots: rankSlots(slots, { ...planning, now }, { count: 4 }), durationMinutes };
}

export async function getDashboard(
  userId: string,
  timeZone: string,
  now: Date = new Date(),
): Promise<DashboardData> {
  const today = isoDateInZone(now, timeZone);
  const weekStart = startOfIsoWeek(today);
  const dayStart = (date: string) => dayStartInZone(date, timeZone).getTime();
  const week = { start: dayStart(weekStart), end: dayStart(addDaysToIsoDate(weekStart, 7)) };
  const previousWeek = { start: dayStart(addDaysToIsoDate(weekStart, -7)), end: week.start };
  const todayRange = { start: dayStart(today), end: dayStart(addDaysToIsoDate(today, 1)) };

  const [weekRows, previousRows, todayRows, upcomingRows, best, connectionRows] = await Promise.all(
    [
      bookingsBetween(userId, week, ["confirmed", "pending", "cancelled", "declined"]),
      bookingsBetween(userId, previousWeek, activeStatuses),
      bookingsBetween(userId, todayRange, activeStatuses),
      db
        .select({ booking: bookings, eventTypeName: eventTypes.name })
        .from(bookings)
        .leftJoin(eventTypes, eq(eventTypes.id, bookings.eventTypeId))
        .where(
          and(
            eq(bookings.hostId, userId),
            inArray(bookings.status, [...activeStatuses]),
            gt(bookings.endAt, now),
          ),
        )
        .orderBy(asc(bookings.startAt))
        .limit(4),
      bestSlots(userId, timeZone, now),
      db
        .select({
          status: calendarConnections.status,
          lastSyncedAt: calendarConnections.lastSyncedAt,
        })
        .from(calendarConnections)
        .where(
          and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, "google")),
        )
        .limit(1),
    ],
  );

  const flatten = (
    rows: Array<{ booking: typeof bookings.$inferSelect; eventTypeName: string | null }>,
  ) => rows.map((row) => ({ ...row.booking, eventTypeName: row.eventTypeName }));
  const active = weekRows.filter(
    (row) => row.booking.status === "confirmed" || row.booking.status === "pending",
  );
  const cancelled = weekRows.length - active.length;

  return {
    today,
    weekStart,
    weekDates: weekDates(weekStart),
    stats: {
      weekCount: active.length,
      previousWeekCount: previousRows.length,
      weekMinutes: active.reduce(
        (sum, row) =>
          sum + (row.booking.endAt.getTime() - row.booking.startAt.getTime()) / minuteMs,
        0,
      ),
      cancellationRate:
        weekRows.length === 0 ? null : Math.round((cancelled / weekRows.length) * 100),
      weekTotal: weekRows.length,
    },
    todayBookings: flatten(todayRows),
    upcoming: flatten(upcomingRows),
    bestSlots: best.slots,
    bestSlotMinutes: best.durationMinutes,
    connection: connectionRows[0] ?? null,
  };
}
