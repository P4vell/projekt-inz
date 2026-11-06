export const minutesPerDay = 24 * 60;

export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(minutesPerDay, Math.round(minutes)));
  const hours = Math.floor(clamped / 60);
  const rest = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export function timeToMinutes(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59 || hours > 24 || (hours === 24 && minutes !== 0)) return null;
  return hours * 60 + minutes;
}

export function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.round(totalMinutes % 60);
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return `${hours} h`;
  return `${hours} h ${minutes} min`;
}

export const weekdayNames = [
  "Poniedziałek",
  "Wtorek",
  "Środa",
  "Czwartek",
  "Piątek",
  "Sobota",
  "Niedziela",
] as const;

export const weekdayShortNames = ["Pon.", "Wt.", "Śr.", "Czw.", "Pt.", "Sob.", "Niedz."] as const;

export function weekdayName(isoWeekday: number): string {
  return weekdayNames[isoWeekday - 1] ?? "";
}

export function weekdayShortName(isoWeekday: number): string {
  return weekdayShortNames[isoWeekday - 1] ?? "";
}
