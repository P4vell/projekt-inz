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
  withValues,
  zodFieldErrors,
} from "@/lib/result";
import {
  overrideSchema,
  parseJsonField,
  scheduleNameSchema,
  timeZoneSchema,
  weeklyRulesSchema,
} from "@/lib/validation/availability";
import { currentUserId } from "@/server/auth/session";
import {
  addOverride,
  createSchedule,
  deleteOverride,
  deleteSchedule,
  setDefaultSchedule,
  updateSchedule,
} from "@/server/services/availability";

export type AvailabilityFormState = Result | null;

const idSchema = z.uuid();

const scheduleUpdateSchema = z.object({
  id: idSchema,
  name: scheduleNameSchema,
  timeZone: timeZoneSchema,
  rules: weeklyRulesSchema,
});

const overrideInputSchema = z.object({ scheduleId: idSchema }).and(overrideSchema);

function logError(scope: string, error: unknown): void {
  console.error(`[availability] ${scope}:`, error instanceof Error ? error.message : "unknown");
}

function revalidate(): void {
  revalidatePath("/app/availability");
  revalidatePath("/app/event-types");
}

export async function createScheduleAction(
  _previous: AvailabilityFormState,
  formData: FormData,
): Promise<AvailabilityFormState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const values = { name: formData.get("name"), timeZone: formData.get("timeZone") };
  const parsed = z.object({ name: scheduleNameSchema, timeZone: timeZoneSchema }).safeParse(values);
  if (!parsed.success) {
    return withValues(fail(validationError, zodFieldErrors(parsed.error.issues)), values);
  }
  let scheduleId: string;
  try {
    const created = await createSchedule(userId, parsed.data);
    if (!created.ok) return withValues(created, values);
    scheduleId = created.data.id;
  } catch (error) {
    logError("create", error);
    return withValues(fail(genericError), values);
  }
  revalidate();
  redirect(`/app/availability?schedule=${scheduleId}&saved=created`);
}

export async function saveScheduleAction(
  _previous: AvailabilityFormState,
  formData: FormData,
): Promise<AvailabilityFormState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = scheduleUpdateSchema.safeParse(parseJsonField(formData.get("payload")));
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));
  try {
    const { id, ...input } = parsed.data;
    const result = await updateSchedule(userId, id, input);
    if (!result.ok) return result;
  } catch (error) {
    logError("save", error);
    return fail(genericError);
  }
  revalidate();
  return ok();
}

async function mutateById(
  rawId: string,
  operation: (userId: string, id: string) => Promise<Result>,
): Promise<Result> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const id = idSchema.safeParse(rawId);
  if (!id.success) return fail(validationError);
  try {
    const result = await operation(userId, id.data);
    if (result.ok) revalidate();
    return result;
  } catch (error) {
    logError("mutation", error);
    return fail(genericError);
  }
}

export async function setDefaultScheduleAction(id: string): Promise<Result> {
  return mutateById(id, setDefaultSchedule);
}

export async function deleteScheduleAction(id: string): Promise<Result> {
  return mutateById(id, deleteSchedule);
}

export async function deleteOverrideAction(id: string): Promise<Result> {
  return mutateById(id, deleteOverride);
}

export async function addOverrideAction(
  _previous: AvailabilityFormState,
  formData: FormData,
): Promise<AvailabilityFormState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = overrideInputSchema.safeParse(parseJsonField(formData.get("payload")));
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));
  try {
    const { scheduleId, ...input } = parsed.data;
    const result = await addOverride(userId, scheduleId, input);
    if (!result.ok) return result;
  } catch (error) {
    logError("override", error);
    return fail(genericError);
  }
  revalidate();
  return ok();
}
