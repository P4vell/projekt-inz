import { TZDate } from "@date-fns/tz";
import { addDaysToIsoDate, dayStartInZone } from "./format";

export type CalendarItemKind = "booking" | "pending" | "busy" | "focus" | "suggested";

export type CalendarItem = {
  id: string;
  kind: CalendarItemKind;
  title: string;
  start: number;
  end: number;
  bookingId: string | null;
  meta: string | null;
};

export type DaySegment = CalendarItem & {
  date: string;
  startMinute: number;
  endMinute: number;
  lane: number;
  lanes: number;
};

export type CalendarDay = { timed: DaySegment[]; allDay: DaySegment[] };

const dayMinutes = 24 * 60;

function minuteOfDay(ms: number, timeZone: string): number {
  const date = new TZDate(ms, timeZone);
  return date.getHours() * 60 + date.getMinutes();
}

export function assignLanes<T extends { startMinute: number; endMinute: number }>(
  segments: readonly T[],
): Array<T & { lane: number; lanes: number }> {
  const sorted = [...segments].sort(
    (a, b) => a.startMinute - b.startMinute || b.endMinute - a.endMinute,
  );
  const result: Array<T & { lane: number; lanes: number }> = [];
  let cluster: Array<T & { lane: number; lanes: number }> = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;

  const flush = () => {
    for (const item of cluster) item.lanes = laneEnds.length;
    result.push(...cluster);
    cluster = [];
    laneEnds = [];
  };

  for (const segment of sorted) {
    if (cluster.length > 0 && segment.startMinute >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= segment.startMinute);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(segment.endMinute);
    } else {
      laneEnds[lane] = segment.endMinute;
    }
    cluster.push({ ...segment, lane, lanes: 1 });
    clusterEnd = Math.max(cluster.length === 1 ? segment.endMinute : clusterEnd, segment.endMinute);
  }
  flush();
  return result;
}

export function layoutCalendarDays(
  items: readonly CalendarItem[],
  dates: readonly string[],
  timeZone: string,
): Record<string, CalendarDay> {
  const days: Record<string, CalendarDay> = {};
  for (const date of dates) {
    const dayStart = dayStartInZone(date, timeZone).getTime();
    const dayEnd = dayStartInZone(addDaysToIsoDate(date, 1), timeZone).getTime();
    const timed: Array<Omit<DaySegment, "lane" | "lanes">> = [];
    const allDay: DaySegment[] = [];
    for (const item of items) {
      if (item.end <= dayStart || item.start >= dayEnd) continue;
      const startMinute = item.start <= dayStart ? 0 : minuteOfDay(item.start, timeZone);
      const endMinute = item.end >= dayEnd ? dayMinutes : minuteOfDay(item.end, timeZone);
      const segment = {
        ...item,
        date,
        startMinute,
        endMinute: Math.max(endMinute, startMinute + 1),
      };
      if (startMinute === 0 && endMinute === dayMinutes) {
        allDay.push({ ...segment, lane: 0, lanes: 1 });
      } else {
        timed.push(segment);
      }
    }
    days[date] = { timed: assignLanes(timed), allDay };
  }
  return days;
}

export function visibleHours(
  days: Readonly<Record<string, CalendarDay>>,
  defaults: { start: number; end: number } = { start: 7, end: 21 },
): { start: number; end: number } {
  let start = defaults.start;
  let end = defaults.end;
  for (const day of Object.values(days)) {
    for (const segment of day.timed) {
      start = Math.min(start, Math.floor(segment.startMinute / 60));
      end = Math.max(end, Math.ceil(segment.endMinute / 60));
    }
  }
  return { start, end: Math.min(24, end) };
}
