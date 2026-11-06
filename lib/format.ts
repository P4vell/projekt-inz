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
