import "server-only";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { dayStartInZone } from "@/lib/format";
import { dayMs } from "@/lib/scheduling/intervals";
import { db } from "@/server/db/client";
import {
  bookings,
  calendarConnections,
  connectedCalendars,
  externalEvents,
  profiles,
} from "@/server/db/schema";
import { syncCalendarList, type ConnectedCalendar } from "./calendars";
import { withGoogleAccess, type CalendarConnection } from "./connection";
import { syncBookingToGoogle } from "./events";
import { invalidateFreebusyCache } from "./freebusy";
import { GoogleApiError, GoogleAuthRevokedError, googleRequest } from "./http";

type GoogleEventItem = {
  id: string;
  status?: string;
  summary?: string;
  transparency?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  extendedProperties?: { private?: Record<string, string> };
};

type EventsResponse = { items?: GoogleEventItem[]; nextPageToken?: string; nextSyncToken?: string };

const calendarApi = "https://www.googleapis.com/calendar/v3";
const initialLookbackMs = 30 * dayMs;
const maxPages = 25;

export class SyncTokenExpiredError extends Error {
  constructor() {
    super("Sync token expired");
    this.name = "SyncTokenExpiredError";
  }
}

export type ParsedExternalEvent = {
  googleEventId: string;
  cancelled: boolean;
  summary: string | null;
  startAt: Date;
  endAt: Date;
  isAllDay: boolean;
  isBusy: boolean;
  slotlyBookingId: string | null;
  slotlyFocusBlock: boolean;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseGoogleEvent(
  item: GoogleEventItem,
  timeZone: string,
): ParsedExternalEvent | null {
  const privateProps = item.extendedProperties?.private ?? {};
  const bookingId = privateProps.slotlyBookingId;
  const base = {
    googleEventId: item.id,
    summary: item.summary?.slice(0, 500) ?? null,
    slotlyBookingId: bookingId && uuidPattern.test(bookingId) ? bookingId : null,
    slotlyFocusBlock: privateProps.slotlyFocus === "1",
    isBusy: item.transparency !== "transparent",
  };
  if (item.status === "cancelled") {
    return { ...base, cancelled: true, startAt: new Date(0), endAt: new Date(0), isAllDay: false };
  }
  if (item.start?.dateTime && item.end?.dateTime) {
    const startAt = new Date(item.start.dateTime);
    const endAt = new Date(item.end.dateTime);
    if (!Number.isFinite(startAt.getTime()) || !(endAt > startAt)) return null;
    return { ...base, cancelled: false, startAt, endAt, isAllDay: false };
  }
  if (item.start?.date && item.end?.date) {
    const startAt = dayStartInZone(item.start.date, timeZone);
    const endAt = dayStartInZone(item.end.date, timeZone);
    if (!(endAt > startAt)) return null;
    return { ...base, cancelled: false, startAt, endAt, isAllDay: true };
  }
  return null;
}

async function fetchEvents(
  accessToken: string,
  calendar: ConnectedCalendar,
  now: Date,
): Promise<{ items: GoogleEventItem[]; nextSyncToken: string | null; full: boolean }> {
  const items: GoogleEventItem[] = [];
  let pageToken: string | undefined;
  let nextSyncToken: string | null = null;
  const full = !calendar.syncToken;
  for (let page = 0; page < maxPages; page += 1) {
    const params = new URLSearchParams({ maxResults: "250", singleEvents: "true" });
    if (calendar.syncToken) {
      params.set("syncToken", calendar.syncToken);
    } else {
      params.set("timeMin", new Date(now.getTime() - initialLookbackMs).toISOString());
    }
    if (pageToken) params.set("pageToken", pageToken);
    try {
      const { data } = await googleRequest<EventsResponse>(
        accessToken,
        `${calendarApi}/calendars/${encodeURIComponent(calendar.googleCalendarId)}/events?${params}`,
      );
      items.push(...(data.items ?? []));
      pageToken = data.nextPageToken;
      nextSyncToken = data.nextSyncToken ?? nextSyncToken;
    } catch (error) {
      if (error instanceof GoogleApiError && error.status === 410)
        throw new SyncTokenExpiredError();
      throw error;
    }
    if (!pageToken) break;
  }
  return { items, nextSyncToken, full };
}

async function applyEvents(
  calendar: ConnectedCalendar,
  parsed: ParsedExternalEvent[],
  full: boolean,
  syncToken: string | null,
  now: Date,
): Promise<void> {
  await db.transaction(async (tx) => {
    if (full) await tx.delete(externalEvents).where(eq(externalEvents.calendarId, calendar.id));
    const cancelled = parsed.filter((event) => event.cancelled).map((event) => event.googleEventId);
    if (cancelled.length > 0) {
      await tx
        .delete(externalEvents)
        .where(
          and(
            eq(externalEvents.calendarId, calendar.id),
            inArray(externalEvents.googleEventId, cancelled),
          ),
        );
    }
    const live = parsed.filter((event) => !event.cancelled);
    for (let index = 0; index < live.length; index += 200) {
      const chunk = live.slice(index, index + 200).map((event) => ({
        calendarId: calendar.id,
        googleEventId: event.googleEventId,
        summary: event.summary,
        startAt: event.startAt,
        endAt: event.endAt,
        isAllDay: event.isAllDay,
        isBusy: event.isBusy,
        slotlyBookingId: event.slotlyBookingId,
        slotlyFocusBlock: event.slotlyFocusBlock,
      }));
      await tx
        .insert(externalEvents)
        .values(chunk)
        .onConflictDoUpdate({
          target: [externalEvents.calendarId, externalEvents.googleEventId],
          set: {
            summary: sqlExcluded("summary"),
            startAt: sqlExcluded("start_at"),
            endAt: sqlExcluded("end_at"),
            isAllDay: sqlExcluded("is_all_day"),
            isBusy: sqlExcluded("is_busy"),
            slotlyBookingId: sqlExcluded("slotly_booking_id"),
            slotlyFocusBlock: sqlExcluded("slotly_focus_block"),
            updatedAt: now,
          },
        });
    }
    await tx
      .update(connectedCalendars)
      .set({ syncToken, lastSyncedAt: now })
      .where(eq(connectedCalendars.id, calendar.id));
  });
}

function sqlExcluded(column: string) {
  return sql.raw(`excluded.${column}`);
}

async function syncCalendarEvents(
  connection: CalendarConnection,
  calendar: ConnectedCalendar,
  timeZone: string,
  now: Date,
): Promise<number> {
  return withGoogleAccess(connection, async (accessToken) => {
    let result;
    let current = calendar;
    try {
      result = await fetchEvents(accessToken, current, now);
    } catch (error) {
      if (!(error instanceof SyncTokenExpiredError)) throw error;
      current = { ...calendar, syncToken: null };
      result = await fetchEvents(accessToken, current, now);
    }
    const parsed = result.items
      .map((item) => parseGoogleEvent(item, timeZone))
      .filter((event): event is ParsedExternalEvent => event !== null);
    await applyEvents(current, parsed, result.full, result.nextSyncToken, now);
    return parsed.length;
  });
}

export type ConnectionSyncResult =
  | { ok: true; calendars: number; events: number }
  | { ok: false; reason: "auth_revoked" | "failed" };

export async function syncGoogleConnection(
  connection: CalendarConnection,
  now: Date = new Date(),
): Promise<ConnectionSyncResult> {
  try {
    const calendars = await syncCalendarList(connection);
    const [profile] = await db
      .select({ timeZone: profiles.timeZone })
      .from(profiles)
      .where(eq(profiles.userId, connection.userId))
      .limit(1);
    const timeZone = profile?.timeZone ?? "UTC";
    let events = 0;
    for (const calendar of calendars.filter((item) => item.checkConflicts)) {
      events += await syncCalendarEvents(connection, calendar, timeZone, now);
    }
    await db.delete(externalEvents).where(
      inArray(
        externalEvents.calendarId,
        db
          .select({ id: connectedCalendars.id })
          .from(connectedCalendars)
          .where(
            and(
              eq(connectedCalendars.connectionId, connection.id),
              eq(connectedCalendars.checkConflicts, false),
            ),
          ),
      ),
    );
    await db
      .update(connectedCalendars)
      .set({ syncToken: null })
      .where(
        and(
          eq(connectedCalendars.connectionId, connection.id),
          eq(connectedCalendars.checkConflicts, false),
        ),
      );
    await db
      .update(calendarConnections)
      .set({ lastSyncedAt: now, lastError: null })
      .where(eq(calendarConnections.id, connection.id));
    await invalidateFreebusyCache(connection.id);
    return { ok: true, calendars: calendars.length, events };
  } catch (error) {
    if (error instanceof GoogleAuthRevokedError) return { ok: false, reason: "auth_revoked" };
    const message =
      error instanceof GoogleApiError
        ? `${error.status}:${error.reason ?? "error"}`
        : "sync_failed";
    console.warn("[google] connection sync failed:", message);
    await db
      .update(calendarConnections)
      .set({ lastError: message })
      .where(eq(calendarConnections.id, connection.id));
    return { ok: false, reason: "failed" };
  }
}

export async function retryFailedBookingSyncs(now: Date = new Date(), limit = 25): Promise<number> {
  const rows = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      and(
        inArray(bookings.googleSyncStatus, ["failed", "pending"]),
        gt(bookings.endAt, new Date(now.getTime() - dayMs)),
      ),
    )
    .orderBy(bookings.startAt)
    .limit(limit);
  let synced = 0;
  for (const row of rows) {
    if ((await syncBookingToGoogle(row.id)) === "synced") synced += 1;
  }
  return synced;
}
