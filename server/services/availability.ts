import "server-only";
import { and, asc, count, eq, inArray } from "drizzle-orm";
import { fail, notFoundError, ok, type Result } from "@/lib/result";
import { db, type Executor } from "@/server/db/client";
import {
  availabilityOverrides,
  availabilityRules,
  availabilitySchedules,
  eventTypes,
  type MinuteRange,
} from "@/server/db/schema";

export type Schedule = typeof availabilitySchedules.$inferSelect;
export type Rule = typeof availabilityRules.$inferSelect;
export type Override = typeof availabilityOverrides.$inferSelect;
export type WeeklyRuleInput = { weekday: number; start: number; end: number };
export type ScheduleWithDetails = Schedule & { rules: Rule[]; overrides: Override[] };

export const defaultWorkingHours: WeeklyRuleInput[] = [1, 2, 3, 4, 5].map((weekday) => ({
  weekday,
  start: 9 * 60,
  end: 17 * 60,
}));

export async function listSchedules(
  userId: string,
): Promise<Array<Schedule & { eventTypeCount: number }>> {
  const schedules = await db
    .select()
    .from(availabilitySchedules)
    .where(eq(availabilitySchedules.userId, userId))
    .orderBy(asc(availabilitySchedules.createdAt));
  if (schedules.length === 0) return [];
  const counts = await db
    .select({ scheduleId: eventTypes.scheduleId, total: count() })
    .from(eventTypes)
    .where(eq(eventTypes.userId, userId))
    .groupBy(eventTypes.scheduleId);
  const defaultId = schedules.find((schedule) => schedule.isDefault)?.id;
  const countFor = (scheduleId: string | null) =>
    counts.find((row) => row.scheduleId === scheduleId)?.total ?? 0;
  return schedules
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
    .map((schedule) => ({
      ...schedule,
      eventTypeCount: countFor(schedule.id) + (schedule.id === defaultId ? countFor(null) : 0),
    }));
}

async function loadDetails(executor: Executor, schedule: Schedule): Promise<ScheduleWithDetails> {
  const [rules, overrides] = await Promise.all([
    executor
      .select()
      .from(availabilityRules)
      .where(eq(availabilityRules.scheduleId, schedule.id))
      .orderBy(asc(availabilityRules.weekday), asc(availabilityRules.startMinute)),
    executor
      .select()
      .from(availabilityOverrides)
      .where(eq(availabilityOverrides.scheduleId, schedule.id))
      .orderBy(asc(availabilityOverrides.startDate)),
  ]);
  return { ...schedule, rules, overrides };
}

export async function getOwnedSchedule(
  userId: string,
  scheduleId: string,
  executor: Executor = db,
): Promise<ScheduleWithDetails | null> {
  const [schedule] = await executor
    .select()
    .from(availabilitySchedules)
    .where(and(eq(availabilitySchedules.id, scheduleId), eq(availabilitySchedules.userId, userId)))
    .limit(1);
  return schedule ? loadDetails(executor, schedule) : null;
}

export async function getDefaultSchedule(
  userId: string,
  executor: Executor = db,
): Promise<ScheduleWithDetails | null> {
  const [schedule] = await executor
    .select()
    .from(availabilitySchedules)
    .where(and(eq(availabilitySchedules.userId, userId), eq(availabilitySchedules.isDefault, true)))
    .limit(1);
  return schedule ? loadDetails(executor, schedule) : null;
}

export async function scheduleForEventType(
  userId: string,
  scheduleId: string | null,
  executor: Executor = db,
): Promise<ScheduleWithDetails | null> {
  if (scheduleId) {
    const owned = await getOwnedSchedule(userId, scheduleId, executor);
    if (owned) return owned;
  }
  return getDefaultSchedule(userId, executor);
}

async function replaceRules(
  executor: Executor,
  scheduleId: string,
  rules: WeeklyRuleInput[],
): Promise<void> {
  await executor.delete(availabilityRules).where(eq(availabilityRules.scheduleId, scheduleId));
  if (rules.length === 0) return;
  await executor.insert(availabilityRules).values(
    rules.map((rule) => ({
      scheduleId,
      weekday: rule.weekday,
      startMinute: rule.start,
      endMinute: rule.end,
    })),
  );
}

