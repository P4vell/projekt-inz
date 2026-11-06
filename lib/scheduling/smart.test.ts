import { describe, expect, it } from "vitest";
import { type BusyBlock } from "./conflicts";
import { type SmartPreferences } from "./day-model";
import { generateRecommendations, type MeetingMeta } from "./recommendations";
import { meetingHeatmap, scoreSchedule } from "./schedule-score";
import { rankSlots, scoreSlot, type ScoringContext } from "./scoring";
import { type AvailabilityInput } from "./slots";

const timeZone = "Europe/Warsaw";
const now = new Date("2030-03-03T12:00:00Z");
const week = [
  "2030-03-04",
  "2030-03-05",
  "2030-03-06",
  "2030-03-07",
  "2030-03-08",
  "2030-03-09",
  "2030-03-10",
];

const availability: AvailabilityInput = {
  timeZone,
  weekly: [1, 2, 3, 4, 5].map((weekday) => ({ weekday, startMinute: 9 * 60, endMinute: 17 * 60 })),
  overrides: [],
};

const preferences: SmartPreferences = {
  preferredWindows: [{ start: 8 * 60, end: 12 * 60, weight: 1 }],
  maxMeetingsPerDay: 4,
  minBufferMinutes: 15,
  groupMeetings: true,
  protectFocusBlocks: true,
  focusMinMinutes: 120,
  focusPreferredStartMinute: 13 * 60,
  focusPreferredEndMinute: 16 * 60,
  avoidWeekdays: [],
};

function local(date: string, time: string): Date {
  const offset = "+01:00";
  return new Date(`${date}T${time}:00${offset}`);
}

function slot(date: string, time: string, minutes = 30) {
  const start = local(date, time);
  return { start, end: new Date(start.getTime() + minutes * 60_000) };
}

function meeting(id: string, date: string, time: string, minutes = 60): BusyBlock {
  const { start, end } = slot(date, time, minutes);
  return { id, source: "booking", start: start.getTime(), end: end.getTime() };
}

function context(busy: BusyBlock[] = [], overrides: Partial<ScoringContext> = {}): ScoringContext {
  return { timeZone, availability, busy, preferences, now, ...overrides };
}

describe("scoreSlot", () => {
  it("rewards preferred windows and explains the score in Polish", () => {
    const morning = scoreSlot(slot("2030-03-05", "10:00"), context());
    const evening = scoreSlot(slot("2030-03-05", "16:00"), context());
    expect(morning.score).toBeGreaterThan(evening.score);
    expect(morning.factors.preference).toBe(1);
    expect(morning.reasons.map((reason) => reason.text)).toContain(
      "W preferowanych godzinach (rano)",
    );
    expect(evening.reasons).toContainEqual({
      text: "Poza preferowanymi godzinami",
      positive: false,
    });
  });

  it("penalizes avoided weekdays and exceeding the daily limit", () => {
    const avoided = scoreSlot(
      slot("2030-03-06", "10:00"),
      context([], { preferences: { ...preferences, avoidWeekdays: [3] } }),
    );
    expect(avoided.factors.preference).toBe(0);
    expect(avoided.reasons).toContainEqual({
      text: "Wolisz unikać spotkań w środę",
      positive: false,
    });

    const busy = ["09:00", "11:00", "13:00", "15:00"].map((time, index) =>
      meeting(`m${index}`, "2030-03-05", time, 30),
    );
    const overloaded = scoreSlot(slot("2030-03-05", "16:00"), context(busy));
    expect(overloaded.factors.load).toBe(0);
  });

  it("prefers slots that keep meetings grouped and focus time intact", () => {
    const busy = [meeting("m1", "2030-03-05", "09:00")];
    const adjacent = scoreSlot(slot("2030-03-05", "10:15"), context(busy));
    const isolated = scoreSlot(slot("2030-03-05", "13:00"), context(busy));
    expect(adjacent.factors.grouping).toBe(1);
    expect(adjacent.factors.focus).toBeGreaterThan(isolated.factors.focus);
    expect(adjacent.score).toBeGreaterThan(isolated.score);
    expect(adjacent.reasons.map((reason) => reason.text)).toContain(
      "Łączy się z innymi spotkaniami w jeden blok",
    );

    const tooClose = scoreSlot(slot("2030-03-05", "10:05"), context(busy));
    expect(tooClose.factors.buffer).toBeLessThan(1);
  });

  it("ranks deterministically and supports proximity around a target", () => {
    const slots = ["09:00", "10:00", "11:00", "14:00", "15:00"].map((time) =>
      slot("2030-03-05", time),
    );
    const first = rankSlots(slots, context(), { count: 3 });
    const second = rankSlots(slots, context(), { count: 3 });
    expect(first.map((item) => item.start.toISOString())).toEqual(
      second.map((item) => item.start.toISOString()),
    );
    expect(first).toHaveLength(3);
    expect(first[0]!.score).toBeGreaterThanOrEqual(first[2]!.score);

    const target = local("2030-03-05", "15:00");
    const candidates = [
      slot("2030-03-05", "14:00"),
      slot("2030-03-05", "16:00"),
      ...["09:00", "09:30", "10:00", "10:30", "11:00"].map((time) => slot("2030-03-08", time)),
    ];
    const around = rankSlots(candidates, context([], { mode: "around", reference: target }), {
      count: 2,
      exclude: target,
    });
    expect(around.map((item) => item.start.toISOString()).sort()).toEqual([
      local("2030-03-05", "14:00").toISOString(),
      local("2030-03-05", "16:00").toISOString(),
    ]);
  });
});

