"use server";

import { redirect, unstable_rethrow } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import {
  fail,
  genericError,
  rateLimitedError,
  validationError,
  withValues,
  zodFieldErrors,
  type Failure,
} from "@/lib/result";
import { bookingStartSchema, cancelReasonSchema, inviteeSchema } from "@/lib/validation/booking";
import { timeZoneSchema } from "@/lib/validation/availability";
import { rateLimitByClient } from "@/server/rate-limit";
import {
  afterBookingCancelled,
  afterBookingCreated,
  afterBookingRescheduled,
} from "@/server/services/booking/effects";
import {
  cancelByToken,
  createPublicBooking,
  rescheduleByToken,
} from "@/server/services/booking/public";

export type BookingFormState = (Failure & { alternatives?: string[] }) | null;

const routeSchema = z.object({
  profileSlug: z.string().trim().min(1).max(64),
  eventSlug: z.string().trim().min(1).max(64),
});

const tokenSchema = z.string().trim().min(20).max(200);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "unknown";
}

function answersFrom(formData: FormData): Record<string, string> {
  const answers: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("answer.") && typeof value === "string") answers[key.slice(7)] = value;
  }
  return answers;
}

function echoValues(formData: FormData): Record<string, unknown> {
  return Object.fromEntries(
    [...formData.entries()].filter(([key]) => !key.startsWith("$") && key !== "start"),
  );
}

export async function createBookingAction(
  _previous: BookingFormState,
  formData: FormData,
): Promise<BookingFormState> {
  const values = echoValues(formData);
  const route = routeSchema.safeParse({
    profileSlug: formData.get("profileSlug"),
    eventSlug: formData.get("eventSlug"),
  });
  const parsed = inviteeSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    timeZone: formData.get("timeZone"),
    start: formData.get("start"),
    notes: formData.get("notes") ?? undefined,
  });
  if (!route.success) return fail(genericError);
  if (!parsed.success) {
    return withValues(fail(validationError, zodFieldErrors(parsed.error.issues)), values);
  }
  if (!(await rateLimitByClient("publicBooking")))
    return withValues(fail(rateLimitedError), values);

  let token: string;
  try {
    const result = await createPublicBooking({
      ...route.data,
      start: parsed.data.start,
      invitee: { name: parsed.data.name, email: parsed.data.email, timeZone: parsed.data.timeZone },
      answers: answersFrom(formData),
      notes: parsed.data.notes,
    });
    if (!result.ok) return { ...withValues(result, values), alternatives: result.alternatives };
    const { booking, host, tokens } = result.data;
    after(() => afterBookingCreated(booking.id, host, tokens));
    token = tokens.reschedule;
  } catch (error) {
    unstable_rethrow(error);
    console.error("[booking] create failed:", errorMessage(error));
    return withValues(fail(genericError), values);
  }
  redirect(`/booking/${token}?created=1`);
}

export async function rescheduleBookingAction(
  _previous: BookingFormState,
  formData: FormData,
): Promise<BookingFormState> {
  const parsed = z
    .object({ token: tokenSchema, start: bookingStartSchema, timeZone: timeZoneSchema })
    .safeParse({
      token: formData.get("token"),
      start: formData.get("start"),
      timeZone: formData.get("timeZone"),
    });
  if (!parsed.success) return fail("Wybierz nowy termin.");
  if (!(await rateLimitByClient("publicBooking"))) return fail(rateLimitedError);

  let token: string;
  try {
    const result = await rescheduleByToken(parsed.data);
    if (!result.ok) return { ...result, alternatives: result.alternatives };
    const { booking, host, tokens } = result.data;
    after(() => afterBookingRescheduled(booking.id, host, tokens, { notifyHost: true }));
    token = tokens.reschedule;
  } catch (error) {
    unstable_rethrow(error);
    console.error("[booking] reschedule failed:", errorMessage(error));
    return fail(genericError);
  }
  redirect(`/booking/${token}?rescheduled=1`);
}

export async function cancelBookingAction(
  _previous: BookingFormState,
  formData: FormData,
): Promise<BookingFormState> {
  const parsed = z
    .object({ token: tokenSchema, reason: cancelReasonSchema })
    .safeParse({ token: formData.get("token"), reason: formData.get("reason") ?? undefined });
  if (!parsed.success) {
    return withValues(fail(validationError, zodFieldErrors(parsed.error.issues)), {
      reason: formData.get("reason"),
    });
  }
  if (!(await rateLimitByClient("publicBooking"))) return fail(rateLimitedError);

  try {
    const result = await cancelByToken(parsed.data);
    if (!result.ok) return result;
    const { booking, host } = result.data;
    after(() => afterBookingCancelled(booking.id, host, { notifyHost: true, notifyInvitee: true }));
  } catch (error) {
    unstable_rethrow(error);
    console.error("[booking] cancel failed:", errorMessage(error));
    return fail(genericError);
  }
  redirect(`/booking/cancelled`);
}
