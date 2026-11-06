import "server-only";
import { isIsoMonth, monthGrid, shiftMonth } from "@/lib/calendar-grid";
import { formatIsoDayNumber, isoDateInZone } from "@/lib/format";
import { dayMs, minuteMs } from "@/lib/scheduling/intervals";
import { groupSlotsByDate, type Slot } from "@/lib/scheduling/slots";
import { type BookingContext } from "./context";
import { rankSlots } from "@/lib/scheduling/scoring";
import { availableSlotsWithBusy, slotScoringContext } from "./slots";

const maxLookaheadDays = 90;

export type BookingPageDay = {
  date: string;
  dayNumber: string;
  inMonth: boolean;
  isToday: boolean;
  slots: Slot[];
};

export type BookingPageData = {
  month: string;
  weeks: BookingPageDay[][];
  selectedDate: string | null;
  previousMonth: string | null;
  nextMonth: string | null;
  recommended: Set<number>;
  allSlots: Slot[];
  slotsByDate: Map<string, Slot[]>;
};

export async function loadBookingPageData(
  context: BookingContext,
  options: { timeZone: string; month?: unknown; date?: unknown; excludeBookingId?: string },
): Promise<BookingPageData> {
  const now = new Date();
  const windowDays = Math.min(context.eventType.bookingWindowDays, maxLookaheadDays);
  const windowEnd = new Date(
    now.getTime() + windowDays * dayMs + context.eventType.durationMinutes * minuteMs,
  );
  const { slots: allSlots, busy } = await availableSlotsWithBusy(context, {
    range: { from: now, to: windowEnd },
    now,
    excludeBookingId: options.excludeBookingId,
  });
  const recommended = rankSlots(allSlots, await slotScoringContext(context, busy, now), {
    count: 3,
  });
  const slotsByDate = groupSlotsByDate(allSlots, options.timeZone);
  const today = isoDateInZone(now, options.timeZone);
  const firstMonth = today.slice(0, 7);
  const lastMonth = isoDateInZone(windowEnd, options.timeZone).slice(0, 7);
  const firstAvailable = allSlots[0] ? isoDateInZone(allSlots[0].start, options.timeZone) : null;

  const requestedDate =
    typeof options.date === "string" && slotsByDate.has(options.date) ? options.date : null;
  const requestedMonth =
    isIsoMonth(options.month) && options.month >= firstMonth && options.month <= lastMonth
      ? options.month
      : null;
  const month =
    requestedMonth ?? requestedDate?.slice(0, 7) ?? firstAvailable?.slice(0, 7) ?? firstMonth;

  const weeks = monthGrid(month).map((week) =>
    week.map((date) => ({
      date,
      dayNumber: formatIsoDayNumber(date),
      inMonth: date.startsWith(month),
      isToday: date === today,
      slots: slotsByDate.get(date) ?? [],
    })),
  );
  const inMonthAvailable = weeks.flat().find((day) => day.inMonth && day.slots.length > 0)?.date;
  const selectedDate =
    requestedDate && requestedDate.startsWith(month) ? requestedDate : (inMonthAvailable ?? null);

  return {
    month,
    weeks,
    selectedDate,
    previousMonth: month > firstMonth ? shiftMonth(month, -1) : null,
    nextMonth: month < lastMonth ? shiftMonth(month, 1) : null,
    recommended: new Set(recommended.map((slot) => slot.start.getTime())),
    allSlots,
    slotsByDate,
  };
}
