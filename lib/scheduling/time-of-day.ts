export type TimeOfDay = "morning" | "afternoon" | "evening";

export const timeOfDayWindows: Record<TimeOfDay, { start: number; end: number }> = {
  morning: { start: 8 * 60, end: 12 * 60 },
  afternoon: { start: 12 * 60, end: 17 * 60 },
  evening: { start: 17 * 60, end: 20 * 60 },
};

export const timeOfDayLabels: Record<TimeOfDay, string> = {
  morning: "Rano",
  afternoon: "Po południu",
  evening: "Wieczorem",
};

export function windowsForTimesOfDay(
  times: TimeOfDay[],
): Array<{ start: number; end: number; weight: number }> {
  return times.map((time) => ({ ...timeOfDayWindows[time], weight: 1 }));
}

export function timesOfDayFromWindows(windows: Array<{ start: number; end: number }>): TimeOfDay[] {
  return (Object.keys(timeOfDayWindows) as TimeOfDay[]).filter((time) =>
    windows.some(
      (window) =>
        window.start === timeOfDayWindows[time].start && window.end === timeOfDayWindows[time].end,
    ),
  );
}
