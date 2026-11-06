import { addDaysToIsoDate, isoWeekdayOf } from "./format";

export function isIsoMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function shiftMonth(month: string, delta: number): string {
  const [year = 1970, monthIndex = 1] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthIndex - 1 + delta, 1)).toISOString().slice(0, 7);
}

export function startOfIsoWeek(date: string): string {
  return addDaysToIsoDate(date, 1 - isoWeekdayOf(date));
}

export function weekDates(date: string): string[] {
  const start = startOfIsoWeek(date);
  return Array.from({ length: 7 }, (_, index) => addDaysToIsoDate(start, index));
}

export function monthGrid(month: string): string[][] {
  const nextMonthFirst = `${shiftMonth(month, 1)}-01`;
  const weeks: string[][] = [];
  for (
    let cursor = startOfIsoWeek(`${month}-01`);
    cursor < nextMonthFirst;
    cursor = addDaysToIsoDate(cursor, 7)
  ) {
    weeks.push(weekDates(cursor));
  }
  return weeks;
}
