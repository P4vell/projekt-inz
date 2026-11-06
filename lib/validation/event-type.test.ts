import { describe, expect, it } from "vitest";
import { overrideSchema, weeklyRulesSchema } from "./availability";
import { eventTypeSchema } from "./event-type";

const base = {
  name: "Konsultacja wstępna",
  slug: "konsultacja",
  description: "",
  durationMinutes: 30,
  color: "primary",
  locationKind: "google_meet",
  locationValue: "ignored",
  scheduleId: null,
  minimumNoticeMinutes: 240,
  bookingWindowDays: 60,
  bufferBeforeMinutes: 0,
  bufferAfterMinutes: 10,
  maxBookingsPerDay: null,
  slotIntervalMinutes: null,
  requiresConfirmation: false,
  isActive: true,
  questions: [],
};

describe("eventTypeSchema", () => {
  it("normalizes optional fields", () => {
    const parsed = eventTypeSchema.parse(base);
    expect(parsed.description).toBeNull();
    expect(parsed.locationValue).toBeNull();
  });

  it("validates location details per kind", () => {
    expect(
      eventTypeSchema.safeParse({ ...base, locationKind: "phone", locationValue: "abc" }).success,
    ).toBe(false);
    expect(
      eventTypeSchema.safeParse({
        ...base,
        locationKind: "phone",
        locationValue: "+48 600 100 200",
      }).success,
    ).toBe(true);
    expect(
      eventTypeSchema.safeParse({
        ...base,
        locationKind: "custom_url",
        locationValue: "http://zoom.us/j/1",
      }).success,
    ).toBe(false);
    expect(
      eventTypeSchema.safeParse({
        ...base,
        locationKind: "custom_url",
        locationValue: "https://zoom.us/j/1",
      }).success,
    ).toBe(true);
  });

  it("requires options for select questions and strips them otherwise", () => {
    const select = { label: "Branża", kind: "select", required: true, options: ["IT"] };
    expect(eventTypeSchema.safeParse({ ...base, questions: [select] }).success).toBe(false);
    const parsed = eventTypeSchema.parse({
      ...base,
      questions: [{ label: "Temat", kind: "text", required: false, options: ["x"] }],
    });
    expect(parsed.questions[0]?.options).toEqual([]);
  });

  it("rejects out-of-range rules", () => {
    expect(eventTypeSchema.safeParse({ ...base, durationMinutes: 1 }).success).toBe(false);
    expect(eventTypeSchema.safeParse({ ...base, bookingWindowDays: 0 }).success).toBe(false);
    expect(eventTypeSchema.safeParse({ ...base, color: "purple" }).success).toBe(false);
  });
});

describe("availability validation", () => {
  it("rejects overlapping ranges on the same weekday only", () => {
    expect(
      weeklyRulesSchema.safeParse([
        { weekday: 1, start: 540, end: 720 },
        { weekday: 1, start: 700, end: 900 },
      ]).success,
    ).toBe(false);
    expect(
      weeklyRulesSchema.safeParse([
        { weekday: 1, start: 540, end: 720 },
        { weekday: 2, start: 700, end: 900 },
        { weekday: 1, start: 720, end: 900 },
      ]).success,
    ).toBe(true);
  });

  it("validates overrides", () => {
    const valid = {
      startDate: "2026-12-24",
      endDate: "2026-12-26",
      isUnavailable: true,
      ranges: [],
    };
    expect(overrideSchema.safeParse(valid).success).toBe(true);
    expect(overrideSchema.safeParse({ ...valid, endDate: "2026-12-20" }).success).toBe(false);
    expect(overrideSchema.safeParse({ ...valid, isUnavailable: false }).success).toBe(false);
  });
});
