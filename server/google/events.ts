import "server-only";
import { eq } from "drizzle-orm";
import { locationMeta } from "@/lib/event-types";
import { db } from "@/server/db/client";
import { bookings } from "@/server/db/schema";
import { writeTargetCalendar } from "./calendars";
import {
  findActiveGoogleConnection,
  withGoogleAccess,
  type CalendarConnection,
} from "./connection";
import { invalidateFreebusyCache } from "./freebusy";
import { GoogleApiError, GoogleAuthRevokedError, googleRequest } from "./http";

type Booking = typeof bookings.$inferSelect;

type GoogleEvent = {
  id: string;
  etag?: string;
  status?: string;
  hangoutLink?: string;
  conferenceData?: { entryPoints?: Array<{ entryPointType?: string; uri?: string }> };
};

const calendarApi = "https://www.googleapis.com/calendar/v3";

export function googleEventIdFor(bookingId: string): string {
  return `slotly${bookingId.replaceAll("-", "").toLowerCase()}`;
}

function eventsUrl(calendarId: string, eventId?: string, query?: Record<string, string>): string {
  const base = `${calendarApi}/calendars/${encodeURIComponent(calendarId)}/events`;
  const path = eventId ? `${base}/${encodeURIComponent(eventId)}` : base;
  const params = new URLSearchParams({ sendUpdates: "none", ...query });
  return `${path}?${params}`;
}

function meetUrlOf(event: GoogleEvent): string | null {
  return (
    event.hangoutLink ??
    event.conferenceData?.entryPoints?.find((entry) => entry.entryPointType === "video")?.uri ??
    null
  );
}

export function googleEventBody(booking: Booking, options: { withConference: boolean }) {
  const location =
    booking.locationKind === "google_meet"
      ? undefined
      : [locationMeta[booking.locationKind].label, booking.locationValue]
          .filter(Boolean)
          .join(": ");
  return {
    summary: `${booking.title} — ${booking.inviteeName}`,
    description: `Spotkanie zarezerwowane przez Slotly.\nUczestnik: ${booking.inviteeName} <${booking.inviteeEmail}>`,
    start: { dateTime: booking.startAt.toISOString() },
    end: { dateTime: booking.endAt.toISOString() },
    status: booking.status === "pending" ? "tentative" : "confirmed",
    location,
    attendees: [{ email: booking.inviteeEmail, displayName: booking.inviteeName }],
    extendedProperties: { private: { slotlyBookingId: booking.id } },
    ...(options.withConference && booking.locationKind === "google_meet"
      ? {
          conferenceData: {
            createRequest: {
              requestId: booking.id,
              conferenceSolutionKey: { type: "hangoutsMeet" },
            },
          },
        }
      : {}),
  };
}

async function upsertEvent(
  connection: CalendarConnection,
  calendarId: string,
  booking: Booking,
): Promise<GoogleEvent> {
  const eventId = booking.googleEventId ?? googleEventIdFor(booking.id);
  return withGoogleAccess(connection, async (accessToken) => {
    if (booking.googleEventId) {
      try {
        const { data } = await googleRequest<GoogleEvent>(
          accessToken,
          eventsUrl(calendarId, eventId, { conferenceDataVersion: "1" }),
          { method: "PATCH", body: googleEventBody(booking, { withConference: !booking.meetUrl }) },
        );
        return data;
      } catch (error) {
        if (!(error instanceof GoogleApiError) || (error.status !== 404 && error.status !== 410)) {
          throw error;
        }
      }
    }
    try {
      const { data } = await googleRequest<GoogleEvent>(
        accessToken,
        eventsUrl(calendarId, undefined, { conferenceDataVersion: "1" }),
        {
          method: "POST",
          body: { id: eventId, ...googleEventBody(booking, { withConference: true }) },
        },
      );
      return data;
    } catch (error) {
      if (!(error instanceof GoogleApiError) || error.status !== 409) throw error;
      const { data } = await googleRequest<GoogleEvent>(
        accessToken,
        eventsUrl(calendarId, eventId, { conferenceDataVersion: "1" }),
        { method: "PATCH", body: googleEventBody(booking, { withConference: true }) },
      );
      return data;
    }
  });
}

async function deleteEvent(
  connection: CalendarConnection,
  calendarId: string,
  eventId: string,
): Promise<void> {
  await withGoogleAccess(connection, async (accessToken) => {
    try {
      await googleRequest<undefined>(accessToken, eventsUrl(calendarId, eventId), {
        method: "DELETE",
      });
    } catch (error) {
      if (error instanceof GoogleApiError && (error.status === 404 || error.status === 410)) {
        return;
      }
      throw error;
    }
  });
}

async function calendarForBooking(
  connection: CalendarConnection,
  booking: Booking,
): Promise<string | null> {
  if (booking.googleEventId && booking.googleCalendarId) return booking.googleCalendarId;
  return (await writeTargetCalendar(connection.id))?.googleCalendarId ?? null;
}

function syncErrorMessage(error: unknown): string {
  if (error instanceof GoogleAuthRevokedError) return "auth_revoked";
  if (error instanceof GoogleApiError) return `${error.status}:${error.reason ?? "error"}`;
  return error instanceof Error ? error.name : "unknown";
}

export type BookingSyncResult = "synced" | "skipped" | "failed";

export async function syncBookingToGoogle(bookingId: string): Promise<BookingSyncResult> {
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  if (!booking) return "skipped";
  const active = ["confirmed", "pending"].includes(booking.status);
  const connection = await findActiveGoogleConnection(booking.hostId);

  if (!connection) {
    if (booking.googleEventId || booking.googleSyncStatus === "pending") {
      await db
        .update(bookings)
        .set({ googleSyncStatus: "failed", googleSyncError: "not_connected" })
        .where(eq(bookings.id, booking.id));
      return "failed";
    }
    return "skipped";
  }

  try {
    if (!active) {
      if (booking.googleEventId && booking.googleCalendarId) {
        await deleteEvent(connection, booking.googleCalendarId, booking.googleEventId);
      }
      await db
        .update(bookings)
        .set({
          googleSyncStatus: booking.googleEventId ? "synced" : "not_applicable",
          googleSyncError: null,
        })
        .where(eq(bookings.id, booking.id));
      await invalidateFreebusyCache(connection.id);
      return booking.googleEventId ? "synced" : "skipped";
    }

    const calendarId = await calendarForBooking(connection, booking);
    if (!calendarId) {
      await db
        .update(bookings)
        .set({ googleSyncStatus: "not_applicable", googleSyncError: null })
        .where(eq(bookings.id, booking.id));
      return "skipped";
    }
    const event = await upsertEvent(connection, calendarId, booking);
    await db
      .update(bookings)
      .set({
        googleCalendarId: calendarId,
        googleEventId: event.id,
        googleEtag: event.etag ?? null,
        meetUrl:
          booking.locationKind === "google_meet" ? (meetUrlOf(event) ?? booking.meetUrl) : null,
        googleSyncStatus: "synced",
        googleSyncError: null,
      })
      .where(eq(bookings.id, booking.id));
    await invalidateFreebusyCache(connection.id);
    return "synced";
  } catch (error) {
    console.warn("[google] booking sync failed:", syncErrorMessage(error));
    await db
      .update(bookings)
      .set({ googleSyncStatus: "failed", googleSyncError: syncErrorMessage(error) })
      .where(eq(bookings.id, booking.id));
    return "failed";
  }
}
