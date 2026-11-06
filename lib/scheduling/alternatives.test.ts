import { describe, expect, it } from "vitest";
import { nearestSlots } from "./alternatives";

const slot = (iso: string) => {
  const start = new Date(iso);
  return { start, end: new Date(start.getTime() + 30 * 60_000) };
};

describe("nearestSlots", () => {
  const slots = [
    slot("2030-03-05T08:00:00Z"),
    slot("2030-03-05T09:00:00Z"),
    slot("2030-03-05T09:30:00Z"),
    slot("2030-03-05T11:00:00Z"),
    slot("2030-03-06T09:00:00Z"),
  ];

  it("returns the closest slots in chronological order, excluding the target", () => {
    const result = nearestSlots(slots, new Date("2030-03-05T09:00:00Z"));
    expect(result.map((item) => item.start.toISOString())).toEqual([
      "2030-03-05T08:00:00.000Z",
      "2030-03-05T09:30:00.000Z",
      "2030-03-05T11:00:00.000Z",
    ]);
  });

  it("prefers the earlier slot on equal distance and respects the count", () => {
    const result = nearestSlots(slots, new Date("2030-03-05T08:30:00Z"), 1);
    expect(result.map((item) => item.start.toISOString())).toEqual(["2030-03-05T08:00:00.000Z"]);
  });

  it("handles empty input", () => {
    expect(nearestSlots([], new Date())).toEqual([]);
  });
});
