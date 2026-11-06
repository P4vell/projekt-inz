import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { fail, notFoundError, type Failure } from "@/lib/result";
import { minuteMs } from "@/lib/scheduling/intervals";
import { validateAnswers } from "@/lib/validation/booking";
import { db, type Executor } from "@/server/db/client";
import { isExclusionViolation } from "@/server/db/errors";
import { bookingAnswers, bookings, eventTypes, profiles, users } from "@/server/db/schema";
import { externalBusyBlocks } from "./busy";
import { getBookingContext, getBookingContextById, type BookingContext } from "./context";
import { alternativeSlots, checkSlot, searchInterval } from "./slots";
import {
  findBookingByToken,
  issueBookingTokens,
  revokeBookingTokens,
  type BookingTokenPair,
  type TokenBooking,
} from "./tokens";

export type Booking = typeof bookings.$inferSelect;
export type NotificationHost = { name: string; email: string; timeZone: string };

export const slotTakenMessage =
  "Termin został właśnie zajęty. Wybierz jeden z proponowanych terminów.";
export const slotUnavailableMessage = "Ten termin nie jest dostępny. Wybierz inny termin.";
export const linkInvalidMessage = "Ten link wygasł lub został już wykorzystany.";

export type BookingFailure = Failure & { alternatives?: string[] };
export type BookingSuccess = {
  ok: true;
  data: { booking: Booking; tokens: BookingTokenPair; host: NotificationHost };
};

export async function lockHost(executor: Executor, hostId: string): Promise<void> {
  await executor.execute(sql`select id from ${users} where ${users.id} = ${hostId} for update`);
}

export async function notificationHost(
  hostId: string,
  executor: Executor = db,
): Promise<NotificationHost | null> {
  const [row] = await executor
    .select({ name: users.name, email: users.email, timeZone: profiles.timeZone })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(users.id, hostId))
    .limit(1);
  if (!row) return null;
  return {
    name: row.name ?? row.email,
    email: row.email,
    timeZone: row.timeZone ?? "Europe/Warsaw",
  };
}

export async function findManageableBooking(
  token: string,
  purpose?: "reschedule" | "cancel",
  now: Date = new Date(),
): Promise<TokenBooking | null> {
  const found = await findBookingByToken(token);
  if (!found || (purpose && found.purpose !== purpose)) return null;
  if (!["confirmed", "pending"].includes(found.booking.status)) return null;
  return found.booking.startAt > now ? found : null;
}

export type BookingSummary = {
  purpose: "reschedule" | "cancel";
  booking: Booking;
  host: { name: string; slug: string | null; avatarUrl: string | null };
  eventSlug: string | null;
  manageable: boolean;
};

export async function getBookingSummary(
  token: string,
  now: Date = new Date(),
): Promise<BookingSummary | null> {
  const found = await findBookingByToken(token);
  if (!found) return null;
  const [row] = await db
    .select({
      name: users.name,
      email: users.email,
      image: users.image,
      slug: profiles.slug,
      avatarUpdatedAt: profiles.avatarUpdatedAt,
      eventSlug: eventTypes.slug,
    })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .leftJoin(
      eventTypes,
      and(eq(eventTypes.userId, users.id), sql`${eventTypes.id} = ${found.booking.eventTypeId}`),
    )
    .where(eq(users.id, found.booking.hostId))
    .limit(1);
  if (!row) return null;
  return {
    purpose: found.purpose,
    booking: found.booking,
    host: {
      name: row.name ?? row.email,
      slug: row.slug,
      avatarUrl: row.avatarUpdatedAt
        ? `/api/avatar/${found.booking.hostId}?v=${row.avatarUpdatedAt.getTime()}`
        : row.image,
    },
    eventSlug: row.eventSlug,
    manageable:
      ["confirmed", "pending"].includes(found.booking.status) && found.booking.startAt > now,
  };
}

async function takenFailure(
  context: BookingContext,
  start: Date,
  now: Date,
  kind: "taken" | "unavailable",
  excludeBookingId?: string,
): Promise<BookingFailure> {
  const alternatives = await alternativeSlots(context, start, { now, excludeBookingId });
  return {
    ...fail(kind === "taken" ? slotTakenMessage : slotUnavailableMessage),
    alternatives: alternatives.map((slot) => slot.start.toISOString()),
  };
}

