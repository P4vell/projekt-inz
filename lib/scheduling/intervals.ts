export type Interval = { start: number; end: number };

export const minuteMs = 60_000;
export const hourMs = 60 * minuteMs;
export const dayMs = 24 * hourMs;

export function isEmpty(interval: Interval): boolean {
  return interval.end <= interval.start;
}

export function overlaps(a: Interval, b: Interval): boolean {
  if (isEmpty(a) || isEmpty(b)) return false;
  return a.start < b.end && b.start < a.end;
}

export function expandInterval(
  interval: Interval,
  beforeMinutes: number,
  afterMinutes: number,
): Interval {
  return {
    start: interval.start - beforeMinutes * minuteMs,
    end: interval.end + afterMinutes * minuteMs,
  };
}

export function mergeIntervals(intervals: readonly Interval[]): Interval[] {
  const sorted = intervals
    .filter((interval) => !isEmpty(interval))
    .map((interval) => ({ start: interval.start, end: interval.end }))
    .sort((a, b) => a.start - b.start);
  const merged: Interval[] = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end) {
      last.end = Math.max(last.end, interval.end);
    } else {
      merged.push(interval);
    }
  }
  return merged;
}

export function subtractIntervals(
  base: readonly Interval[],
  remove: readonly Interval[],
): Interval[] {
  const busy = mergeIntervals(remove);
  const result: Interval[] = [];
  for (const window of mergeIntervals(base)) {
    let cursor = window.start;
    for (const block of busy) {
      if (block.end <= cursor) continue;
      if (block.start >= window.end) break;
      if (block.start > cursor) result.push({ start: cursor, end: block.start });
      cursor = Math.max(cursor, block.end);
      if (cursor >= window.end) break;
    }
    if (cursor < window.end) result.push({ start: cursor, end: window.end });
  }
  return result;
}

export function intersectIntervals(a: readonly Interval[], b: readonly Interval[]): Interval[] {
  const left = mergeIntervals(a);
  const right = mergeIntervals(b);
  const result: Interval[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    const x = left[i];
    const y = right[j];
    if (!x || !y) break;
    const start = Math.max(x.start, y.start);
    const end = Math.min(x.end, y.end);
    if (start < end) result.push({ start, end });
    if (x.end < y.end) i += 1;
    else j += 1;
  }
  return result;
}

export function totalDuration(intervals: readonly Interval[]): number {
  return mergeIntervals(intervals).reduce(
    (sum, interval) => sum + interval.end - interval.start,
    0,
  );
}

export function toInterval(range: { start: Date; end: Date }): Interval {
  return { start: range.start.getTime(), end: range.end.getTime() };
}
