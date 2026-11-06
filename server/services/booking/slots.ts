import "server-only";
import { type BusyBlock } from "@/lib/scheduling/conflicts";
import { dayMs, type Interval } from "@/lib/scheduling/intervals";
import {
  generateSlots,
  type AvailabilityInput,
  type Slot,
  type SlotRules,
} from "@/lib/scheduling/slots";
import { rankSlots, type ScoringContext } from "@/lib/scheduling/scoring";
import { db, type Executor } from "@/server/db/client";
import { planningContext, scheduleAvailability } from "@/server/services/smart/planning";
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
  return scheduleAvailability(context.schedule);
}

export function searchInterval(range: { from: Date; to: Date }): Interval {
  return { start: range.from.getTime() - dayMs, end: range.to.getTime() + dayMs };
}

export async function availableSlotsWithBusy(
  context: BookingContext,
  query: SlotQuery,
): Promise<{ slots: Slot[]; busy: BusyBlock[] }> {
  const availability = availabilityInput(context);
  if (!availability || query.range.to <= query.range.from) return { slots: [], busy: [] };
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
  const busy = [...bookingBusy, ...externalBusy];
  const slots = generateSlots({
    rules: slotRules(context),
    availability,
    busy,
    limitBookings: bookingBusy.filter((block) => block.eventTypeId === context.eventType.id),
    range: query.range,
    now: query.now,
  });
  return { slots, busy };
}

export async function availableSlots(context: BookingContext, query: SlotQuery): Promise<Slot[]> {
  return (await availableSlotsWithBusy(context, query)).slots;
}

export async function slotScoringContext(
  context: BookingContext,
  busy: readonly BusyBlock[],
  now: Date,
  extra: Pick<ScoringContext, "mode" | "reference"> = {},
): Promise<ScoringContext> {
  const planning = await planningContext({
    hostId: context.host.id,
    timeZone: context.host.timeZone,
    availability: availabilityInput(context),
    busy,
  });
  return { ...planning, now, ...extra };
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
  const { slots, busy } = await availableSlotsWithBusy(context, {
    ...query,
    range: { from, to: new Date(target.getTime() + 14 * dayMs) },
  });
  const scoring = await slotScoringContext(context, busy, query.now, {
    mode: "around",
    reference: target,
  });
  return rankSlots(slots, scoring, { count: 3, exclude: target })
    .map(({ start, end }) => ({ start, end }))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}
