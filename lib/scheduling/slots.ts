import { TZDate } from "@date-fns/tz";
import { addDays, format } from "date-fns";
import { hasConflict, type BusyBlock } from "./conflicts";
import { dayMs, minuteMs, type Interval } from "./intervals";

export type SlotRules = {
  durationMinutes: number;
  slotIntervalMinutes: number | null;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  minimumNoticeMinutes: number;
  bookingWindowDays: number;
  maxBookingsPerDay: number | null;
};

export type WeeklyAvailability = { weekday: number; startMinute: number; endMinute: number };

export type AvailabilityOverride = {
  startDate: string;
  endDate: string;
  isUnavailable: boolean;
  ranges: Array<{ start: number; end: number }>;
};

export type AvailabilityInput = {
  timeZone: string;
  weekly: readonly WeeklyAvailability[];
  overrides: readonly AvailabilityOverride[];
};

export type Slot = { start: Date; end: Date };

export function localDateKey(date: Date | number, timeZone: string): string {
  return format(
    new TZDate(typeof date === "number" ? date : date.getTime(), timeZone),
    "yyyy-MM-dd",
  );
}

function isoWeekday(date: TZDate): number {
  return ((date.getDay() + 6) % 7) + 1;
}

function localInstant(day: TZDate, minuteOfDay: number, timeZone: string): number | null {
  const base = minuteOfDay === 1440 ? addDays(day, 1) : day;
  const minutes = minuteOfDay === 1440 ? 0 : minuteOfDay;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const instant = new TZDate(
    base.getFullYear(),
    base.getMonth(),
    base.getDate(),
    hours,
    rest,
    timeZone,
  );
  if (instant.getHours() !== hours || instant.getMinutes() !== rest) return null;
  return instant.getTime();
}

function windowEndInstant(day: TZDate, minuteOfDay: number, timeZone: string): number {
  const exact = localInstant(day, minuteOfDay, timeZone);
  if (exact !== null) return exact;
  const hours = Math.floor(minuteOfDay / 60);
  return new TZDate(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    hours,
    minuteOfDay % 60,
    timeZone,
  ).getTime();
}

function rangesForDay(
  day: TZDate,
  availability: AvailabilityInput,
): Array<{ start: number; end: number }> {
  const key = format(day, "yyyy-MM-dd");
  const override = availability.overrides.find(
    (candidate) => candidate.startDate <= key && key <= candidate.endDate,
  );
  if (override) return override.isUnavailable ? [] : override.ranges;
  const weekday = isoWeekday(day);
  return availability.weekly
    .filter((rule) => rule.weekday === weekday)
    .map((rule) => ({ start: rule.startMinute, end: rule.endMinute }));
}

export function workingIntervals(availability: AvailabilityInput, date: string): Interval[] {
  const [year, month, dayOfMonth] = date.split("-").map(Number);
  const timeZone = availability.timeZone;
  const day = new TZDate(year ?? 1970, (month ?? 1) - 1, dayOfMonth ?? 1, timeZone);
  return rangesForDay(day, availability).flatMap((range) => {
    const start =
      localInstant(day, range.start, timeZone) ?? windowEndInstant(day, range.start, timeZone);
    const end = windowEndInstant(day, range.end, timeZone);
    return end > start ? [{ start, end }] : [];
  });
}

export function generateSlots(input: {
  rules: SlotRules;
  availability: AvailabilityInput;
  busy: readonly BusyBlock[];
  limitBookings?: readonly Interval[];
  range: { from: Date; to: Date };
  now: Date;
  excludeIds?: readonly string[];
}): Slot[] {
  const { rules, availability, busy, range, now } = input;
  const timeZone = availability.timeZone;
  const durationMs = rules.durationMinutes * minuteMs;
  const stepMinutes = Math.max(5, rules.slotIntervalMinutes ?? rules.durationMinutes);
  const earliest = Math.max(
    range.from.getTime(),
    now.getTime() + rules.minimumNoticeMinutes * minuteMs,
  );
  const windowEnd = now.getTime() + rules.bookingWindowDays * dayMs;
  const latestStart = Math.min(range.to.getTime(), windowEnd);
  if (durationMs <= 0 || earliest >= latestStart) return [];

  const perDay = new Map<string, number>();
  for (const booking of input.limitBookings ?? []) {
    const key = localDateKey(booking.start, timeZone);
    perDay.set(key, (perDay.get(key) ?? 0) + 1);
  }

  const slots: Slot[] = [];
  const seen = new Set<number>();
  const firstDay = new TZDate(earliest - dayMs, timeZone);
  let day = new TZDate(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate(), timeZone);
  const stopAt = latestStart + dayMs;

  while (day.getTime() < stopAt) {
    const key = format(day, "yyyy-MM-dd");
    const limitReached =
      rules.maxBookingsPerDay !== null && (perDay.get(key) ?? 0) >= rules.maxBookingsPerDay;
    if (!limitReached) {
      for (const window of rangesForDay(day, availability)) {
        const windowEndAt = windowEndInstant(day, window.end, timeZone);
        for (
          let minute = window.start;
          minute + rules.durationMinutes <= window.end;
          minute += stepMinutes
        ) {
          const start = localInstant(day, minute, timeZone);
          if (start === null || seen.has(start)) continue;
          const end = start + durationMs;
          if (end > windowEndAt || start < earliest || start >= latestStart || end > windowEnd)
            continue;
          const candidate = {
            start,
            end,
            bufferBefore: rules.bufferBeforeMinutes,
            bufferAfter: rules.bufferAfterMinutes,
          };
          if (hasConflict(candidate, busy, { excludeIds: input.excludeIds })) continue;
          seen.add(start);
          slots.push({ start: new Date(start), end: new Date(end) });
        }
      }
    }
    const next = addDays(day, 1);
    day = new TZDate(next.getFullYear(), next.getMonth(), next.getDate(), timeZone);
  }

  return slots.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export function groupSlotsByDate(slots: readonly Slot[], timeZone: string): Map<string, Slot[]> {
  const groups = new Map<string, Slot[]>();
  for (const slot of slots) {
    const key = localDateKey(slot.start, timeZone);
    const group = groups.get(key);
    if (group) group.push(slot);
    else groups.set(key, [slot]);
  }
  return groups;
}
