import "server-only";
import {
  addDaysToIsoDate,
  formatIsoDayNumber,
  isIsoDate,
  isoDateInZone,
  isoWeekdayOf,
} from "@/lib/format";
import { dayMs, minuteMs } from "@/lib/scheduling/intervals";
import { groupSlotsByDate, type Slot } from "@/lib/scheduling/slots";
import { weekdayShortName } from "@/lib/time";
import { type BookingContext } from "./context";
import { availableSlots, recommendedSlots } from "./slots";

export const stripLength = 5;
const maxLookaheadDays = 90;

export type BookingPageDay = {
  date: string;
  weekday: string;
  dayNumber: string;
  slots: Slot[];
};

export type BookingPageData = {
  now: Date;
  today: string;
  from: string;
  days: BookingPageDay[];
  selectedDate: string | null;
  previousFrom: string | null;
  nextFrom: string | null;
  recommended: Set<number>;
  allSlots: Slot[];
};

export async function loadBookingPageData(
  context: BookingContext,
  options: {
    timeZone: string;
    from?: unknown;
    date?: unknown;
    excludeBookingId?: string;
  },
): Promise<BookingPageData> {
  const now = new Date();
  const windowDays = Math.min(context.eventType.bookingWindowDays, maxLookaheadDays);
  const windowEnd = new Date(
    now.getTime() + windowDays * dayMs + context.eventType.durationMinutes * minuteMs,
  );
  const allSlots = await availableSlots(context, {
    range: { from: now, to: windowEnd },
    now,
    excludeBookingId: options.excludeBookingId,
  });
  const byDate = groupSlotsByDate(allSlots, options.timeZone);
  const today = isoDateInZone(now, options.timeZone);
  const lastDate = isoDateInZone(windowEnd, options.timeZone);
  const firstAvailable = allSlots[0] ? isoDateInZone(allSlots[0].start, options.timeZone) : null;

  const requestedDate =
    isIsoDate(options.date) && options.date >= today && options.date <= lastDate
      ? options.date
      : null;
  const requestedFrom =
    isIsoDate(options.from) && options.from >= today && options.from <= lastDate
      ? options.from
      : null;
  const from = requestedFrom ?? requestedDate ?? firstAvailable ?? today;

  const days: BookingPageDay[] = Array.from({ length: stripLength }, (_, index) => {
    const date = addDaysToIsoDate(from, index);
    return {
      date,
      weekday: weekdayShortName(isoWeekdayOf(date)).replace(".", ""),
      dayNumber: formatIsoDayNumber(date),
      slots: byDate.get(date) ?? [],
    };
  });
  const selectedDate =
    (requestedDate && days.some((day) => day.date === requestedDate && day.slots.length > 0)
      ? requestedDate
      : null) ??
    days.find((day) => day.slots.length > 0)?.date ??
    null;

  const previous = addDaysToIsoDate(from, -stripLength);
  const next = addDaysToIsoDate(from, stripLength);
  return {
    now,
    today,
    from,
    days,
    selectedDate,
    previousFrom: from > today ? (previous < today ? today : previous) : null,
    nextFrom: next <= lastDate ? next : null,
    recommended: new Set(recommendedSlots(allSlots, now, 3).map((slot) => slot.start.getTime())),
    allSlots,
  };
}
