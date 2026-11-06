"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  fail,
  genericError,
  ok,
  type Result,
  unauthorizedError,
  validationError,
  zodFieldErrors,
} from "@/lib/result";
import { parseJsonField } from "@/lib/validation/availability";
import { eventTypeSchema } from "@/lib/validation/event-type";
import { currentUserId } from "@/server/auth/session";
import {
  createEventType,
  deleteEventType,
  duplicateEventType,
  setEventTypeActive,
  updateEventType,
} from "@/server/services/event-types";

export type EventTypeFormState = Result | null;

const idSchema = z.uuid();

function logError(scope: string, error: unknown): void {
  console.error(`[event-types] ${scope}:`, error instanceof Error ? error.message : "unknown");
}

export async function saveEventTypeAction(
  _previous: EventTypeFormState,
  formData: FormData,
): Promise<EventTypeFormState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const rawId = formData.get("id");
  const id = typeof rawId === "string" && rawId ? idSchema.safeParse(rawId) : null;
  if (id && !id.success) return fail(validationError);
  const parsed = eventTypeSchema.safeParse(parseJsonField(formData.get("payload")));
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));

  try {
    const result = id
      ? await updateEventType(userId, id.data, parsed.data)
      : await createEventType(userId, parsed.data);
    if (!result.ok) return result;
  } catch (error) {
    logError("save", error);
    return fail(genericError);
  }
  revalidatePath("/app/event-types");
  redirect(id ? "/app/event-types?saved=updated" : "/app/event-types?saved=created");
}

async function withOwnedId<T>(
  rawId: string,
  operation: (userId: string, id: string) => Promise<Result<T>>,
): Promise<Result<T>> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const id = idSchema.safeParse(rawId);
  if (!id.success) return fail(validationError);
  try {
    const result = await operation(userId, id.data);
    if (result.ok) revalidatePath("/app/event-types");
    return result;
  } catch (error) {
    logError("mutation", error);
    return fail(genericError);
  }
}

export async function duplicateEventTypeAction(id: string): Promise<Result> {
  const result = await withOwnedId(id, duplicateEventType);
  return result.ok ? ok() : result;
}

export async function toggleEventTypeAction(id: string, isActive: boolean): Promise<Result> {
  if (typeof isActive !== "boolean") return fail(validationError);
  return withOwnedId(id, (userId, eventTypeId) =>
    setEventTypeActive(userId, eventTypeId, isActive),
  );
}

export async function deleteEventTypeAction(id: string): Promise<Result> {
  return withOwnedId(id, deleteEventType);
}
