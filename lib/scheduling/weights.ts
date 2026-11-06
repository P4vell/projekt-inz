export type SlotFactor = "preference" | "buffer" | "grouping" | "load" | "focus" | "proximity";
export type ScheduleFactor = "focus" | "buffers" | "fragmentation" | "overload";

export type SlotWeights = Readonly<Record<SlotFactor, number>>;
export type ScheduleWeights = Readonly<Record<ScheduleFactor, number>>;

export const smartConfig = {
  slot: {
    weights: {
      preference: 0.25,
      buffer: 0.2,
      grouping: 0.15,
      load: 0.15,
      focus: 0.15,
      proximity: 0.1,
    } satisfies SlotWeights,
    alternativeWeights: {
      preference: 0.15,
      buffer: 0.15,
      grouping: 0.1,
      load: 0.1,
      focus: 0.1,
      proximity: 0.4,
    } satisfies SlotWeights,
    proximityHorizonDays: 14,
    alternativeHorizonDays: 3,
    alternativePool: 6,
    groupingGapMinutes: 30,
    isolationMinutes: 180,
    emptyDayGrouping: 0.5,
    noFocusBaseline: 0.6,
    focusWindowPenalty: 0.6,
  },
  schedule: {
    weights: {
      focus: 0.3,
      buffers: 0.25,
      fragmentation: 0.25,
      overload: 0.2,
    } satisfies ScheduleWeights,
    unprotectedFocus: 0.7,
    absenceMinutes: 8 * 60,
  },
  heatmap: { startHour: 8, endHour: 20, bucketHours: 2, levels: 4 },
  recommendations: { max: 4, minGain: 1, rescheduleCandidates: 40 },
} as const;

export const scoreLabels: Record<ScheduleFactor, string> = {
  focus: "Czas skupienia",
  buffers: "Bufory",
  fragmentation: "Fragmentacja",
  overload: "Przeciążenie",
};
