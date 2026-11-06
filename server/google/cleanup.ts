import "server-only";
import { and, eq, gt, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/server/db/client";
import { bookings, connectedCalendars, externalEvents } from "@/server/db/schema";
import { findActiveGoogleConnection, withGoogleAccess } from "./connection";
import { GoogleApiError, googleRequest } from "./http";

const calendarApi = "https://www.googleapis.com/calendar/v3";

type PendingDeletion = { calendarId: string; eventId: string; sendUpdates: "all" | "none" };

async function deleteQuietly(accessToken: string, deletion: PendingDeletion): Promise<boolean> {
  const url = `${calendarApi}/calendars/${encodeURIComponent(deletion.calendarId)}/events/${encodeURIComponent(deletion.eventId)}?sendUpdates=${deletion.sendUpdates}`;
  try {
    await googleRequest<undefined>(accessToken, url, { method: "DELETE" });
    return true;
  } catch (error) {
    if (error instanceof GoogleApiError && (error.status === 404 || error.status === 410)) {
      return true;
    }
    console.warn(
      "[google] cleanup delete failed:",
      error instanceof GoogleApiError ? error.status : "unknown",
    );
    return false;
  }
}

export async function removeUpcomingSlotlyEvents(
  userId: string,
  now: Date = new Date(),
): Promise<{ removed: number; failed: number }> {
  const connection = await findActiveGoogleConnection(userId);
  if (!connection) return { removed: 0, failed: 0 };

  const bookingEvents = await db
    .select({ calendarId: bookings.googleCalendarId, eventId: bookings.googleEventId })
    .from(bookings)
    .where(
      and(
        eq(bookings.hostId, userId),
        gt(bookings.endAt, now),
        inArray(bookings.status, ["confirmed", "pending"]),
        isNotNull(bookings.googleEventId),
        isNotNull(bookings.googleCalendarId),
      ),
    );
  const focusEvents = await db
    .select({
      calendarId: connectedCalendars.googleCalendarId,
      eventId: externalEvents.googleEventId,
    })
    .from(externalEvents)
    .innerJoin(connectedCalendars, eq(connectedCalendars.id, externalEvents.calendarId))
    .where(
      and(
        eq(connectedCalendars.connectionId, connection.id),
        eq(externalEvents.slotlyFocusBlock, true),
        gt(externalEvents.endAt, now),
      ),
    );

  const deletions: PendingDeletion[] = [
    ...bookingEvents.flatMap((row) =>
      row.calendarId && row.eventId
        ? [{ calendarId: row.calendarId, eventId: row.eventId, sendUpdates: "all" as const }]
        : [],
    ),
    ...focusEvents.map((row) => ({ ...row, sendUpdates: "none" as const })),
  ];
  if (deletions.length === 0) return { removed: 0, failed: 0 };

  try {
    return await withGoogleAccess(connection, async (accessToken) => {
      let removed = 0;
      for (const deletion of deletions) {
        if (await deleteQuietly(accessToken, deletion)) removed += 1;
      }
      return { removed, failed: deletions.length - removed };
    });
  } catch (error) {
    console.warn("[google] cleanup skipped:", error instanceof Error ? error.name : "unknown");
    return { removed: 0, failed: deletions.length };
  }
}
