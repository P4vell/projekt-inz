import "server-only";
import type { BookingDraft, EventTypeOption } from "@/components/bookings/booking-dialog";
import type { BookingDetailsView } from "@/components/bookings/booking-drawer";
import { locationMeta } from "@/lib/event-types";
import { formatDateLong, formatTime, formatTimeRange, isoDateInZone } from "@/lib/format";
import { minuteMs } from "@/lib/scheduling/intervals";
import { timeZoneAbbreviation } from "@/lib/time-zones";
import { locationLabel } from "./booking/notify";
import { type getHostBookingDetails } from "./bookings";
import { listEventTypes } from "./event-types";

type Details = NonNullable<Awaited<ReturnType<typeof getHostBookingDetails>>>;

export function bookingDraft(details: Details, timeZone: string): BookingDraft {
  const { booking } = details;
  return {
    id: booking.id,
    title: booking.title,
    eventTypeId: booking.eventTypeId,
    date: isoDateInZone(booking.startAt, timeZone),
    time: formatTime(booking.startAt, timeZone),
    durationMinutes: Math.round((booking.endAt.getTime() - booking.startAt.getTime()) / minuteMs),
    inviteeName: booking.inviteeName,
    inviteeEmail: booking.inviteeEmail,
    locationKind: booking.locationKind,
    locationValue: booking.locationValue ?? "",
    hostNotes: booking.hostNotes ?? "",
  };
}

export function bookingDetailsView(
  details: Details,
  timeZone: string,
  now: Date = new Date(),
): BookingDetailsView {
  const { booking } = details;
  return {
    id: booking.id,
    title: booking.title,
    status: booking.status,
    whenLabel: formatDateLong(booking.startAt, timeZone),
    timeLabel: `${formatTimeRange(booking.startAt, booking.endAt, timeZone)} · ${timeZoneAbbreviation(timeZone, booking.startAt)}`,
    inviteeName: booking.inviteeName,
    inviteeEmail: booking.inviteeEmail,
    inviteeTimeZone: booking.inviteeTimeZone,
    locationLabel: locationLabel(booking),
    locationIcon: locationMeta[booking.locationKind].icon,
    meetUrl: booking.meetUrl,
    eventTypeName: details.eventTypeName,
    hostNotes: booking.hostNotes,
    answers: details.answers,
    cancelReason: booking.cancelReason,
    googleSync: booking.googleSyncStatus,
    createdByHost: booking.createdBy === "host",
    isPast: booking.endAt < now,
    draft: bookingDraft(details, timeZone),
  };
}

export async function eventTypeOptions(userId: string): Promise<EventTypeOption[]> {
  const items = await listEventTypes(userId, { activeOnly: false });
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    durationMinutes: item.durationMinutes,
    locationKind: item.locationKind,
    locationValue: item.locationValue,
  }));
}
