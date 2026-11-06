"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import {
  fail,
  genericError,
  ok,
  type Failure,
  type Result,
  unauthorizedError,
  validationError,
  zodFieldErrors,
} from "@/lib/result";
import { parseJsonField } from "@/lib/validation/availability";
import { cancelReasonSchema } from "@/lib/validation/booking";
import {
  conflictCheckSchema,
  manualBookingSchema,
  type ConflictView,
} from "@/lib/validation/manual-booking";
import { currentUserId } from "@/server/auth/session";
import {
  afterBookingApproved,
  afterBookingCancelled,
  afterBookingCreated,
  afterBookingDeclined,
  afterBookingRescheduled,
} from "@/server/services/booking/effects";
import { syncBookingToGoogle } from "@/server/google/events";
import {
  approveBooking,
  cancelHostBooking,
  checkHostConflicts,
  declineBooking,
  hostForNotifications,
  saveManualBooking,
} from "@/server/services/bookings";

export type ManualBookingState =
  | { ok: true; data: { id: string; created: boolean } }
  | (Failure & { conflicts?: ConflictView[]; suggestions?: string[] })
  | null;

export type ConflictCheckResult = Result<{ conflicts: ConflictView[]; suggestions: string[] }>;

const idSchema = z.uuid();

function logError(scope: string, error: unknown): void {
  console.error(`[bookings] ${scope}:`, error instanceof Error ? error.message : "unknown");
}

function revalidate(): void {
  revalidatePath("/app", "layout");
}

export async function checkConflictsAction(input: unknown): Promise<ConflictCheckResult> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = conflictCheckSchema.safeParse(input);
  if (!parsed.success) return fail(validationError);
  try {
    return await checkHostConflicts(userId, parsed.data);
  } catch (error) {
    logError("conflicts", error);
    return fail(genericError);
  }
}

export async function saveManualBookingAction(
  _previous: ManualBookingState,
  formData: FormData,
): Promise<ManualBookingState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = manualBookingSchema.safeParse(parseJsonField(formData.get("payload")));
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));

  try {
    const result = await saveManualBooking(userId, parsed.data);
    if (!result.ok) return result;
    const { booking, tokens, timeChanged } = result.data;
    const created = !parsed.data.id;
    const host = await hostForNotifications(userId);
    if (host) {
      after(async () => {
        if (created && parsed.data.notifyInvitee) {
          await afterBookingCreated(booking.id, host, tokens);
        } else if (timeChanged && tokens && parsed.data.notifyInvitee) {
          await afterBookingRescheduled(booking.id, host, tokens, { notifyHost: false });
        } else {
          await syncBookingToGoogle(booking.id);
        }
      });
    }
    revalidate();
    return { ok: true, data: { id: booking.id, created } };
  } catch (error) {
    logError("save", error);
    return fail(genericError);
  }
}

export async function cancelHostBookingAction(input: {
  id: string;
  reason?: string;
  notify?: boolean;
}): Promise<Result> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = z
    .object({ id: idSchema, reason: cancelReasonSchema, notify: z.boolean().default(true) })
    .safeParse(input);
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));
  try {
    const result = await cancelHostBooking(userId, parsed.data.id, parsed.data.reason || null);
    if (!result.ok) return result;
    const host = await hostForNotifications(userId);
    if (host) {
      after(() =>
        afterBookingCancelled(result.data.booking.id, host, {
          notifyHost: false,
          notifyInvitee: parsed.data.notify,
        }),
      );
    }
    revalidate();
    return ok();
  } catch (error) {
    logError("cancel", error);
    return fail(genericError);
  }
}

export async function approveBookingAction(id: string): Promise<Result> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  if (!idSchema.safeParse(id).success) return fail(validationError);
  try {
    const result = await approveBooking(userId, id);
    if (!result.ok) return result;
    const host = await hostForNotifications(userId);
    const tokens = result.data.tokens;
    if (host && tokens) after(() => afterBookingApproved(result.data.booking.id, host, tokens));
    revalidate();
    return ok();
  } catch (error) {
    logError("approve", error);
    return fail(genericError);
  }
}

export async function declineBookingAction(input: {
  id: string;
  reason?: string;
}): Promise<Result> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = z.object({ id: idSchema, reason: cancelReasonSchema }).safeParse(input);
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));
  try {
    const result = await declineBooking(userId, parsed.data.id, parsed.data.reason || null);
    if (!result.ok) return result;
    const host = await hostForNotifications(userId);
    if (host) {
      after(() => afterBookingDeclined(result.data.booking.id, host, parsed.data.reason || null));
    }
    revalidate();
    return ok();
  } catch (error) {
    logError("decline", error);
    return fail(genericError);
  }
}
