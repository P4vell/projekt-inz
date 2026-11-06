import { zonedDateTime } from "../format";
import {
  buildDay,
  focusGaps,
  gapsBetween,
  meetingsStartingOn,
  protectedFocusMinutes,
  type DayModel,
  type PlanningContext,
} from "./day-model";
import {
  intersectIntervals,
  mergeIntervals,
  minuteMs,
  subtractIntervals,
  totalDuration,
} from "./intervals";
import { formatMinutes, meetingsCount, ofWeekday, onWeekday } from "./labels";
import { scoreLabels, smartConfig, type ScheduleFactor, type ScheduleWeights } from "./weights";

export type WeekInput = PlanningContext & { dates: readonly string[] };

export type DaySummary = {
  date: string;
  weekday: number;
  working: boolean;
  meetings: number;
  meetingMinutes: number;
  focusMinutes: number;
  protectedFocus: boolean;
  bufferViolations: number;
  meetingPairs: number;
  fragmentedMinutes: number;
  overloaded: boolean;
  values: Record<ScheduleFactor, number>;
};

export type ScoreBreakdown = {
  factor: ScheduleFactor;
  label: string;
  value: number;
  detail: string;
};

export type ScheduleScore = {
  score: number;
  breakdown: ScoreBreakdown[];
  days: DaySummary[];
  headline: string;
  insight: string | null;
};

export type HeatmapCell = { minutes: number; level: number };
export type Heatmap = {
  buckets: Array<{ startHour: number; label: string }>;
  rows: Array<{ date: string; weekday: number; cells: HeatmapCell[] }>;
};

const factorOrder: ScheduleFactor[] = ["focus", "buffers", "fragmentation", "overload"];

const insightNouns: Record<ScheduleFactor, string> = {
  focus: "czas skupienia",
  buffers: "bufory",
  fragmentation: "fragmentacja",
  overload: "przeciążenie",
};

