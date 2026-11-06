import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { pl } from "date-fns/locale";

function inZone(date: Date, timeZone: string): TZDate {
  return new TZDate(date.getTime(), timeZone);
}

export function formatDate(date: Date, timeZone: string): string {
  return format(inZone(date, timeZone), "EEE, d MMM yyyy", { locale: pl });
}

export function formatDateLong(date: Date, timeZone: string): string {
  return format(inZone(date, timeZone), "EEEE, d MMMM yyyy", { locale: pl });
}

export function formatTime(date: Date, timeZone: string): string {
  return format(inZone(date, timeZone), "HH:mm");
}

export function formatDateTime(date: Date, timeZone: string): string {
  return `${formatDate(date, timeZone)}, ${formatTime(date, timeZone)}`;
}

export function formatTimeRange(start: Date, end: Date, timeZone: string): string {
  return `${formatTime(start, timeZone)}–${formatTime(end, timeZone)}`;
}

export function isoDateInZone(date: Date, timeZone: string): string {
  return format(inZone(date, timeZone), "yyyy-MM-dd");
}

export function todayInZone(timeZone: string): string {
  return isoDateInZone(new Date(), timeZone);
}

function parseIsoDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1, 12));
}

export function formatIsoDate(value: string): string {
  return format(inZone(parseIsoDate(value), "UTC"), "EEE, d MMM yyyy", { locale: pl });
}

export function formatRelativeDateTime(
  date: Date,
  timeZone: string,
  now: Date = new Date(),
): string {
  const day = isoDateInZone(date, timeZone);
  const today = isoDateInZone(now, timeZone);
  const time = formatTime(date, timeZone);
  if (day === today) return `Dziś, ${time}`;
  if (day === addDaysToIsoDate(today, 1)) return `Jutro, ${time}`;
  if (day === addDaysToIsoDate(today, -1)) return `Wczoraj, ${time}`;
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  const label = format(inZone(date, timeZone), sameYear ? "EEE, d MMM" : "EEE, d MMM yyyy", {
    locale: pl,
  });
  return `${label.charAt(0).toUpperCase()}${label.slice(1)}, ${time}`;
}

export function formatDateTile(
  date: Date,
  timeZone: string,
): { weekday: string; day: string; month: string } {
  const zoned = inZone(date, timeZone);
  return {
    weekday: format(zoned, "EEE", { locale: pl }).toUpperCase(),
    day: format(zoned, "d"),
    month: format(zoned, "LLL", { locale: pl }).toUpperCase(),
  };
}

export function formatStartsIn(start: Date, end: Date, now: Date, timeZone: string): string {
  if (start <= now && now < end) return "Trwa teraz";
  const minutes = Math.max(0, Math.round((start.getTime() - now.getTime()) / 60_000));
  if (minutes < 60) return `Następne za ${minutes} min`;
  if (minutes < 24 * 60) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return `Następne za ${hours} godz.${rest > 0 ? ` ${rest} min` : ""}`;
  }
  return `Następne: ${formatRelativeDateTime(start, timeZone, now)}`;
}

export function formatTimeAgo(date: Date, timeZone: string, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.round((now.getTime() - date.getTime()) / 60_000));
  if (minutes < 1) return "przed chwilą";
  if (minutes < 60) return `${minutes} min temu`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} godz. temu`;
  return formatDateTime(date, timeZone);
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return parseIsoDate(value).toISOString().slice(0, 10) === value;
}

export function addDaysToIsoDate(value: string, days: number): string {
  const date = parseIsoDate(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function isoWeekdayOf(value: string): number {
  const day = parseIsoDate(value).getUTCDay();
  return day === 0 ? 7 : day;
}

export function zonedDateTime(date: string, minuteOfDay: number, timeZone: string): Date | null {
  const [year, month, day] = date.split("-").map(Number);
  const hours = Math.floor(minuteOfDay / 60);
  const minutes = minuteOfDay % 60;
  const zoned = new TZDate(year ?? 1970, (month ?? 1) - 1, day ?? 1, hours, minutes, timeZone);
  if (zoned.getHours() !== hours || zoned.getMinutes() !== minutes) return null;
  return new Date(zoned.getTime());
}

export function dayStartInZone(value: string, timeZone: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(new TZDate(year ?? 1970, (month ?? 1) - 1, day ?? 1, 0, 0, timeZone).getTime());
}

export function formatIsoMonthYear(value: string): string {
  const label = format(inZone(parseIsoDate(value), "UTC"), "LLLL yyyy", { locale: pl });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatIsoDayLong(value: string): string {
  const label = format(inZone(parseIsoDate(value), "UTC"), "EEEE, d MMMM", { locale: pl });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function formatIsoWeekdayShort(value: string): string {
  return format(inZone(parseIsoDate(value), "UTC"), "EEE", { locale: pl }).toUpperCase();
}

export function formatIsoDayNumber(value: string): string {
  return String(parseIsoDate(value).getUTCDate());
}

export function formatIsoDateRange(start: string, end: string): string {
  const from = inZone(parseIsoDate(start), "UTC");
  const to = inZone(parseIsoDate(end), "UTC");
  if (start === end) return format(from, "d MMMM yyyy", { locale: pl });
  if (from.getFullYear() !== to.getFullYear()) {
    return `${format(from, "d MMMM yyyy", { locale: pl })} – ${format(to, "d MMMM yyyy", { locale: pl })}`;
  }
  if (from.getMonth() !== to.getMonth()) {
    return `${format(from, "d MMMM", { locale: pl })} – ${format(to, "d MMMM yyyy", { locale: pl })}`;
  }
  return `${format(from, "d")}–${format(to, "d MMMM yyyy", { locale: pl })}`;
}
