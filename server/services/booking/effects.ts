import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/server/db/client";
import { bookings } from "@/server/db/schema";
import { syncBookingToGoogle } from "@/server/google/events";
import {
  notifyBookingApproved,
  notifyBookingCancelled,
  notifyBookingCreated,
  notifyBookingDeclined,
  notifyBookingRescheduled,
} from "./notify";
import { type NotificationHost } from "./public";
import { type BookingTokenPair } from "./tokens";

async function syncAndReload(bookingId: string) {
  try {
    await syncBookingToGoogle(bookingId);
  } catch (error) {
    console.warn("[booking] google sync crashed:", error instanceof Error ? error.name : "unknown");
  }
  const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  return booking ?? null;
}

export async function afterBookingCreated(
  bookingId: string,
  host: NotificationHost,
  tokens: BookingTokenPair | null,
): Promise<void> {
  const booking = await syncAndReload(bookingId);
  if (booking && tokens) await notifyBookingCreated(booking, host, tokens);
}

export async function afterBookingRescheduled(
  bookingId: string,
  host: NotificationHost,
  tokens: BookingTokenPair,
  options: { notifyHost: boolean; reason?: string | null },
): Promise<void> {
  const booking = await syncAndReload(bookingId);
  if (booking) await notifyBookingRescheduled(booking, host, tokens, options);
}

export async function afterBookingCancelled(
  bookingId: string,
  host: NotificationHost,
  options: { notifyHost: boolean; notifyInvitee: boolean },
): Promise<void> {
  const booking = await syncAndReload(bookingId);
  if (booking) await notifyBookingCancelled(booking, host, options);
}

export async function afterBookingApproved(
  bookingId: string,
  host: NotificationHost,
  tokens: BookingTokenPair,
): Promise<void> {
  const booking = await syncAndReload(bookingId);
  if (booking) await notifyBookingApproved(booking, host, tokens);
}

export async function afterBookingDeclined(
  bookingId: string,
  host: NotificationHost,
  reason?: string | null,
): Promise<void> {
  const booking = await syncAndReload(bookingId);
  if (booking) await notifyBookingDeclined(booking, host, reason);
}
