import "server-only";
import { and, eq, gt, inArray, isNull, lt, ne } from "drizzle-orm";
import { type BusyBlock } from "@/lib/scheduling/conflicts";
import { hourMs, type Interval } from "@/lib/scheduling/intervals";
import { db, type Executor } from "@/server/db/client";
import {
  bookings,
  calendarConnections,
  connectedCalendars,
  externalEvents,
} from "@/server/db/schema";
import { googleBusyBlocks } from "@/server/google/freebusy";

const bufferMargin = 2 * hourMs;

export type BookingBusyBlock = BusyBlock & { eventTypeId: string | null };

export async function bookingBusyBlocks(
  executor: Executor,
  hostId: string,
  range: Interval,
  excludeBookingId?: string,
): Promise<BookingBusyBlock[]> {
  const conditions = [
    eq(bookings.hostId, hostId),
    inArray(bookings.status, ["confirmed", "pending"]),
    lt(bookings.startAt, new Date(range.end + bufferMargin)),
    gt(bookings.endAt, new Date(range.start - bufferMargin)),
  ];
  if (excludeBookingId) conditions.push(ne(bookings.id, excludeBookingId));
  const rows = await executor
    .select({
      id: bookings.id,
      title: bookings.title,
      startAt: bookings.startAt,
      endAt: bookings.endAt,
      bufferBefore: bookings.bufferBeforeMinutes,
      bufferAfter: bookings.bufferAfterMinutes,
      eventTypeId: bookings.eventTypeId,
    })
    .from(bookings)
    .where(and(...conditions));
  return rows.map((row) => ({
    id: row.id,
    source: "booking",
    title: row.title,
    start: row.startAt.getTime(),
    end: row.endAt.getTime(),
    bufferBefore: row.bufferBefore,
    bufferAfter: row.bufferAfter,
    eventTypeId: row.eventTypeId,
  }));
}

export async function syncedExternalBusyBlocks(
  hostId: string,
  range: Interval,
  executor: Executor = db,
): Promise<BusyBlock[]> {
  const rows = await executor
    .select({
      id: externalEvents.id,
      summary: externalEvents.summary,
      startAt: externalEvents.startAt,
      endAt: externalEvents.endAt,
      focus: externalEvents.slotlyFocusBlock,
    })
    .from(externalEvents)
    .innerJoin(connectedCalendars, eq(connectedCalendars.id, externalEvents.calendarId))
    .innerJoin(calendarConnections, eq(calendarConnections.id, connectedCalendars.connectionId))
    .where(
      and(
        eq(calendarConnections.userId, hostId),
        eq(calendarConnections.status, "connected"),
        eq(connectedCalendars.checkConflicts, true),
        eq(externalEvents.isBusy, true),
        isNull(externalEvents.slotlyBookingId),
        lt(externalEvents.startAt, new Date(range.end)),
        gt(externalEvents.endAt, new Date(range.start)),
      ),
    );
  return rows.map((row) => ({
    id: `external:${row.id}`,
    source: row.focus ? "focus" : "google",
    title: row.summary ?? undefined,
    start: row.startAt.getTime(),
    end: row.endAt.getTime(),
  }));
}

export async function externalBusyBlocks(
  hostId: string,
  range: Interval,
  options: { executor?: Executor; excludeBookingId?: string } = {},
): Promise<BusyBlock[]> {
  const executor = options.executor ?? db;
  const ignore: Interval[] = [];
  if (options.excludeBookingId) {
    const [excluded] = await executor
      .select({ startAt: bookings.startAt, endAt: bookings.endAt })
      .from(bookings)
      .where(and(eq(bookings.id, options.excludeBookingId), eq(bookings.hostId, hostId)))
      .limit(1);
    if (excluded) ignore.push({ start: excluded.startAt.getTime(), end: excluded.endAt.getTime() });
  }
  const [synced, live] = await Promise.all([
    syncedExternalBusyBlocks(hostId, range, executor),
    googleBusyBlocks(hostId, range, { ignore }),
  ]);
  return live ? [...synced, ...live] : synced;
}
