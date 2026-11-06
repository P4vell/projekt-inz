import "server-only";
import { db } from "@/server/db/client";
import { externalEvents } from "@/server/db/schema";
import { writeTargetCalendar } from "./calendars";
import { findActiveGoogleConnection, withGoogleAccess } from "./connection";
import { invalidateFreebusyCache } from "./freebusy";
import { googleRequest } from "./http";

const calendarApi = "https://www.googleapis.com/calendar/v3";

export const focusBlockTitle = "Czas skupienia";

export async function canCreateFocusBlocks(userId: string): Promise<boolean> {
  const connection = await findActiveGoogleConnection(userId);
  if (!connection) return false;
  return (await writeTargetCalendar(connection.id)) !== null;
}

export async function createFocusBlock(
  userId: string,
  block: { start: Date; end: Date },
): Promise<string | null> {
  const connection = await findActiveGoogleConnection(userId);
  if (!connection) return null;
  const calendar = await writeTargetCalendar(connection.id);
  if (!calendar) return null;
  const url = `${calendarApi}/calendars/${encodeURIComponent(calendar.googleCalendarId)}/events?sendUpdates=none`;
  const event = await withGoogleAccess(connection, async (accessToken) => {
    const { data } = await googleRequest<{ id: string }>(accessToken, url, {
      method: "POST",
      body: {
        summary: focusBlockTitle,
        description: "Blok chroniony przez Slotly.",
        start: { dateTime: block.start.toISOString() },
        end: { dateTime: block.end.toISOString() },
        transparency: "opaque",
        reminders: { useDefault: false },
        extendedProperties: { private: { slotlyFocus: "1" } },
      },
    });
    return data;
  });
  await db
    .insert(externalEvents)
    .values({
      calendarId: calendar.id,
      googleEventId: event.id,
      summary: focusBlockTitle,
      startAt: block.start,
      endAt: block.end,
      slotlyFocusBlock: true,
    })
    .onConflictDoNothing();
  await invalidateFreebusyCache(connection.id);
  return event.id;
}
