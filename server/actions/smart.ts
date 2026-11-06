"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import {
  fail,
  genericError,
  ok,
  rateLimitedError,
  type Result,
  unauthorizedError,
  validationError,
  zodFieldErrors,
} from "@/lib/result";
import { parseJsonField } from "@/lib/validation/availability";
import { smartPreferencesSchema } from "@/lib/validation/smart";
import { currentUserId } from "@/server/auth/session";
import { consumeRateLimit, rateLimitPolicies } from "@/server/rate-limit";
import { afterBookingRescheduled } from "@/server/services/booking/effects";
import { hostForNotifications } from "@/server/services/bookings";
import { savePreferences } from "@/server/services/preferences";
import { applyRecommendation, dismissRecommendation } from "@/server/services/smart";

export type ApplyRecommendationResult = Result<{ message: string; link?: string }>;
export type SmartPreferencesState = Result<null> | null;

const idSchema = z.uuid();

function logError(scope: string, error: unknown): void {
  console.error(`[smart] ${scope}:`, error instanceof Error ? error.message : "unknown");
}

export async function applyRecommendationAction(id: unknown): Promise<ApplyRecommendationResult> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return fail(validationError);
  if (!(await consumeRateLimit(`smartApply:${userId}`, rateLimitPolicies.smartApply))) {
    return fail(rateLimitedError);
  }
  try {
    const result = await applyRecommendation(userId, parsed.data);
    if (!result.ok) return result;
    const { rescheduled, message, link } = result.data;
    if (rescheduled) {
      const host = await hostForNotifications(userId);
      if (host) {
        after(() =>
          afterBookingRescheduled(rescheduled.bookingId, host, rescheduled.tokens, {
            notifyHost: false,
          }),
        );
      }
    }
    revalidatePath("/app", "layout");
    return ok(link ? { message, link } : { message });
  } catch (error) {
    logError("apply", error);
    return fail(genericError);
  }
}

export async function dismissRecommendationAction(id: unknown): Promise<Result<null>> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return fail(validationError);
  try {
    const result = await dismissRecommendation(userId, parsed.data);
    if (result.ok) revalidatePath("/app", "layout");
    return result;
  } catch (error) {
    logError("dismiss", error);
    return fail(genericError);
  }
}

export async function saveSmartPreferencesAction(
  _previous: SmartPreferencesState,
  formData: FormData,
): Promise<SmartPreferencesState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = smartPreferencesSchema.safeParse(parseJsonField(formData.get("payload")));
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));
  try {
    await savePreferences(userId, parsed.data);
    revalidatePath("/app", "layout");
    return ok(null);
  } catch (error) {
    logError("preferences", error);
    return fail(genericError);
  }
}
