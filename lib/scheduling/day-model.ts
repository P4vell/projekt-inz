import { addDaysToIsoDate, dayStartInZone, isoWeekdayOf, zonedDateTime } from "../format";
import { type BusyBlock } from "./conflicts";
import { minuteMs, subtractIntervals, type Interval } from "./intervals";
import { workingIntervals, type AvailabilityInput } from "./slots";
import { smartConfig } from "./weights";

export type SmartPreferences = {
  preferredWindows: ReadonlyArray<{ start: number; end: number; weight: number }>;
  maxMeetingsPerDay: number;
  minBufferMinutes: number;
  groupMeetings: boolean;
  protectFocusBlocks: boolean;
  focusMinMinutes: number;
  focusPreferredStartMinute: number;
  focusPreferredEndMinute: number;
  avoidWeekdays: readonly number[];
};

export type PlanningContext = {
  timeZone: string;
  availability: AvailabilityInput | null;
  busy: readonly BusyBlock[];
  preferences: SmartPreferences;
};

export type DayModel = {
  date: string;
  weekday: number;
  dayStart: number;
  dayEnd: number;
  working: Interval[];
  meetings: BusyBlock[];
  focusBlocks: Interval[];
};

const defaultWorkingMinutes = { start: 9 * 60, end: 17 * 60 };

function defaultWorking(date: string, timeZone: string): Interval[] {
  const start = zonedDateTime(date, defaultWorkingMinutes.start, timeZone);
  const end = zonedDateTime(date, defaultWorkingMinutes.end, timeZone);
  return start && end ? [{ start: start.getTime(), end: end.getTime() }] : [];
}

function coveredByBooking(block: BusyBlock, bookings: readonly BusyBlock[]): boolean {
  return bookings.some((booking) => booking.start <= block.start && booking.end >= block.end);
}

export function buildDay(date: string, context: PlanningContext): DayModel {
  const dayStart = dayStartInZone(date, context.timeZone).getTime();
  const dayEnd = dayStartInZone(addDaysToIsoDate(date, 1), context.timeZone).getTime();
  const weekday = isoWeekdayOf(date);
  const inDay = context.busy.filter((block) => block.start < dayEnd && block.end > dayStart);
  const absenceMs = smartConfig.schedule.absenceMinutes * minuteMs;
  const absences = inDay.filter(
    (block) => block.source !== "focus" && block.end - block.start >= absenceMs,
  );
  const bookingBlocks = inDay.filter((block) => block.source === "booking");
  const meetings = inDay
    .filter(
      (block) =>
        block.source !== "focus" &&
        !absences.includes(block) &&
        (block.source === "booking" || !coveredByBooking(block, bookingBlocks)),
    )
    .sort((a, b) => a.start - b.start);
  const raw = context.availability
    ? workingIntervals(context.availability, date)
    : defaultWorking(date, context.timeZone);
  return {
    date,
    weekday,
    dayStart,
    dayEnd,
    working: subtractIntervals(raw, absences),
    meetings,
    focusBlocks: inDay
      .filter((block) => block.source === "focus")
      .map((block) => ({
        start: Math.max(block.start, dayStart),
        end: Math.min(block.end, dayEnd),
      })),
  };
}

export function focusGaps(
  day: DayModel,
  preferences: SmartPreferences,
  extra: readonly Interval[] = [],
): Interval[] {
  const free = subtractIntervals(day.working, [...day.meetings, ...day.focusBlocks, ...extra]);
  return free.filter((gap) => gap.end - gap.start >= preferences.focusMinMinutes * minuteMs);
}

export function protectedFocusMinutes(day: DayModel): number {
  return day.focusBlocks.reduce((sum, block) => sum + (block.end - block.start) / minuteMs, 0);
}

export function focusMinutes(
  day: DayModel,
  preferences: SmartPreferences,
  extra: readonly Interval[] = [],
): number {
  const gaps = focusGaps(day, preferences, extra);
  return (
    gaps.reduce((sum, gap) => sum + (gap.end - gap.start) / minuteMs, 0) +
    protectedFocusMinutes(day)
  );
}

export function gapsBetween(meetings: readonly Interval[]): number[] {
  const sorted = [...meetings].sort((a, b) => a.start - b.start);
  const gaps: number[] = [];
  let lastEnd: number | null = null;
  for (const meeting of sorted) {
    if (lastEnd !== null) gaps.push(Math.max(0, (meeting.start - lastEnd) / minuteMs));
    lastEnd = lastEnd === null ? meeting.end : Math.max(lastEnd, meeting.end);
  }
  return gaps;
}

export function meetingsStartingOn(day: DayModel): BusyBlock[] {
  return day.meetings.filter(
    (meeting) => meeting.start >= day.dayStart && meeting.start < day.dayEnd,
  );
}

export function preferredFocusWindow(
  day: DayModel,
  preferences: SmartPreferences,
  timeZone: string,
): Interval | null {
  const start = zonedDateTime(day.date, preferences.focusPreferredStartMinute, timeZone);
  const end = zonedDateTime(
    day.date,
    Math.min(preferences.focusPreferredEndMinute, 23 * 60 + 59),
    timeZone,
  );
  if (!start || !end || end <= start) return null;
  return { start: start.getTime(), end: end.getTime() };
}
