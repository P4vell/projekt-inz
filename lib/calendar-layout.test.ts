import { describe, expect, it } from "vitest";
import {
  assignLanes,
  layoutCalendarDays,
  visibleHours,
  type CalendarItem,
} from "./calendar-layout";

const tz = "Europe/Warsaw";

function item(id: string, start: string, end: string, kind: CalendarItem["kind"] = "booking") {
  return {
    id,
    kind,
    title: id,
    start: Date.parse(start),
    end: Date.parse(end),
    bookingId: kind === "booking" ? id : null,
    meta: null,
  } satisfies CalendarItem;
}

describe("assignLanes", () => {
  it("places non-overlapping segments in a single lane", () => {
    const result = assignLanes([
      { startMinute: 60, endMinute: 120 },
      { startMinute: 120, endMinute: 180 },
    ]);
    expect(result.map((s) => [s.lane, s.lanes])).toEqual([
      [0, 1],
      [0, 1],
    ]);
  });

  it("splits overlapping segments into lanes per cluster", () => {
    const result = assignLanes([
      { startMinute: 60, endMinute: 180 },
      { startMinute: 90, endMinute: 120 },
      { startMinute: 130, endMinute: 150 },
      { startMinute: 200, endMinute: 230 },
    ]);
    expect(result.map((s) => [s.startMinute, s.lane, s.lanes])).toEqual([
      [60, 0, 2],
      [90, 1, 2],
      [130, 1, 2],
      [200, 0, 1],
    ]);
  });
});

describe("layoutCalendarDays", () => {
  it("maps events to local minutes and splits multi-day events", () => {
    const days = layoutCalendarDays(
      [
        item("a", "2026-11-16T09:00:00Z", "2026-11-16T10:00:00Z"),
        item("b", "2026-11-16T22:00:00Z", "2026-11-17T01:00:00Z", "busy"),
      ],
      ["2026-11-16", "2026-11-17"],
      tz,
    );
    expect(days["2026-11-16"]?.timed.map((s) => [s.id, s.startMinute, s.endMinute])).toEqual([
      ["a", 600, 660],
      ["b", 1380, 1440],
    ]);
    expect(days["2026-11-17"]?.timed.map((s) => [s.id, s.startMinute, s.endMinute])).toEqual([
      ["b", 0, 120],
    ]);
  });

  it("treats full-day coverage as all-day", () => {
    const days = layoutCalendarDays(
      [item("off", "2026-11-15T23:00:00Z", "2026-11-16T23:00:00Z", "busy")],
      ["2026-11-16"],
      tz,
    );
    expect(days["2026-11-16"]?.allDay.map((s) => s.id)).toEqual(["off"]);
    expect(days["2026-11-16"]?.timed).toEqual([]);
  });

  it("extends visible hours to cover early and late events", () => {
    const days = layoutCalendarDays(
      [item("early", "2026-11-16T04:30:00Z", "2026-11-16T05:00:00Z")],
      ["2026-11-16"],
      tz,
    );
    expect(visibleHours(days)).toEqual({ start: 5, end: 21 });
  });
});