export async function createSchedule(
  userId: string,
  input: { name: string; timeZone: string; rules?: WeeklyRuleInput[] },
): Promise<Result<{ id: string }>> {
  return db.transaction(async (tx) => {
    const [existingDefault] = await tx
      .select({ id: availabilitySchedules.id })
      .from(availabilitySchedules)
      .where(
        and(eq(availabilitySchedules.userId, userId), eq(availabilitySchedules.isDefault, true)),
      )
      .limit(1);
    const [schedule] = await tx
      .insert(availabilitySchedules)
      .values({ userId, name: input.name, timeZone: input.timeZone, isDefault: !existingDefault })
      .returning({ id: availabilitySchedules.id });
    if (!schedule) throw new Error("Schedule insert returned no row");
    await replaceRules(tx, schedule.id, input.rules ?? defaultWorkingHours);
    return ok({ id: schedule.id });
  });
}

export async function updateSchedule(
  userId: string,
  scheduleId: string,
  input: { name: string; timeZone: string; rules: WeeklyRuleInput[] },
): Promise<Result> {
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(availabilitySchedules)
      .set({ name: input.name, timeZone: input.timeZone })
      .where(
        and(eq(availabilitySchedules.id, scheduleId), eq(availabilitySchedules.userId, userId)),
      )
      .returning({ id: availabilitySchedules.id });
    if (!updated) return fail(notFoundError);
    await replaceRules(tx, scheduleId, input.rules);
    return ok();
  });
}

export async function setDefaultSchedule(userId: string, scheduleId: string): Promise<Result> {
  return db.transaction(async (tx) => {
    const owned = await getOwnedSchedule(userId, scheduleId, tx);
    if (!owned) return fail(notFoundError);
    await tx
      .update(availabilitySchedules)
      .set({ isDefault: false })
      .where(eq(availabilitySchedules.userId, userId));
    await tx
      .update(availabilitySchedules)
      .set({ isDefault: true })
      .where(eq(availabilitySchedules.id, scheduleId));
    return ok();
  });
}

export async function deleteSchedule(userId: string, scheduleId: string): Promise<Result> {
  const owned = await getOwnedSchedule(userId, scheduleId);
  if (!owned) return fail(notFoundError);
  if (owned.isDefault) {
    return fail("Nie możesz usunąć domyślnego harmonogramu. Najpierw ustaw inny jako domyślny.");
  }
  await db.delete(availabilitySchedules).where(eq(availabilitySchedules.id, scheduleId));
  return ok();
}

export async function addOverride(
  userId: string,
  scheduleId: string,
  input: {
    startDate: string;
    endDate: string;
    isUnavailable: boolean;
    ranges: MinuteRange[];
    label?: string;
  },
): Promise<Result> {
  const owned = await getOwnedSchedule(userId, scheduleId);
  if (!owned) return fail(notFoundError);
  await db.insert(availabilityOverrides).values({
    scheduleId,
    startDate: input.startDate,
    endDate: input.endDate,
    isUnavailable: input.isUnavailable,
    ranges: input.isUnavailable ? [] : input.ranges,
    label: input.label || null,
  });
  return ok();
}

export async function deleteOverride(userId: string, overrideId: string): Promise<Result> {
  const owned = await db
    .select({ id: availabilitySchedules.id })
    .from(availabilitySchedules)
    .where(eq(availabilitySchedules.userId, userId));
  if (owned.length === 0) return fail(notFoundError);
  const [deleted] = await db
    .delete(availabilityOverrides)
    .where(
      and(
        eq(availabilityOverrides.id, overrideId),
        inArray(
          availabilityOverrides.scheduleId,
          owned.map((schedule) => schedule.id),
        ),
      ),
    )
    .returning({ id: availabilityOverrides.id });
  return deleted ? ok() : fail(notFoundError);
}

export async function upsertDefaultWorkingHours(
  userId: string,
  timeZone: string,
  rules: WeeklyRuleInput[],
): Promise<void> {
  const existing = await getDefaultSchedule(userId);
  if (existing) {
    await updateSchedule(userId, existing.id, { name: existing.name, timeZone, rules });
    return;
  }
  await createSchedule(userId, { name: "Godziny pracy", timeZone, rules });
}
