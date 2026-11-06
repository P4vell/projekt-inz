import "server-only";
import { type BusyBlock } from "@/lib/scheduling/conflicts";
import { type PlanningContext, type SmartPreferences } from "@/lib/scheduling/day-model";
import { type AvailabilityInput } from "@/lib/scheduling/slots";
import { type ScheduleWithDetails } from "@/server/services/availability";
import { getPreferences, type SchedulingPreferences } from "@/server/services/preferences";

export function scheduleAvailability(
  schedule: ScheduleWithDetails | null,
): AvailabilityInput | null {
  if (!schedule) return null;
  return {
    timeZone: schedule.timeZone,
    weekly: schedule.rules.map((rule) => ({
      weekday: rule.weekday,
      startMinute: rule.startMinute,
      endMinute: rule.endMinute,
    })),
    overrides: schedule.overrides.map((override) => ({
      startDate: override.startDate,
      endDate: override.endDate,
      isUnavailable: override.isUnavailable,
      ranges: override.ranges,
    })),
  };
}

export function smartPreferences(preferences: SchedulingPreferences): SmartPreferences {
  return {
    preferredWindows: preferences.preferredWindows,
    maxMeetingsPerDay: preferences.maxMeetingsPerDay,
    minBufferMinutes: preferences.minBufferMinutes,
    groupMeetings: preferences.groupMeetings,
    protectFocusBlocks: preferences.protectFocusBlocks,
    focusMinMinutes: preferences.focusMinMinutes,
    focusPreferredStartMinute: preferences.focusPreferredStartMinute,
    focusPreferredEndMinute: preferences.focusPreferredEndMinute,
    avoidWeekdays: preferences.avoidWeekdays,
  };
}

export async function planningContext(input: {
  hostId: string;
  timeZone: string;
  availability: AvailabilityInput | null;
  busy: readonly BusyBlock[];
}): Promise<PlanningContext> {
  const preferences = await getPreferences(input.hostId);
  return {
    timeZone: input.availability?.timeZone ?? input.timeZone,
    availability: input.availability,
    busy: input.busy,
    preferences: smartPreferences(preferences),
  };
}
