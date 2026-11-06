import "server-only";
import { nearestSlots } from "@/lib/scheduling/alternatives";
import { type BusyBlock } from "@/lib/scheduling/conflicts";
import { dayMs, type Interval } from "@/lib/scheduling/intervals";
import {
  generateSlots,
  type AvailabilityInput,
  type Slot,
  type SlotRules,
} from "@/lib/scheduling/slots";
import { db, type Executor } from "@/server/db/client";
import { bookingBusyBlocks, externalBusyBlocks } from "./busy";
import { type BookingContext } from "./context";

export type SlotQuery = {
  range: { from: Date; to: Date };
  now: Date;
  excludeBookingId?: string;
  externalBusy?: BusyBlock[];
  executor?: Executor;
};

export function slotRules(context: BookingContext): SlotRules {
  const eventType = context.eventType;
  return {
    durationMinutes: eventType.durationMinutes,
    slotIntervalMinutes: eventType.slotIntervalMinutes,
    bufferBeforeMinutes: eventType.bufferBeforeMinutes,
    bufferAfterMinutes: eventType.bufferAfterMinutes,
    minimumNoticeMinutes: eventType.minimumNoticeMinutes,
    bookingWindowDays: eventType.bookingWindowDays,
    maxBookingsPerDay: eventType.maxBookingsPerDay,
  };
}

export function availabilityInput(context: BookingContext): AvailabilityInput | null {
  const schedule = context.schedule;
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

export function searchInterval(range: { from: Date; to: Date }): Interval {
  return { start: range.from.getTime() - dayMs, end: range.to.getTime() + dayMs };
}

export async function availableSlots(context: BookingContext, query: SlotQuery): Promise<Slot[]> {
  const availability = availabilityInput(context);
  if (!availability || query.range.to <= query.range.from) return [];
  const interval = searchInterval(query.range);
  const executor = query.executor ?? db;
  const [bookingBusy, externalBusy] = await Promise.all([
    bookingBusyBlocks(executor, context.host.id, interval, query.excludeBookingId),
    query.externalBusy ??
      externalBusyBlocks(context.host.id, interval, {
        executor,
        excludeBookingId: query.excludeBookingId,
      }),
  ]);
  return generateSlots({
    rules: slotRules(context),
    availability,
    busy: [...bookingBusy, ...externalBusy],
    limitBookings: bookingBusy.filter((block) => block.eventTypeId === context.eventType.id),
    range: query.range,
    now: query.now,
  });
}

export type SlotCheck = "available" | "taken" | "unavailable";

export async function checkSlot(
  context: BookingContext,
  start: Date,
  query: Omit<SlotQuery, "range">,
): Promise<SlotCheck> {
  const availability = availabilityInput(context);
  if (!availability) return "unavailable";
  const range = { from: start, to: new Date(start.getTime() + 1) };
  const matches = (slots: Slot[]) => slots.some((slot) => slot.start.getTime() === start.getTime());
  if (matches(await availableSlots(context, { ...query, range }))) return "available";
  const free = generateSlots({
    rules: { ...slotRules(context), maxBookingsPerDay: null },
    availability,
    busy: [],
    range,
    now: query.now,
  });
  return matches(free) ? "taken" : "unavailable";
}

export async function alternativeSlots(
  context: BookingContext,
  target: Date,
  query: Omit<SlotQuery, "range">,
): Promise<Slot[]> {
  const from = new Date(Math.max(query.now.getTime(), target.getTime() - 3 * dayMs));
  const slots = await availableSlots(context, {
    ...query,
    range: { from, to: new Date(target.getTime() + 14 * dayMs) },
  });
  return nearestSlots(slots, target, 3);
}

export function recommendedSlots(slots: readonly Slot[], now: Date, count = 3): Slot[] {
  return nearestSlots(slots, now, count);
}
