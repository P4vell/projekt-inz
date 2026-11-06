import "server-only";
import { and, eq, gt, gte, lte, lt } from "drizzle-orm";
import { type BusyBlock } from "@/lib/scheduling/conflicts";
import {
  dayMs,
  hourMs,
  mergeIntervals,
  subtractIntervals,
  type Interval,
} from "@/lib/scheduling/intervals";
import { db } from "@/server/db/client";
import { freebusyCache } from "@/server/db/schema";
import { conflictCalendars } from "./calendars";
import {
  findActiveGoogleConnection,
  withGoogleAccess,
  type CalendarConnection,
} from "./connection";
import { GoogleAuthRevokedError, googleRequest } from "./http";

export const freebusyTtlMs = 2 * 60_000;
const maxRangeMs = 95 * dayMs;
const calendarApi = "https://www.googleapis.com/calendar/v3";

type FreeBusyResponse = {
  calendars?: Record<
    string,
    { busy?: Array<{ start: string; end: string }>; errors?: Array<{ reason?: string }> }
  >;
};

export function cacheWindow(range: Interval): Interval {
  const start = Math.floor(range.start / hourMs) * hourMs;
  const end = Math.ceil(range.end / dayMs) * dayMs;
  return { start, end: Math.min(end, start + maxRangeMs) };
}

async function cachedBusy(connectionId: string, range: Interval, now: Date) {
  const [row] = await db
    .select()
    .from(freebusyCache)
    .where(
      and(
        eq(freebusyCache.connectionId, connectionId),
        lte(freebusyCache.rangeStart, new Date(range.start)),
        gte(freebusyCache.rangeEnd, new Date(range.end)),
        gt(freebusyCache.expiresAt, now),
      ),
    )
    .limit(1);
  return row?.busy ?? null;
}

async function fetchBusy(
  connection: CalendarConnection,
  window: Interval,
): Promise<Array<{ start: string; end: string }>> {
  const calendars = await conflictCalendars(connection.id);
  if (calendars.length === 0) return [];
  const response = await withGoogleAccess(connection, (accessToken) =>
    googleRequest<FreeBusyResponse>(accessToken, `${calendarApi}/freeBusy`, {
      method: "POST",
      body: {
        timeMin: new Date(window.start).toISOString(),
        timeMax: new Date(window.end).toISOString(),
        items: calendars.map((calendar) => ({ id: calendar.googleCalendarId })),
      },
    }),
  );
  return Object.values(response.data.calendars ?? {}).flatMap((calendar) => calendar.busy ?? []);
}

export async function invalidateFreebusyCache(connectionId: string): Promise<void> {
  await db.delete(freebusyCache).where(eq(freebusyCache.connectionId, connectionId));
}

export async function purgeExpiredFreebusy(now: Date = new Date()): Promise<void> {
  await db.delete(freebusyCache).where(lt(freebusyCache.expiresAt, now));
}

export async function googleBusyBlocks(
  userId: string,
  range: Interval,
  options: { ignore?: Interval[]; now?: Date } = {},
): Promise<BusyBlock[] | null> {
  const connection = await findActiveGoogleConnection(userId);
  if (!connection) return null;
  const now = options.now ?? new Date();
  const window = cacheWindow(range);
  try {
    let busy = await cachedBusy(connection.id, window, now);
    if (!busy) {
      busy = await fetchBusy(connection, window);
      const expiresAt = new Date(now.getTime() + freebusyTtlMs);
      await db
        .insert(freebusyCache)
        .values({
          connectionId: connection.id,
          rangeStart: new Date(window.start),
          rangeEnd: new Date(window.end),
          busy,
          expiresAt,
        })
        .onConflictDoUpdate({
          target: [freebusyCache.connectionId, freebusyCache.rangeStart, freebusyCache.rangeEnd],
          set: { busy, expiresAt },
        });
    }
    const intervals = mergeIntervals(
      busy
        .map((block) => ({ start: Date.parse(block.start), end: Date.parse(block.end) }))
        .filter((interval) => Number.isFinite(interval.start) && interval.end > interval.start)
        .filter((interval) => interval.end > range.start && interval.start < range.end),
    );
    const visible = options.ignore?.length
      ? subtractIntervals(intervals, options.ignore)
      : intervals;
    return visible.map((interval) => ({ ...interval, source: "google" as const }));
  } catch (error) {
    if (!(error instanceof GoogleAuthRevokedError)) {
      console.warn(
        "[google] freebusy failed, using synced events:",
        error instanceof Error ? error.message : "unknown",
      );
    }
    return null;
  }
}
