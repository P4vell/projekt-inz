import { describe, expect, it } from "vitest";
import { findConflicts, hasConflict, type BusyBlock } from "./conflicts";

const minute = 60_000;
const at = (hhmm: string) => Date.parse(`2026-11-16T${hhmm}:00Z`);

const booking = (start: string, end: string, extra: Partial<BusyBlock> = {}): BusyBlock => ({
  id: `${start}-${end}`,
  source: "booking",
  start: at(start),
  end: at(end),
  ...extra,
});

describe("findConflicts", () => {
  it("allows back-to-back meetings", () => {
    const busy = [booking("09:00", "10:00")];
    expect(findConflicts({ start: at("10:00"), end: at("10:30") }, busy)).toEqual([]);
    expect(findConflicts({ start: at("08:30"), end: at("09:00") }, busy)).toEqual([]);
  });

  it("reports direct overlaps", () => {
    const busy = [booking("09:00", "10:00"), booking("11:00", "12:00")];
    const conflicts = findConflicts({ start: at("09:30"), end: at("11:30") }, busy);
    expect(conflicts.map((conflict) => conflict.kind)).toEqual(["overlap", "overlap"]);
  });

  it("reports buffer violations from the candidate's own buffers", () => {
    const busy = [booking("09:00", "10:00")];
    const conflicts = findConflicts(
      { start: at("10:00"), end: at("10:30"), bufferBefore: 15 },
      busy,
    );
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]?.kind).toBe("buffer");
  });

  it("reports buffer violations from existing bookings' buffers", () => {
    const busy = [booking("09:00", "10:00", { bufferAfter: 10 })];
    expect(findConflicts({ start: at("10:05"), end: at("10:30") }, busy)[0]?.kind).toBe("buffer");
    expect(findConflicts({ start: at("10:10"), end: at("10:30") }, busy)).toEqual([]);
  });

  it("does not apply buffers to external calendar events", () => {
    const busy: BusyBlock[] = [
      { source: "google", start: at("09:00"), end: at("10:00"), bufferAfter: 30 },
    ];
    expect(findConflicts({ start: at("10:00"), end: at("10:30") }, busy)).toEqual([]);
    expect(
      findConflicts({ start: at("10:00"), end: at("10:30"), bufferBefore: 5 }, busy)[0]?.kind,
    ).toBe("buffer");
  });

  it("ignores excluded ids so a booking can be rescheduled onto overlapping time", () => {
    const existing = booking("09:00", "10:00");
    expect(
      findConflicts({ start: at("09:30"), end: at("10:30") }, [existing], {
        excludeIds: [existing.id ?? ""],
      }),
    ).toEqual([]);
  });

  it("sorts conflicts chronologically and exposes a boolean helper", () => {
    const busy = [booking("11:00", "12:00"), booking("09:00", "10:00")];
    const conflicts = findConflicts({ start: at("08:00"), end: at("13:00") }, busy);
    expect(conflicts.map((conflict) => conflict.block.start)).toEqual([at("09:00"), at("11:00")]);
    expect(hasConflict({ start: at("12:00"), end: at("12:00") + 30 * minute }, busy)).toBe(false);
  });
});