describe("scoreSchedule", () => {
  it("scores an empty week with unprotected focus time", () => {
    const result = scoreSchedule({ timeZone, availability, busy: [], preferences, dates: week });
    expect(result.breakdown.find((item) => item.factor === "focus")?.value).toBe(70);
    expect(result.score).toBe(91);
    expect(result.insight).toContain("czas skupienia");
  });

  it("detects missing buffers, fragmentation and overload", () => {
    const busy = [
      meeting("a", "2030-03-06", "09:00"),
      meeting("b", "2030-03-06", "10:00"),
      meeting("c", "2030-03-06", "11:45"),
      meeting("d", "2030-03-06", "14:00"),
      meeting("e", "2030-03-06", "16:00", 30),
    ];
    const result = scoreSchedule({ timeZone, availability, busy, preferences, dates: week });
    const wednesday = result.days.find((day) => day.date === "2030-03-06");
    expect(wednesday?.bufferViolations).toBe(1);
    expect(wednesday?.overloaded).toBe(true);
    expect(wednesday?.fragmentedMinutes).toBe(45 + 75 + 60);
    expect(result.score).toBeLessThan(91);
  });

  it("builds a heatmap with load levels per bucket", () => {
    const heatmap = meetingHeatmap({
      timeZone,
      availability,
      busy: [meeting("a", "2030-03-04", "08:00", 120), meeting("b", "2030-03-04", "10:00", 30)],
      preferences,
      dates: week,
    });
    expect(heatmap.buckets.map((bucket) => bucket.label)).toEqual([
      "08–10",
      "10–12",
      "12–14",
      "14–16",
      "16–18",
      "18–20",
    ]);
    expect(heatmap.rows[0]?.cells.slice(0, 3)).toEqual([
      { minutes: 120, level: 4 },
      { minutes: 30, level: 1 },
      { minutes: 0, level: 0 },
    ]);
  });
});

describe("generateRecommendations", () => {
  const base = {
    timeZone,
    availability,
    preferences,
    dates: week,
    weekStart: week[0]!,
    now,
    eventTypes: [{ id: "et", bufferAfterMinutes: 0, maxBookingsPerDay: null, isActive: true }],
  };

  function meta(block: BusyBlock, createdBy: "host" | "invitee" = "host"): MeetingMeta {
    return {
      id: block.id ?? "",
      title: "Konsultacja",
      eventTypeId: "et",
      createdBy,
      status: "confirmed",
      start: block.start,
      end: block.end,
      bufferBefore: 0,
      bufferAfter: 0,
    };
  }

  it("proposes focus blocks only when Google can store them", () => {
    const withGoogle = generateRecommendations({
      ...base,
      busy: [],
      meetings: [],
      canCreateFocusBlocks: true,
    });
    expect(withGoogle.filter((draft) => draft.kind === "focus_block")).toHaveLength(2);
    const first = withGoogle[0];
    expect(first?.payload).toMatchObject({ type: "focus_block", date: "2030-03-04" });
    expect(first && first.scoreAfter).toBeGreaterThan(first?.scoreBefore ?? 100);

    const withoutGoogle = generateRecommendations({
      ...base,
      busy: [],
      meetings: [],
      canCreateFocusBlocks: false,
    });
    expect(withoutGoogle).toEqual([]);
  });

  it("suggests buffers, daily limits and moving fragmenting meetings", () => {
    const busy = [
      meeting("a", "2030-03-06", "09:00"),
      meeting("b", "2030-03-06", "10:00"),
      meeting("c", "2030-03-06", "11:45"),
      meeting("d", "2030-03-06", "14:00"),
      meeting("e", "2030-03-06", "16:00", 30),
    ];
    const drafts = generateRecommendations({
      ...base,
      busy,
      meetings: busy.map((block) => meta(block)),
      canCreateFocusBlocks: false,
    });
    const kinds = drafts.map((draft) => draft.kind);
    expect(kinds).toContain("add_buffer");
    expect(kinds).toContain("limit_day");
    expect(kinds).toContain("reschedule_meeting");
    for (const draft of drafts) expect(draft.scoreAfter).toBeGreaterThan(draft.scoreBefore);
    const move = drafts.find((draft) => draft.kind === "reschedule_meeting");
    expect(move?.title).toMatch(/^Przenieś „Konsultacja” na /);
    expect(new Set(drafts.map((draft) => draft.fingerprint)).size).toBe(drafts.length);
  });
});
