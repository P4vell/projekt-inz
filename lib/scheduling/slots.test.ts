import { describe, expect, it } from "vitest";
import { type BusyBlock } from "./conflicts";
import {
  generateSlots,
  groupSlotsByDate,
  localDateKey,
  type AvailabilityInput,
  type SlotRules,
} from "./slots";

const warsaw = "Europe/Warsaw";

const rules = (overrides: Partial<SlotRules> = {}): SlotRules => ({
  durationMinutes: 30,
  slotIntervalMinutes: null,
  bufferBeforeMinutes: 0,
  bufferAfterMinutes: 0,
  minimumNoticeMinutes: 0,
  bookingWindowDays: 60,
  maxBookingsPerDay: null,
  ...overrides,
});

const weekdays9to12: AvailabilityInput = {
  timeZone: warsaw,
  weekly: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMinute: 540, endMinute: 720 })),
  overrides: [],
};

const iso = (slots: Array<{ start: Date }>) => slots.map((slot) => slot.start.toISOString());

const monday = {
  from: new Date("2026-11-16T00:00:00+01:00"),
  to: new Date("2026-11-17T00:00:00+01:00"),
};
const sundayBefore = new Date("2026-11-15T12:00:00Z");

describe("generateSlots", () => {
  it("creates back-to-back slots inside working hours", () => {
    const slots = generateSlots({
      rules: rules(),
      availability: weekdays9to12,
      busy: [],
      range: monday,
      now: sundayBefore,
    });
    expect(iso(slots)).toEqual([
      "2026-11-16T08:00:00.000Z",
      "2026-11-16T08:30:00.000Z",
      "2026-11-16T09:00:00.000Z",
      "2026-11-16T09:30:00.000Z",
      "2026-11-16T10:00:00.000Z",
      "2026-11-16T10:30:00.000Z",
    ]);
    expect(slots[0]?.end.toISOString()).toBe("2026-11-16T08:30:00.000Z");
  });

  it("honours a custom slot interval without overrunning the window", () => {
    const slots = generateSlots({
      rules: rules({ durationMinutes: 45, slotIntervalMinutes: 60 }),
      availability: weekdays9to12,
      busy: [],
      range: monday,
      now: sundayBefore,
    });
    expect(iso(slots)).toEqual([
      "2026-11-16T08:00:00.000Z",
      "2026-11-16T09:00:00.000Z",
      "2026-11-16T10:00:00.000Z",
    ]);
  });

  it("skips weekends and days outside the requested range", () => {
    const slots = generateSlots({
      rules: rules({ durationMinutes: 180 }),
      availability: weekdays9to12,
      busy: [],
      range: { from: new Date("2026-11-13T00:00:00Z"), to: new Date("2026-11-17T00:00:00Z") },
      now: new Date("2026-11-01T00:00:00Z"),
    });
    expect(iso(slots)).toEqual(["2026-11-13T08:00:00.000Z", "2026-11-16T08:00:00.000Z"]);
  });

  it("applies minimum notice and the booking window", () => {
    const now = new Date("2026-11-16T08:10:00Z");
    const slots = generateSlots({
      rules: rules({ minimumNoticeMinutes: 60, bookingWindowDays: 1 }),
      availability: weekdays9to12,
      busy: [],
      range: { from: monday.from, to: new Date("2026-11-20T00:00:00Z") },
      now,
    });
    expect(slots[0]?.start.toISOString()).toBe("2026-11-16T09:30:00.000Z");
    expect(slots.every((slot) => slot.start.getTime() <= now.getTime() + 86_400_000)).toBe(true);
    expect(slots.at(-1)?.start.toISOString()).toBe("2026-11-16T10:30:00.000Z");
  });

  it("removes slots that collide with busy time including buffers", () => {
    const busy: BusyBlock[] = [
      {
        id: "b1",
        source: "booking",
        start: Date.parse("2026-11-16T09:00:00Z"),
        end: Date.parse("2026-11-16T09:30:00Z"),
      },
      {
        source: "google",
        start: Date.parse("2026-11-16T10:45:00Z"),
        end: Date.parse("2026-11-16T11:00:00Z"),
      },
    ];
    const slots = generateSlots({
      rules: rules({ bufferAfterMinutes: 15 }),
      availability: weekdays9to12,
      busy,
      range: monday,
      now: sundayBefore,
    });
    expect(iso(slots)).toEqual([
      "2026-11-16T08:00:00.000Z",
      "2026-11-16T09:30:00.000Z",
      "2026-11-16T10:00:00.000Z",
    ]);
  });

  it("stops offering a day once the daily limit is reached", () => {
    const slots = generateSlots({
      rules: rules({ maxBookingsPerDay: 2 }),
      availability: weekdays9to12,
      busy: [],
      limitBookings: [
        { start: Date.parse("2026-11-16T13:00:00Z"), end: Date.parse("2026-11-16T13:30:00Z") },
        { start: Date.parse("2026-11-16T14:00:00Z"), end: Date.parse("2026-11-16T14:30:00Z") },
        { start: Date.parse("2026-11-17T14:00:00Z"), end: Date.parse("2026-11-17T14:30:00Z") },
      ],
      range: { from: monday.from, to: new Date("2026-11-18T00:00:00+01:00") },
      now: sundayBefore,
    });
    expect(slots.every((slot) => localDateKey(slot.start, warsaw) === "2026-11-17")).toBe(true);
    expect(slots).toHaveLength(6);
  });

  it("uses overrides instead of weekly hours", () => {
    const availability: AvailabilityInput = {
      ...weekdays9to12,
      overrides: [
        { startDate: "2026-11-16", endDate: "2026-11-16", isUnavailable: true, ranges: [] },
        {
          startDate: "2026-11-21",
          endDate: "2026-11-21",
          isUnavailable: false,
          ranges: [{ start: 600, end: 660 }],
        },
      ],
    };
    const slots = generateSlots({
      rules: rules(),
      availability,
      busy: [],
      range: { from: monday.from, to: new Date("2026-11-22T00:00:00+01:00") },
      now: sundayBefore,
    });
    expect(slots.some((slot) => localDateKey(slot.start, warsaw) === "2026-11-16")).toBe(false);
    expect(iso(slots.filter((slot) => localDateKey(slot.start, warsaw) === "2026-11-21"))).toEqual([
      "2026-11-21T09:00:00.000Z",
      "2026-11-21T09:30:00.000Z",
    ]);
  });

  it("keeps local wall-clock times across the spring DST change", () => {
    const availability: AvailabilityInput = {
      timeZone: warsaw,
      weekly: [5, 1].map((weekday) => ({ weekday, startMinute: 540, endMinute: 600 })),
      overrides: [],
    };
    const slots = generateSlots({
      rules: rules({ durationMinutes: 60 }),
      availability,
      busy: [],
      range: { from: new Date("2026-03-27T00:00:00Z"), to: new Date("2026-03-31T00:00:00Z") },
      now: new Date("2026-03-01T00:00:00Z"),
    });
    expect(iso(slots)).toEqual(["2026-03-27T08:00:00.000Z", "2026-03-30T07:00:00.000Z"]);
  });

  it("skips non-existent local times during the spring-forward gap", () => {
    const availability: AvailabilityInput = {
      timeZone: warsaw,
      weekly: [{ weekday: 7, startMinute: 0, endMinute: 240 }],
      overrides: [],
    };
    const slots = generateSlots({
      rules: rules({ durationMinutes: 60 }),
      availability,
      busy: [],
      range: { from: new Date("2026-03-28T12:00:00Z"), to: new Date("2026-03-29T12:00:00Z") },
      now: new Date("2026-03-01T00:00:00Z"),
    });
    expect(iso(slots)).toEqual([
      "2026-03-28T23:00:00.000Z",
      "2026-03-29T00:00:00.000Z",
      "2026-03-29T01:00:00.000Z",
    ]);
  });

  it("uses the first occurrence of repeated local times in autumn", () => {
    const availability: AvailabilityInput = {
      timeZone: warsaw,
      weekly: [{ weekday: 7, startMinute: 0, endMinute: 240 }],
      overrides: [],
    };
    const slots = generateSlots({
      rules: rules({ durationMinutes: 60 }),
      availability,
      busy: [],
      range: { from: new Date("2026-10-24T12:00:00Z"), to: new Date("2026-10-25T12:00:00Z") },
      now: new Date("2026-10-01T00:00:00Z"),
    });
    expect(iso(slots)).toEqual([
      "2026-10-24T22:00:00.000Z",
      "2026-10-24T23:00:00.000Z",
      "2026-10-25T00:00:00.000Z",
      "2026-10-25T02:00:00.000Z",
    ]);
  });

  it("supports working hours that end at midnight", () => {
    const slots = generateSlots({
      rules: rules({ durationMinutes: 60 }),
      availability: {
        timeZone: warsaw,
        weekly: [{ weekday: 1, startMinute: 1320, endMinute: 1440 }],
        overrides: [],
      },
      busy: [],
      range: monday,
      now: sundayBefore,
    });
    expect(iso(slots)).toEqual(["2026-11-16T21:00:00.000Z", "2026-11-16T22:00:00.000Z"]);
  });

  it("returns nothing for an empty or inverted range", () => {
    expect(
      generateSlots({
        rules: rules(),
        availability: weekdays9to12,
        busy: [],
        range: { from: monday.to, to: monday.from },
        now: sundayBefore,
      }),
    ).toEqual([]);
  });
});

describe("invitee time zones", () => {
  it("groups slots by the invitee's local date", () => {
    const slots = [
      { start: new Date("2026-11-16T04:30:00Z"), end: new Date("2026-11-16T05:00:00Z") },
      { start: new Date("2026-11-16T05:00:00Z"), end: new Date("2026-11-16T05:30:00Z") },
    ];
    expect([...groupSlotsByDate(slots, "Europe/Warsaw").keys()]).toEqual(["2026-11-16"]);
    const newYork = groupSlotsByDate(slots, "America/New_York");
    expect([...newYork.keys()]).toEqual(["2026-11-15", "2026-11-16"]);
    expect(newYork.get("2026-11-15")).toHaveLength(1);
  });
});
