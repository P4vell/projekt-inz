import { describe, expect, it } from "vitest";
import {
  expandInterval,
  intersectIntervals,
  mergeIntervals,
  overlaps,
  subtractIntervals,
  totalDuration,
} from "./intervals";

const i = (start: number, end: number) => ({ start, end });

describe("overlaps", () => {
  it("treats intervals as half-open", () => {
    expect(overlaps(i(0, 10), i(10, 20))).toBe(false);
    expect(overlaps(i(10, 20), i(0, 10))).toBe(false);
    expect(overlaps(i(0, 10), i(9, 20))).toBe(true);
    expect(overlaps(i(0, 30), i(10, 20))).toBe(true);
  });

  it("ignores empty intervals", () => {
    expect(overlaps(i(5, 5), i(0, 10))).toBe(false);
  });
});

describe("mergeIntervals", () => {
  it("merges overlapping and touching intervals and sorts the result", () => {
    expect(mergeIntervals([i(20, 30), i(0, 10), i(10, 15), i(25, 40), i(50, 50)])).toEqual([
      i(0, 15),
      i(20, 40),
    ]);
  });

  it("does not mutate the input", () => {
    const input = [i(5, 6), i(1, 2)];
    mergeIntervals(input);
    expect(input).toEqual([i(5, 6), i(1, 2)]);
  });
});

describe("subtractIntervals", () => {
  it("removes busy time from free windows", () => {
    expect(subtractIntervals([i(0, 100)], [i(10, 20), i(15, 30), i(90, 120)])).toEqual([
      i(0, 10),
      i(30, 90),
    ]);
  });

  it("keeps windows untouched by busy time and drops fully covered ones", () => {
    expect(subtractIntervals([i(0, 10), i(20, 30)], [i(20, 30)])).toEqual([i(0, 10)]);
    expect(subtractIntervals([i(0, 10)], [])).toEqual([i(0, 10)]);
  });
});

describe("intersectIntervals", () => {
  it("returns the common parts", () => {
    expect(intersectIntervals([i(0, 10), i(20, 30)], [i(5, 25)])).toEqual([i(5, 10), i(20, 25)]);
    expect(intersectIntervals([i(0, 10)], [i(10, 20)])).toEqual([]);
  });
});

describe("helpers", () => {
  it("expands by buffers given in minutes and sums durations of merged time", () => {
    const minute = 60_000;
    expect(expandInterval(i(100 * minute, 200 * minute), 10, 20)).toEqual(
      i(90 * minute, 220 * minute),
    );
    expect(totalDuration([i(0, 10), i(5, 20), i(30, 40)])).toBe(30);
  });
});