export async function createPublicBooking(
  input: {
    profileSlug: string;
    eventSlug: string;
    start: Date;
    invitee: { name: string; email: string; timeZone: string };
    answers: Record<string, unknown>;
    notes?: string;
  },
  now: Date = new Date(),
): Promise<BookingSuccess | BookingFailure> {
  const context = await getBookingContext(input.profileSlug, input.eventSlug);
  if (!context) return fail(notFoundError);
  const answers = validateAnswers(context.eventType.questions, input.answers);
  if (!answers.ok) return fail("Uzupełnij wymagane odpowiedzi.", answers.errors);

  const start = input.start;
  const end = new Date(start.getTime() + context.eventType.durationMinutes * minuteMs);
  const externalBusy = await externalBusyBlocks(
    context.host.id,
    searchInterval({ from: start, to: end }),
  );

  let outcome:
    | { kind: "created"; booking: Booking; tokens: BookingTokenPair }
    | { kind: "taken" | "unavailable" };
  try {
    outcome = await db.transaction(async (tx) => {
      await lockHost(tx, context.host.id);
      const check = await checkSlot(context, start, { now, executor: tx, externalBusy });
      if (check !== "available") return { kind: check };
      const [booking] = await tx
        .insert(bookings)
        .values({
          hostId: context.host.id,
          eventTypeId: context.eventType.id,
          title: context.eventType.name,
          startAt: start,
          endAt: end,
          status: context.eventType.requiresConfirmation ? "pending" : "confirmed",
          inviteeName: input.invitee.name,
          inviteeEmail: input.invitee.email,
          inviteeTimeZone: input.invitee.timeZone,
          locationKind: context.eventType.locationKind,
          locationValue: context.eventType.locationValue,
          bufferBeforeMinutes: context.eventType.bufferBeforeMinutes,
          bufferAfterMinutes: context.eventType.bufferAfterMinutes,
          createdBy: "invitee",
        })
        .returning();
      if (!booking) throw new Error("Booking insert returned no row");
      const answerRows = [
        ...answers.answers.map(({ question, answer }, position) => ({
          bookingId: booking.id,
          questionId: question.id,
          label: question.label,
          answer,
          position,
        })),
        ...(input.notes
          ? [
              {
                bookingId: booking.id,
                questionId: null,
                label: "Dodatkowe uwagi",
                answer: input.notes,
                position: answers.answers.length,
              },
            ]
          : []),
      ];
      if (answerRows.length > 0) await tx.insert(bookingAnswers).values(answerRows);
      const tokens = await issueBookingTokens(tx, booking.id, end);
      return { kind: "created", booking, tokens };
    });
  } catch (error) {
    if (isExclusionViolation(error)) return takenFailure(context, start, now, "taken");
    throw error;
  }

  if (outcome.kind !== "created") return takenFailure(context, start, now, outcome.kind);
  return {
    ok: true,
    data: {
      booking: outcome.booking,
      tokens: outcome.tokens,
      host: { name: context.host.name, email: context.host.email, timeZone: context.host.timeZone },
    },
  };
}

export async function rescheduleByToken(
  input: { token: string; start: Date; timeZone?: string; reason?: string },
  now: Date = new Date(),
): Promise<BookingSuccess | BookingFailure> {
  const found = await findBookingByToken(input.token);
  if (!found || found.purpose !== "reschedule") return fail(linkInvalidMessage);
  const current = found.booking;
  if (!current.eventTypeId) {
    return fail("Ten typ spotkania nie jest już dostępny. Anuluj spotkanie i umów nowe.");
  }
  const context = await getBookingContextById(current.hostId, current.eventTypeId);
  if (!context) return fail(notFoundError);
  const start = input.start;
  const end = new Date(start.getTime() + context.eventType.durationMinutes * minuteMs);
  const externalBusy = await externalBusyBlocks(
    context.host.id,
    searchInterval({ from: start, to: end }),
    { excludeBookingId: current.id },
  );

  let outcome:
    | { kind: "updated"; booking: Booking; tokens: BookingTokenPair }
    | { kind: "taken" | "unavailable" }
    | { kind: "invalid" };
  try {
    outcome = await db.transaction(async (tx) => {
      await lockHost(tx, context.host.id);
      const locked = await findBookingByToken(input.token, tx, { forUpdate: true });
      if (
        !locked ||
        locked.purpose !== "reschedule" ||
        !["confirmed", "pending"].includes(locked.booking.status) ||
        locked.booking.startAt <= now
      ) {
        return { kind: "invalid" };
      }
      const check = await checkSlot(context, start, {
        now,
        executor: tx,
        externalBusy,
        excludeBookingId: locked.booking.id,
      });
      if (check !== "available") return { kind: check };
      const [booking] = await tx
        .update(bookings)
        .set({
          startAt: start,
          endAt: end,
          status: context.eventType.requiresConfirmation ? "pending" : locked.booking.status,
          inviteeTimeZone: input.timeZone ?? locked.booking.inviteeTimeZone,
          bufferBeforeMinutes: context.eventType.bufferBeforeMinutes,
          bufferAfterMinutes: context.eventType.bufferAfterMinutes,
          updatedAt: new Date(),
        })
        .where(eq(bookings.id, locked.booking.id))
        .returning();
      if (!booking) throw new Error("Booking update returned no row");
      await revokeBookingTokens(tx, booking.id);
      const tokens = await issueBookingTokens(tx, booking.id, end);
      return { kind: "updated", booking, tokens };
    });
  } catch (error) {
    if (isExclusionViolation(error)) return takenFailure(context, start, now, "taken", current.id);
    throw error;
  }

  if (outcome.kind === "invalid") return fail(linkInvalidMessage);
  if (outcome.kind !== "updated")
    return takenFailure(context, start, now, outcome.kind, current.id);
  return {
    ok: true,
    data: {
      booking: outcome.booking,
      tokens: outcome.tokens,
      host: { name: context.host.name, email: context.host.email, timeZone: context.host.timeZone },
    },
  };
}

export async function cancelByToken(
  input: { token: string; reason?: string },
  now: Date = new Date(),
): Promise<{ ok: true; data: { booking: Booking; host: NotificationHost } } | Failure> {
  const result = await db.transaction(async (tx) => {
    const found = await findBookingByToken(input.token, tx, { forUpdate: true });
    if (
      !found ||
      !["confirmed", "pending"].includes(found.booking.status) ||
      found.booking.startAt <= now
    ) {
      return null;
    }
    const [booking] = await tx
      .update(bookings)
      .set({
        status: "cancelled",
        cancelledAt: now,
        cancelledBy: "invitee",
        cancelReason: input.reason || null,
        updatedAt: now,
      })
      .where(eq(bookings.id, found.booking.id))
      .returning();
    if (!booking) return null;
    await revokeBookingTokens(tx, booking.id);
    return booking;
  });
  if (!result) return fail(linkInvalidMessage);
  const host = await notificationHost(result.hostId);
  if (!host) return fail(notFoundError);
  return { ok: true, data: { booking: result, host } };
}
