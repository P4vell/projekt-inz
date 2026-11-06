import { TZDate } from "@date-fns/tz";
import { dayMs, minuteMs, overlaps, subtractIntervals, type Interval } from "./intervals";
import {
  buildDay,
  focusMinutes,
  meetingsStartingOn,
  preferredFocusWindow,
  type DayModel,
  type PlanningContext,
} from "./day-model";
import { formatMinutes, onWeekday, weekdayName } from "./labels";
import { localDateKey, type Slot } from "./slots";
import { timeOfDayLabels, timesOfDayFromWindows } from "./time-of-day";
import { smartConfig, type SlotFactor, type SlotWeights } from "./weights";

export type ScoringContext = PlanningContext & {
  now: Date;
  reference?: Date;
  mode?: "future" | "around";
  weights?: SlotWeights;
};

export type ScoreReason = { text: string; positive: boolean };

export type SlotScore = {
  score: number;
  factors: Record<SlotFactor, number>;
  reasons: ScoreReason[];
};

export type RankedSlot = Slot & SlotScore;

type Evaluation = { value: number; reason?: ScoreReason };

const maxReasons = 3;

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function windowLabel(window: { start: number; end: number }): string {
  const [match] = timesOfDayFromWindows([window]);
  if (match) return timeOfDayLabels[match].toLowerCase();
  const time = (minute: number) =>
    `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
  return `${time(window.start)}–${time(window.end)}`;
}

function minuteOfDay(ms: number, day: DayModel, timeZone: string): number {
  if (ms >= day.dayEnd) return 24 * 60;
  if (ms <= day.dayStart) return 0;
  const local = new TZDate(ms, timeZone);
  return local.getHours() * 60 + local.getMinutes();
}

function neighbourGaps(
  slot: Interval,
  day: DayModel,
): { before: number | null; after: number | null } {
  let before: number | null = null;
  let after: number | null = null;
  for (const meeting of day.meetings) {
    if (meeting.end <= slot.start) {
      const gap = (slot.start - meeting.end) / minuteMs;
      before = before === null ? gap : Math.min(before, gap);
    } else if (meeting.start >= slot.end) {
      const gap = (meeting.start - slot.end) / minuteMs;
      after = after === null ? gap : Math.min(after, gap);
    } else {
      before = 0;
      after = 0;
    }
  }
  return { before, after };
}

function preferenceFactor(slot: Interval, day: DayModel, context: ScoringContext): Evaluation {
  const preferences = context.preferences;
  if (preferences.avoidWeekdays.includes(day.weekday)) {
    return {
      value: 0,
      reason: { text: `Wolisz unikać spotkań ${onWeekday(day.weekday)}`, positive: false },
    };
  }
  const windows = preferences.preferredWindows.filter((window) => window.weight > 0);
  if (windows.length === 0) return { value: 0.5 };
  const maxWeight = Math.max(...windows.map((window) => window.weight));
  const startMinute = minuteOfDay(slot.start, day, context.timeZone);
  const endMinute = minuteOfDay(slot.end, day, context.timeZone);
  const duration = Math.max(1, endMinute - startMinute);
  let best = 0;
  let bestWindow = windows[0];
  for (const window of windows) {
    const overlap = Math.max(
      0,
      Math.min(endMinute, window.end) - Math.max(startMinute, window.start),
    );
    const value = (overlap / duration) * (window.weight / maxWeight);
    if (value > best) {
      best = value;
      bestWindow = window;
    }
  }
  if (best >= 0.99 && bestWindow) {
    return {
      value: 1,
      reason: { text: `W preferowanych godzinach (${windowLabel(bestWindow)})`, positive: true },
    };
  }
  if (best === 0) {
    return { value: 0, reason: { text: "Poza preferowanymi godzinami", positive: false } };
  }
  return { value: clamp(best) };
}

function bufferFactor(slot: Interval, day: DayModel, context: ScoringContext): Evaluation {
  const minimum = context.preferences.minBufferMinutes;
  const { before, after } = neighbourGaps(slot, day);
  const gaps = [before, after].filter((gap): gap is number => gap !== null);
  if (gaps.length === 0 || minimum === 0) return { value: 1 };
  const closest = Math.min(...gaps);
  if (closest >= minimum) {
    return {
      value: 1,
      reason: { text: `Zachowuje ${minimum} min przerwy między spotkaniami`, positive: true },
    };
  }
  return {
    value: clamp(closest / minimum),
    reason: { text: `Mniej niż ${minimum} min przerwy od innego spotkania`, positive: false },
  };
}

function groupingFactor(slot: Interval, day: DayModel, context: ScoringContext): Evaluation {
  if (!context.preferences.groupMeetings) return { value: 1 };
  const { before, after } = neighbourGaps(slot, day);
  const gaps = [before, after].filter((gap): gap is number => gap !== null);
  if (gaps.length === 0) return { value: smartConfig.slot.emptyDayGrouping };
  const closest = Math.min(...gaps);
  const tight = context.preferences.minBufferMinutes + smartConfig.slot.groupingGapMinutes;
  if (closest <= tight) {
    return {
      value: 1,
      reason: { text: "Łączy się z innymi spotkaniami w jeden blok", positive: true },
    };
  }
  const value = clamp(1 - (closest - tight) / smartConfig.slot.isolationMinutes);
  return value < 0.3
    ? { value, reason: { text: "Rozbija dzień — daleko od innych spotkań", positive: false } }
    : { value };
}

function loadFactor(day: DayModel, context: ScoringContext): Evaluation {
  const max = Math.max(1, context.preferences.maxMeetingsPerDay);
  const count = meetingsStartingOn(day).length;
  const name = capitalize(weekdayName(day.weekday));
  if (count + 1 > max) {
    return {
      value: 0,
      reason: { text: `Przekracza limit ${max} spotkań dziennie (${name})`, positive: false },
    };
  }
  const value = clamp(1 - (count / max) * 0.6);
  return value >= 0.7
    ? {
        value,
        reason: { text: `${name} ma jeszcze miejsce (${count + 1}/${max})`, positive: true },
      }
    : { value };
}

function longestGap(day: DayModel, extra: readonly Interval[]): number {
  const free = subtractIntervals(day.working, [...day.meetings, ...day.focusBlocks, ...extra]);
  return free.reduce((longest, gap) => Math.max(longest, gap.end - gap.start), 0);
}

function focusFactor(slot: Interval, day: DayModel, context: ScoringContext): Evaluation {
  const preferences = context.preferences;
  const before = focusMinutes(day, preferences);
  const after = focusMinutes(day, preferences, [slot]);
  let evaluation: Evaluation;
  if (before === 0) {
    evaluation = { value: smartConfig.slot.noFocusBaseline };
  } else {
    const longestBefore = longestGap(day, []);
    const value = clamp(
      0.5 * (after / before) +
        0.5 * (longestBefore > 0 ? longestGap(day, [slot]) / longestBefore : 1),
    );
    evaluation =
      after >= before || value >= 0.85
        ? {
            value,
            reason: {
              text: `Zachowuje ${formatMinutes(after)} czasu skupienia ${onWeekday(day.weekday)}`,
              positive: true,
            },
          }
        : {
            value,
            reason: {
              text: `Skraca czas skupienia ${onWeekday(day.weekday)} o ${formatMinutes(before - after)}`,
              positive: false,
            },
          };
  }
  if (preferences.protectFocusBlocks) {
    const window = preferredFocusWindow(day, preferences, context.timeZone);
    if (window && overlaps(window, slot)) {
      return {
        value: evaluation.value * smartConfig.slot.focusWindowPenalty,
        reason: { text: "Nachodzi na preferowany czas skupienia", positive: false },
      };
    }
  }
  return evaluation;
}

function proximityFactor(slot: Interval, context: ScoringContext): Evaluation {
  if (context.mode === "around" && context.reference) {
    const distance = Math.abs(slot.start - context.reference.getTime());
    const value = clamp(1 - distance / (smartConfig.slot.alternativeHorizonDays * dayMs));
    return value >= 0.9
      ? { value, reason: { text: "Blisko wybranego terminu", positive: true } }
      : { value };
  }
  const origin = Math.max(context.now.getTime(), context.reference?.getTime() ?? 0);
  const distance = Math.max(0, slot.start - origin);
  const value = clamp(1 - distance / (smartConfig.slot.proximityHorizonDays * dayMs));
  return value >= 0.95
    ? { value, reason: { text: "Jeden z najbliższych terminów", positive: true } }
    : { value };
}

export function createSlotScorer(context: ScoringContext): (slot: Slot) => SlotScore {
  const days = new Map<string, DayModel>();
  const weights =
    context.weights ??
    (context.mode === "around" ? smartConfig.slot.alternativeWeights : smartConfig.slot.weights);
  const totalWeight = Object.values(weights).reduce((sum, weight) => sum + weight, 0) || 1;

  return (slot) => {
    const key = localDateKey(slot.start, context.timeZone);
    let day = days.get(key);
    if (!day) {
      day = buildDay(key, context);
      days.set(key, day);
    }
    const interval = { start: slot.start.getTime(), end: slot.end.getTime() };
    const evaluations: Record<SlotFactor, Evaluation> = {
      preference: preferenceFactor(interval, day, context),
      buffer: bufferFactor(interval, day, context),
      grouping: groupingFactor(interval, day, context),
      load: loadFactor(day, context),
      focus: focusFactor(interval, day, context),
      proximity: proximityFactor(interval, context),
    };
    const factors = Object.fromEntries(
      Object.entries(evaluations).map(([factor, evaluation]) => [factor, evaluation.value]),
    ) as Record<SlotFactor, number>;
    const weighted = (Object.keys(evaluations) as SlotFactor[]).reduce(
      (sum, factor) => sum + weights[factor] * evaluations[factor].value,
      0,
    );
    const ranked = (Object.keys(evaluations) as SlotFactor[])
      .flatMap((factor) => {
        const evaluation = evaluations[factor];
        if (!evaluation.reason) return [];
        const impact = evaluation.reason.positive
          ? weights[factor] * evaluation.value
          : weights[factor] * (1 - evaluation.value);
        return [{ reason: evaluation.reason, impact }];
      })
      .sort((a, b) => b.impact - a.impact)
      .map((entry) => entry.reason);
    const positives = ranked.filter((reason) => reason.positive);
    const negatives = ranked.filter((reason) => !reason.positive);
    const reasons = [
      ...positives.slice(0, negatives.length > 0 ? maxReasons - 1 : maxReasons),
      ...negatives,
    ].slice(0, maxReasons);
    return { score: Math.round((100 * weighted) / totalWeight), factors, reasons };
  };
}

export function scoreSlot(slot: Slot, context: ScoringContext): SlotScore {
  return createSlotScorer(context)(slot);
}

export function rankSlots(
  slots: readonly Slot[],
  context: ScoringContext,
  options: { count?: number; exclude?: Date } = {},
): RankedSlot[] {
  const scorer = createSlotScorer(context);
  const excluded = options.exclude?.getTime();
  let pool = slots.filter((slot) => slot.start.getTime() !== excluded);
  if (context.mode === "around" && context.reference) {
    const target = context.reference.getTime();
    pool = [...pool]
      .sort(
        (a, b) =>
          Math.abs(a.start.getTime() - target) - Math.abs(b.start.getTime() - target) ||
          a.start.getTime() - b.start.getTime(),
      )
      .slice(0, smartConfig.slot.alternativePool);
  }
  return pool
    .map((slot) => ({ ...slot, ...scorer(slot) }))
    .sort((a, b) => b.score - a.score || a.start.getTime() - b.start.getTime())
    .slice(0, options.count ?? 3);
}
