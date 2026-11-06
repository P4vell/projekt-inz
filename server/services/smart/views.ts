import "server-only";
import type { RecommendationView } from "@/components/smart/recommendation-card";
import type { PreferencesDraft } from "@/components/smart/preferences-dialog";
import { formatRelativeDateTime, formatTimeRange } from "@/lib/format";
import { timeOfDayWindows, type TimeOfDay } from "@/lib/scheduling/time-of-day";
import { recommendationPayloadSchema } from "@/lib/validation/smart";
import { type SchedulingPreferences } from "@/server/services/preferences";
import { type Recommendation } from "./index";

function comparison(row: Recommendation, timeZone: string, now: Date) {
  const parsed = recommendationPayloadSchema.safeParse(row.payload);
  if (!parsed.success) return { before: null, after: null };
  const payload = parsed.data;
  switch (payload.type) {
    case "focus_block":
      return {
        before: "wolne okno bez ochrony",
        after: `czas skupienia ${formatTimeRange(new Date(payload.start), new Date(payload.end), timeZone)}`,
      };
    case "add_buffer":
      return { before: "spotkania bez przerwy", after: `${payload.bufferMinutes} min przerwy` };
    case "limit_day":
      return { before: "bez dziennego limitu", after: `maks. ${payload.maxPerDay} dziennie` };
    case "reschedule_meeting":
      return {
        before: formatRelativeDateTime(new Date(payload.from), timeZone, now),
        after: formatRelativeDateTime(new Date(payload.to), timeZone, now),
      };
  }
}

export function recommendationView(
  row: Recommendation,
  timeZone: string,
  now: Date = new Date(),
): RecommendationView {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    description: row.description,
    scoreBefore: row.scoreBefore,
    scoreAfter: row.scoreAfter,
    ...comparison(row, timeZone, now),
  };
}

export function preferencesDraft(preferences: SchedulingPreferences): PreferencesDraft {
  const weightFor = (time: TimeOfDay) => {
    const window = timeOfDayWindows[time];
    const match = preferences.preferredWindows.find(
      (candidate) => candidate.start === window.start && candidate.end === window.end,
    );
    if (!match) return 0;
    return match.weight >= 1 ? 1 : 0.5;
  };
  return {
    windows: {
      morning: weightFor("morning"),
      afternoon: weightFor("afternoon"),
      evening: weightFor("evening"),
    },
    maxMeetingsPerDay: preferences.maxMeetingsPerDay,
    minBufferMinutes: preferences.minBufferMinutes,
    groupMeetings: preferences.groupMeetings,
    protectFocusBlocks: preferences.protectFocusBlocks,
    focusMinMinutes: preferences.focusMinMinutes,
    focusPreferredStartMinute: preferences.focusPreferredStartMinute,
    focusPreferredEndMinute: preferences.focusPreferredEndMinute,
    avoidWeekdays: [...preferences.avoidWeekdays],
  };
}
