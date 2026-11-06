"use server";

import { redirect } from "next/navigation";
import { windowsForTimesOfDay } from "@/lib/scheduling/time-of-day";
import {
  fail,
  genericError,
  rateLimitedError,
  type Result,
  unauthorizedError,
  validationError,
  withValues,
  zodFieldErrors,
} from "@/lib/result";
import { isValidTimeZone } from "@/lib/time-zones";
import { parseJsonField } from "@/lib/validation/availability";
import {
  hoursStepSchema,
  preferencesStepSchema,
  profileStepSchema,
} from "@/lib/validation/onboarding";
import { profileSlugSchema } from "@/lib/validation/slug";
import { currentUserId, getCurrentUser } from "@/server/auth/session";
import { findGoogleConnection } from "@/server/google/connection";
import { updateCalendarSettings } from "@/server/google/calendars";
import { rateLimitByClient } from "@/server/rate-limit";
import {
  defaultWorkingHours,
  getDefaultSchedule,
  upsertDefaultWorkingHours,
  type WeeklyRuleInput,
} from "@/server/services/availability";
import { readAvatar } from "@/server/services/avatar";
import { savePreferences } from "@/server/services/preferences";
import {
  completeOnboarding,
  getProfile,
  isSlugAvailable,
  saveProfileBasics,
  setAvatar,
  setOnboardingStep,
  suggestAvailableSlug,
  updateProfileTimeZone,
} from "@/server/services/profile";

export type OnboardingState = Result | null;

function logError(scope: string, error: unknown): void {
  console.error(`[onboarding] ${scope}:`, error instanceof Error ? error.message : "unknown");
}

async function advance(userId: string, toStep: number): Promise<void> {
  const profile = await getProfile(userId);
  if (profile && profile.onboardingStep < toStep) await setOnboardingStep(userId, toStep);
}

export async function checkSlugAction(
  slug: string,
): Promise<{ available: boolean; message: string }> {
  const userId = await currentUserId();
  if (!userId) return { available: false, message: unauthorizedError };
  const parsed = profileSlugSchema.safeParse(slug);
  if (!parsed.success) {
    return { available: false, message: parsed.error.issues[0]?.message ?? validationError };
  }
  if (!(await rateLimitByClient("slugCheck")))
    return { available: false, message: rateLimitedError };
  const available = await isSlugAvailable(parsed.data, userId);
  return { available, message: available ? "Adres jest dostępny" : "Ten adres jest już zajęty" };
}

export async function saveProfileStepAction(
  _previous: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const values = { name: formData.get("name"), slug: formData.get("slug") };
  const parsed = profileStepSchema.safeParse(values);
  if (!parsed.success) {
    return withValues(fail(validationError, zodFieldErrors(parsed.error.issues)), values);
  }
  const avatar = await readAvatar(formData.get("avatar"));
  if (!avatar.ok) return withValues(fail(avatar.error, { avatar: avatar.error }), values);

  const timeZoneEntry = formData.get("timeZone");
  const timeZone =
    typeof timeZoneEntry === "string" && isValidTimeZone(timeZoneEntry) ? timeZoneEntry : undefined;

  try {
    const saved = await saveProfileBasics(userId, { ...parsed.data, timeZone });
    if (!saved.ok) return withValues(saved, values);
    if (avatar.data) await setAvatar(userId, avatar.data);
    await advance(userId, 2);
  } catch (error) {
    logError("profile", error);
    return withValues(fail(genericError), values);
  }
  redirect("/onboarding?step=2");
}

export async function saveCalendarStepAction(
  _previous: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  try {
    const connection = await findGoogleConnection(userId);
    if (connection) {
      const conflictIds = formData
        .getAll("conflict")
        .filter((id): id is string => typeof id === "string");
      const writeTarget = formData.get("writeTarget");
      await updateCalendarSettings({
        connectionId: connection.id,
        conflictCalendarIds: conflictIds,
        writeTargetId: typeof writeTarget === "string" && writeTarget ? writeTarget : null,
      });
    }
    await advance(userId, 3);
  } catch (error) {
    logError("calendars", error);
    return fail(genericError);
  }
  redirect("/onboarding?step=3");
}

function groupsToRules(input: {
  weekdays: { enabled: boolean; start: number; end: number };
  friday: { enabled: boolean; start: number; end: number };
  weekend: { enabled: boolean; start: number; end: number };
}): WeeklyRuleInput[] {
  const groups: Array<[number[], { enabled: boolean; start: number; end: number }]> = [
    [[1, 2, 3, 4], input.weekdays],
    [[5], input.friday],
    [[6, 7], input.weekend],
  ];
  return groups.flatMap(([weekdays, group]) =>
    group.enabled
      ? weekdays.map((weekday) => ({ weekday, start: group.start, end: group.end }))
      : [],
  );
}

export async function saveHoursStepAction(
  _previous: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = hoursStepSchema.safeParse(parseJsonField(formData.get("payload")));
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));
  const rules = groupsToRules(parsed.data);
  if (rules.length === 0) return fail("Zaznacz co najmniej jeden dzień dostępności.");
  try {
    await upsertDefaultWorkingHours(userId, parsed.data.timeZone, rules);
    await updateProfileTimeZone(userId, parsed.data.timeZone);
    await advance(userId, 4);
  } catch (error) {
    logError("hours", error);
    return fail(genericError);
  }
  redirect("/onboarding?step=4");
}

export async function finishOnboardingAction(
  _previous: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const userId = await currentUserId();
  if (!userId) return fail(unauthorizedError);
  const parsed = preferencesStepSchema.safeParse({
    timesOfDay: formData.getAll("timesOfDay"),
    maxMeetingsPerDay: formData.get("maxMeetingsPerDay"),
    minBufferMinutes: formData.get("minBufferMinutes"),
    protectFocusBlocks: formData.get("protectFocusBlocks") ?? "off",
  });
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));
  try {
    await savePreferences(userId, {
      preferredWindows: windowsForTimesOfDay(parsed.data.timesOfDay),
      maxMeetingsPerDay: parsed.data.maxMeetingsPerDay,
      minBufferMinutes: parsed.data.minBufferMinutes,
      protectFocusBlocks: parsed.data.protectFocusBlocks,
    });
    await completeOnboarding(userId);
  } catch (error) {
    logError("preferences", error);
    return fail(genericError);
  }
  redirect("/app");
}

export async function skipOnboardingAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const timeZoneEntry = formData.get("timeZone");
  const timeZone =
    typeof timeZoneEntry === "string" && isValidTimeZone(timeZoneEntry)
      ? timeZoneEntry
      : (user.profile?.timeZone ?? "Europe/Warsaw");

  if (!user.profile) {
    const slug = await suggestAvailableSlug(user.name || user.email.split("@")[0] || "", user.id);
    await saveProfileBasics(user.id, { name: user.name, slug, timeZone });
  }
  if (!(await getDefaultSchedule(user.id))) {
    await upsertDefaultWorkingHours(user.id, timeZone, defaultWorkingHours);
  }
  await savePreferences(user.id, {});
  await completeOnboarding(user.id);
  redirect("/app");
}
