import "server-only";
import { env } from "@/lib/env";
import { locationMeta, type LocationKind } from "@/lib/event-types";
import { formatDateLong, formatTimeRange } from "@/lib/format";
import { buildIcs } from "@/lib/ics";
import { timeZoneAbbreviation } from "@/lib/time-zones";
import { type bookings } from "@/server/db/schema";
import { sendEmailSafely } from "@/server/email/sender";
import {
  bookingApprovedEmail,
  bookingCancelledEmail,
  bookingConfirmedEmail,
  bookingDeclinedEmail,
  bookingRescheduledEmail,
  hostBookingNotificationEmail,
  type BookingEmailDetails,
  type HostNotificationKind,
} from "@/server/email/templates";
import { type BookingTokenPair } from "./tokens";

type Booking = typeof bookings.$inferSelect;
type Host = { name: string; email: string; timeZone: string };

export function whenLabel(booking: Pick<Booking, "startAt" | "endAt">, timeZone: string): string {
  return `${formatDateLong(booking.startAt, timeZone)}, ${formatTimeRange(booking.startAt, booking.endAt, timeZone)} (${timeZoneAbbreviation(timeZone, booking.startAt)})`;
}

export function locationLabel(
  booking: Pick<Booking, "locationKind" | "locationValue" | "meetUrl">,
): string {
  const kind = booking.locationKind as LocationKind;
  if (kind === "google_meet")
    return booking.meetUrl ? `Google Meet: ${booking.meetUrl}` : "Google Meet (link w zaproszeniu)";
  const label = locationMeta[kind].label;
  return booking.locationValue ? `${label}: ${booking.locationValue}` : label;
}

export function manageUrls(tokens: BookingTokenPair): { manageUrl: string; cancelUrl: string } {
  const appUrl = env().APP_URL;
  return {
    manageUrl: `${appUrl}/booking/${tokens.reschedule}`,
    cancelUrl: `${appUrl}/booking/${tokens.cancel}?action=cancel`,
  };
}

export function bookingIcs(
  booking: Booking,
  host: Host,
  options: { method?: "PUBLISH" | "REQUEST" | "CANCEL"; sequence?: number } = {},
): string {
  return buildIcs({
    uid: `${booking.id}@slotly`,
    start: booking.startAt,
    end: booking.endAt,
    summary: `${booking.title} — ${host.name}`,
    description: `Spotkanie zarezerwowane przez Slotly.\n${locationLabel(booking)}`,
    location: booking.meetUrl ?? booking.locationValue ?? undefined,
    organizer: { name: host.name, email: host.email },
    attendee: { name: booking.inviteeName, email: booking.inviteeEmail },
    method: options.method ?? "REQUEST",
    sequence: options.sequence ?? Math.floor(booking.updatedAt.getTime() / 1000),
  });
}

function inviteeDetails(
  booking: Booking,
  host: Host,
  extra: Partial<BookingEmailDetails> = {},
): BookingEmailDetails {
  return {
    to: booking.inviteeEmail,
    inviteeName: booking.inviteeName,
    hostName: host.name,
    title: booking.title,
    whenLabel: whenLabel(booking, booking.inviteeTimeZone),
    locationLabel: locationLabel(booking),
    ...extra,
  };
}

async function notifyHost(
  kind: HostNotificationKind,
  booking: Booking,
  host: Host,
  reason?: string | null,
) {
  await sendEmailSafely(
    hostBookingNotificationEmail(kind, {
      to: host.email,
      inviteeName: booking.inviteeName,
      hostName: host.name,
      title: booking.title,
      whenLabel: whenLabel(booking, host.timeZone),
      locationLabel: locationLabel(booking),
      dashboardUrl: `${env().APP_URL}/app/bookings?booking=${booking.id}`,
      reason,
    }),
  );
}

export async function notifyBookingCreated(booking: Booking, host: Host, tokens: BookingTokenPair) {
  const pending = booking.status === "pending";
  await Promise.all([
    sendEmailSafely(
      bookingConfirmedEmail(
        inviteeDetails(booking, host, { ...manageUrls(tokens), ics: bookingIcs(booking, host) }),
        pending,
      ),
    ),
    notifyHost(pending ? "pending" : "created", booking, host),
  ]);
}

export async function notifyBookingRescheduled(
  booking: Booking,
  host: Host,
  tokens: BookingTokenPair,
  options: { notifyHost: boolean; reason?: string | null },
) {
  await Promise.all([
    sendEmailSafely(
      bookingRescheduledEmail(
        inviteeDetails(booking, host, {
          ...manageUrls(tokens),
          ics: bookingIcs(booking, host),
          reason: options.reason,
        }),
      ),
    ),
    options.notifyHost
      ? notifyHost("rescheduled", booking, host, options.reason)
      : Promise.resolve(),
  ]);
}

export async function notifyBookingCancelled(
  booking: Booking,
  host: Host,
  options: { notifyHost: boolean; notifyInvitee: boolean },
) {
  await Promise.all([
    options.notifyInvitee
      ? sendEmailSafely(
          bookingCancelledEmail(
            inviteeDetails(booking, host, {
              reason: booking.cancelReason,
              ics: bookingIcs(booking, host, { method: "CANCEL" }),
            }),
          ),
        )
      : Promise.resolve(),
    options.notifyHost
      ? notifyHost("cancelled", booking, host, booking.cancelReason)
      : Promise.resolve(),
  ]);
}

export async function notifyBookingApproved(
  booking: Booking,
  host: Host,
  tokens: BookingTokenPair,
) {
  await sendEmailSafely(
    bookingApprovedEmail(
      inviteeDetails(booking, host, { ...manageUrls(tokens), ics: bookingIcs(booking, host) }),
    ),
  );
}

export async function notifyBookingDeclined(booking: Booking, host: Host, reason?: string | null) {
  await sendEmailSafely(bookingDeclinedEmail(inviteeDetails(booking, host, { reason })));
}
