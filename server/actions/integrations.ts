"use server";

import { and, eq, gt } from "drizzle-orm";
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
} from "@/lib/result";
import { currentUserId } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { bookings, calendarConnections } from "@/server/db/schema";
import { updateCalendarSettings } from "@/server/google/calendars";
import { findGoogleConnection, revokeGoogleAccess } from "@/server/google/connection";
import { syncGoogleConnection } from "@/server/google/sync";
import { consumeRateLimit, rateLimitPolicies } from "@/server/rate-limit";

export type IntegrationState = Result<{ message: string }> | null;

const reconnectError = "Połączenie z Google wygasło. Połącz kalendarz ponownie.";

function logError(scope: string, error: unknown): void {
  console.error(`[integrations] ${scope}:`, error instanceof Error ? error.message : "unknown");
}

function revalidate(): void {
  revalidatePath("/app", "layout");
}

export async function syncNowAction(): Promise<IntegrationState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  if (!(await consumeRateLimit(`googleSync:${userId}`, rateLimitPolicies.googleSync))) {
    return fail(rateLimitedError);
  }
  try {
    const connection = await findGoogleConnection(userId);
    if (!connection || connection.status !== "connected") return fail(reconnectError);
    const result = await syncGoogleConnection(connection);
    revalidate();
    if (!result.ok) {
      return fail(
        result.reason === "auth_revoked"
          ? reconnectError
          : "Nie udało się zsynchronizować kalendarza. Spróbuj ponownie za chwilę.",
      );
    }
    return ok({ message: "Kalendarz zsynchronizowany" });
  } catch (error) {
    logError("sync", error);
    return fail(genericError);
  }
}

const calendarSettingsSchema = z.object({
  conflict: z.array(z.uuid()).max(100),
  writeTarget: z.union([z.uuid(), z.literal("")]),
});

export async function saveCalendarSettingsAction(
  _previous: IntegrationState,
  formData: FormData,
): Promise<IntegrationState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = calendarSettingsSchema.safeParse({
    conflict: formData.getAll("conflict"),
    writeTarget: formData.get("writeTarget") ?? "",
  });
  if (!parsed.success) return fail(validationError);
  try {
    const connection = await findGoogleConnection(userId);
    if (!connection) return fail(reconnectError);
    await updateCalendarSettings({
      connectionId: connection.id,
      conflictCalendarIds: parsed.data.conflict,
      writeTargetId: parsed.data.writeTarget || null,
    });
    if (connection.status === "connected") {
      after(async () => {
        await syncGoogleConnection(connection);
      });
    }
    revalidate();
    return ok({ message: "Ustawienia kalendarzy zapisane" });
  } catch (error) {
    logError("settings", error);
    return fail(genericError);
  }
}

export async function disconnectGoogleAction(): Promise<IntegrationState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  try {
    const connection = await findGoogleConnection(userId);
    if (!connection) return ok({ message: "Kalendarz odłączony" });
    await revokeGoogleAccess(connection);
    await db.transaction(async (tx) => {
      await tx
        .update(bookings)
        .set({ googleSyncStatus: "not_applicable", googleSyncError: null })
        .where(and(eq(bookings.hostId, userId), gt(bookings.endAt, new Date())));
      await tx
        .delete(calendarConnections)
        .where(
          and(eq(calendarConnections.id, connection.id), eq(calendarConnections.userId, userId)),
        );
    });
    revalidate();
    return ok({ message: "Kalendarz Google został odłączony" });
  } catch (error) {
    logError("disconnect", error);
    return fail(genericError);
  }
}
