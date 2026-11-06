import "server-only";
import { type CalendarItem } from "@/lib/calendar-layout";
import { type Interval } from "@/lib/scheduling/intervals";
import { syncedExternalBusyBlocks } from "./booking/busy";
import { listHostBookingsInRange } from "./bookings";

export async function calendarItems(userId: string, range: Interval): Promise<CalendarItem[]> {
  const [bookingRows, busy] = await Promise.all([
    listHostBookingsInRange(userId, range),
    syncedExternalBusyBlocks(userId, range),
  ]);
  return [
    ...bookingRows.map((row) => ({
      id: row.id,
      kind: row.status === "pending" ? ("pending" as const) : ("booking" as const),
      title: row.title,
      start: row.startAt.getTime(),
      end: row.endAt.getTime(),
      bookingId: row.id,
      meta: row.inviteeName,
    })),
    ...busy.map((block, index) => ({
      id: block.id ?? `busy:${index}`,
      kind: block.source === "focus" ? ("focus" as const) : ("busy" as const),
      title: block.source === "focus" ? "Czas skupienia" : (block.title ?? "Zajęty"),
      start: block.start,
      end: block.end,
      bookingId: null,
      meta: block.source === "focus" ? null : "Google Calendar",
    })),
  ];
}
