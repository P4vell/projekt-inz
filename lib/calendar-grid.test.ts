import { describe, expect, it } from "vitest";
import { isIsoMonth, monthGrid, shiftMonth, startOfIsoWeek, weekDates } from "./calendar-grid";

describe("calendar grid", () => {
  it("shifts months across year boundaries", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });

  it("validates month keys", () => {
    expect(isIsoMonth("2026-11")).toBe(true);
    expect(isIsoMonth("2026-13")).toBe(false);
    expect(isIsoMonth("11-2026")).toBe(false);
  });

  it("builds Monday-first weeks", () => {
    expect(startOfIsoWeek("2026-11-22")).toBe("2026-11-16");
    expect(weekDates("2026-11-18")).toEqual([
      "2026-11-16",
      "2026-11-17",
      "2026-11-18",
      "2026-11-19",
      "2026-11-20",
      "2026-11-21",
      "2026-11-22",
    ]);
  });

  it("covers the whole month with full weeks", () => {
    const grid = monthGrid("2026-11");
    expect(grid[0]?.[0]).toBe("2026-10-26");
    expect(grid.at(-1)?.at(-1)).toBe("2026-12-06");
    expect(grid.every((week) => week.length === 7)).toBe(true);
    expect(monthGrid("2027-02")).toHaveLength(4);
  });
});