function average(values: number[]): number {
  return values.length === 0 ? 1 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function summarizeDay(day: DayModel, context: PlanningContext): DaySummary {
  const preferences = context.preferences;
  const meetings = meetingsStartingOn(day);
  const working = day.working.length > 0;
  const gaps = gapsBetween(day.meetings);
  const bufferViolations = gaps.filter((gap) => gap < preferences.minBufferMinutes).length;

  const merged = mergeIntervals(day.meetings);
  const first = merged[0];
  const last = merged[merged.length - 1];
  let fragmentedMinutes = 0;
  let span = 0;
  if (first && last && merged.length > 1) {
    const interior = intersectIntervals(
      subtractIntervals([{ start: first.start, end: last.end }], merged),
      day.working,
    );
    span = (last.end - first.start) / minuteMs;
    fragmentedMinutes = interior
      .map((gap) => (gap.end - gap.start) / minuteMs)
      .filter(
        (minutes) =>
          minutes > preferences.minBufferMinutes && minutes < preferences.focusMinMinutes,
      )
      .reduce((sum, minutes) => sum + minutes, 0);
  }

  const gapsForFocus = focusGaps(day, preferences);
  const protectedMinutes = protectedFocusMinutes(day);
  const protectedFocus = protectedMinutes >= preferences.focusMinMinutes;
  const focusValue = !working
    ? 1
    : protectedFocus
      ? 1
      : gapsForFocus.length > 0
        ? preferences.protectFocusBlocks
          ? smartConfig.schedule.unprotectedFocus
          : 1
        : 0;

  const max = Math.max(1, preferences.maxMeetingsPerDay);
  const overloaded = meetings.length > max;
  const focusTotal =
    gapsForFocus.reduce((sum, gap) => sum + (gap.end - gap.start) / minuteMs, 0) + protectedMinutes;

  return {
    date: day.date,
    weekday: day.weekday,
    working,
    meetings: meetings.length,
    meetingMinutes: totalDuration(day.meetings) / minuteMs,
    focusMinutes: focusTotal,
    protectedFocus,
    bufferViolations,
    meetingPairs: gaps.length,
    fragmentedMinutes,
    overloaded,
    values: {
      focus: focusValue,
      buffers: gaps.length === 0 ? 1 : 1 - bufferViolations / gaps.length,
      fragmentation: span === 0 ? 1 : Math.max(0, 1 - fragmentedMinutes / span),
      overload: overloaded ? Math.max(0, 1 - (meetings.length - max) / max) : 1,
    },
  };
}

function headlineFor(score: number): string {
  if (score >= 85) return "Świetnie zbalansowany tydzień";
  if (score >= 70) return "Dobry, ale możesz zyskać więcej skupienia";
  if (score >= 50) return "Tydzień wymaga uwagi";
  return "Przeciążony tydzień";
}

export function scheduleScoreFromDays(
  days: DaySummary[],
  weights: ScheduleWeights = smartConfig.schedule.weights,
  assume: Partial<Record<ScheduleFactor, number>> = {},
): ScheduleScore {
  const relevant = days.filter((day) => day.working || day.meetings > 0);
  const pairs = days.reduce((sum, day) => sum + day.meetingPairs, 0);
  const violations = days.reduce((sum, day) => sum + day.bufferViolations, 0);
  const values: Record<ScheduleFactor, number> = {
    focus:
      assume.focus ?? average(relevant.filter((day) => day.working).map((day) => day.values.focus)),
    buffers: assume.buffers ?? (pairs === 0 ? 1 : Math.max(0, 1 - violations / pairs)),
    fragmentation:
      assume.fragmentation ??
      average(relevant.filter((day) => day.meetings > 1).map((day) => day.values.fragmentation)),
    overload: assume.overload ?? average(relevant.map((day) => day.values.overload)),
  };
  const totalWeight = factorOrder.reduce((sum, factor) => sum + weights[factor], 0) || 1;
  const score = Math.round(
    (100 * factorOrder.reduce((sum, factor) => sum + weights[factor] * values[factor], 0)) /
      totalWeight,
  );

  const workingDays = relevant.filter((day) => day.working);
  const focusDays = workingDays.filter((day) => day.values.focus >= 1).length;
  const fragmented = days.reduce((sum, day) => sum + day.fragmentedMinutes, 0);
  const overloadedDays = days.filter((day) => day.overloaded).length;
  const details: Record<ScheduleFactor, string> = {
    focus: `${focusDays} z ${workingDays.length} dni z chronionym czasem skupienia`,
    buffers:
      violations === 0
        ? "Wszystkie spotkania mają przerwy"
        : `${meetingsCount(violations)} bez wymaganej przerwy`,
    fragmentation:
      fragmented === 0 ? "Brak rozbitych okienek" : `${formatMinutes(fragmented)} rozbitego czasu`,
    overload:
      overloadedDays === 0
        ? "Żaden dzień nie przekracza limitu"
        : `${overloadedDays} ${overloadedDays === 1 ? "dzień" : "dni"} ponad limit`,
  };

  const weakest = [...factorOrder].sort((a, b) => values[a] - values[b])[0] ?? "focus";
  let insight: string | null = null;
  if (values[weakest] < 0.95) {
    const worstDay = [...relevant].sort((a, b) => a.values[weakest] - b.values[weakest])[0];
    insight =
      worstDay && worstDay.values[weakest] < 1
        ? `Największy potencjał poprawy: ${insightNouns[weakest]} ${weakest === "focus" || weakest === "buffers" ? onWeekday(worstDay.weekday) : ofWeekday(worstDay.weekday)}.`
        : `Największy potencjał poprawy: ${insightNouns[weakest]}.`;
  }

  return {
    score,
    breakdown: factorOrder.map((factor) => ({
      factor,
      label: scoreLabels[factor],
      value: Math.round(values[factor] * 100),
      detail: details[factor],
    })),
    days,
    headline: headlineFor(score),
    insight,
  };
}

export function summarizeWeek(week: WeekInput): DaySummary[] {
  return week.dates.map((date) => summarizeDay(buildDay(date, week), week));
}

export function scoreSchedule(
  week: WeekInput,
  options: { weights?: ScheduleWeights; assume?: Partial<Record<ScheduleFactor, number>> } = {},
): ScheduleScore {
  return scheduleScoreFromDays(summarizeWeek(week), options.weights, options.assume);
}

export function meetingHeatmap(week: WeekInput): Heatmap {
  const { startHour, endHour, bucketHours, levels } = smartConfig.heatmap;
  const buckets: Heatmap["buckets"] = [];
  for (let hour = startHour; hour < endHour; hour += bucketHours) {
    buckets.push({
      startHour: hour,
      label: `${String(hour).padStart(2, "0")}–${String(hour + bucketHours).padStart(2, "0")}`,
    });
  }
  const bucketMinutes = bucketHours * 60;
  return {
    buckets,
    rows: week.dates.map((date) => {
      const day = buildDay(date, week);
      return {
        date,
        weekday: day.weekday,
        cells: buckets.map((bucket) => {
          const start = zonedDateTime(date, bucket.startHour * 60, week.timeZone);
          const end = zonedDateTime(
            date,
            Math.min(bucket.startHour * 60 + bucketMinutes, 23 * 60 + 59),
            week.timeZone,
          );
          if (!start || !end) return { minutes: 0, level: 0 };
          const minutes =
            totalDuration(
              intersectIntervals(day.meetings, [{ start: start.getTime(), end: end.getTime() }]),
            ) / minuteMs;
          const level =
            minutes === 0
              ? 0
              : Math.min(levels, Math.max(1, Math.ceil((minutes / bucketMinutes) * levels)));
          return { minutes: Math.round(minutes), level };
        }),
      };
    }),
  };
}
