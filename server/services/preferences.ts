import "server-only";
import { eq } from "drizzle-orm";
import { windowsForTimesOfDay } from "@/lib/scheduling/time-of-day";
import { db, type Executor } from "@/server/db/client";
import { schedulingPreferences } from "@/server/db/schema";

export type SchedulingPreferences = typeof schedulingPreferences.$inferSelect;
export type PreferencesInput = Omit<SchedulingPreferences, "userId" | "updatedAt">;

export const defaultPreferences: PreferencesInput = {
  preferredWindows: windowsForTimesOfDay(["morning", "afternoon"]),
  maxMeetingsPerDay: 5,
  minBufferMinutes: 15,
  groupMeetings: true,
  protectFocusBlocks: true,
  focusMinMinutes: 120,
  focusPreferredStartMinute: 9 * 60,
  focusPreferredEndMinute: 12 * 60,
  avoidWeekdays: [],
};

export async function getPreferences(
  userId: string,
  executor: Executor = db,
): Promise<SchedulingPreferences> {
  const [row] = await executor
    .select()
    .from(schedulingPreferences)
    .where(eq(schedulingPreferences.userId, userId))
    .limit(1);
  return row ?? { userId, updatedAt: new Date(0), ...defaultPreferences };
}

export async function savePreferences(
  userId: string,
  input: Partial<PreferencesInput>,
): Promise<void> {
  const current = await getPreferences(userId);
  const { userId: _userId, updatedAt: _updatedAt, ...base } = current;
  const values = { ...base, ...input };
  await db
    .insert(schedulingPreferences)
    .values({ userId, ...values })
    .onConflictDoUpdate({ target: schedulingPreferences.userId, set: values });
}
