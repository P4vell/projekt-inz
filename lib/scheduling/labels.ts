const weekdayNominative = [
  "poniedziałek",
  "wtorek",
  "środa",
  "czwartek",
  "piątek",
  "sobota",
  "niedziela",
];
const weekdayLocative = [
  "w poniedziałek",
  "we wtorek",
  "w środę",
  "w czwartek",
  "w piątek",
  "w sobotę",
  "w niedzielę",
];
const weekdayGenitive = [
  "poniedziałku",
  "wtorku",
  "środy",
  "czwartku",
  "piątku",
  "soboty",
  "niedzieli",
];

const weekdayAccusative = [
  "poniedziałek",
  "wtorek",
  "środę",
  "czwartek",
  "piątek",
  "sobotę",
  "niedzielę",
];

export function toWeekday(isoWeekday: number): string {
  return weekdayAccusative[isoWeekday - 1] ?? "";
}

export function weekdayName(isoWeekday: number): string {
  return weekdayNominative[isoWeekday - 1] ?? "";
}

export function onWeekday(isoWeekday: number): string {
  return weekdayLocative[isoWeekday - 1] ?? "";
}

export function ofWeekday(isoWeekday: number): string {
  return weekdayGenitive[isoWeekday - 1] ?? "";
}

export function formatMinutes(minutes: number): string {
  const rounded = Math.round(minutes);
  if (rounded < 60) return `${rounded} min`;
  const hours = Math.round((rounded / 60) * 2) / 2;
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1).replace(".", ",")} h`;
}

export function meetingsCount(count: number): string {
  if (count === 1) return "1 spotkanie";
  const lastTwo = count % 100;
  const last = count % 10;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} spotkania`;
  return `${count} spotkań`;
}
