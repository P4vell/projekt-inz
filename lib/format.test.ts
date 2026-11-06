import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, formatIsoDateRange, formatTime } from "./format";

describe("Polish date formatting", () => {
  it("formats dates in the requested time zone", () => {
    const instant = new Date("2026-11-16T08:30:00Z");
    expect(formatDate(instant, "Europe/Warsaw")).toBe("pon., 16 lis 2026");
    expect(formatTime(instant, "Europe/Warsaw")).toBe("09:30");
    expect(formatTime(instant, "America/New_York")).toBe("03:30");
    expect(formatDateTime(new Date("2026-11-16T23:30:00Z"), "Europe/Warsaw")).toBe(
      "wt., 17 lis 2026, 00:30",
    );
  });

  it("uses 24-hour time", () => {
    expect(formatTime(new Date("2026-07-01T15:05:00Z"), "UTC")).toBe("15:05");
  });

  it("collapses date ranges", () => {
    expect(formatIsoDateRange("2026-12-24", "2026-12-24")).toBe("24 grudnia 2026");
    expect(formatIsoDateRange("2026-12-24", "2026-12-26")).toBe("24–26 grudnia 2026");
    expect(formatIsoDateRange("2026-11-30", "2026-12-02")).toBe("30 listopada – 2 grudnia 2026");
    expect(formatIsoDateRange("2026-12-30", "2027-01-02")).toBe(
      "30 grudnia 2026 – 2 stycznia 2027",
    );
  });
});
