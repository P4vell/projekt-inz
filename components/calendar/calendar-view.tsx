"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";
import {
  BookingDialog,
  type BookingDraft,
  type EventTypeOption,
} from "@/components/bookings/booking-dialog";
import { emptyDraft } from "@/components/bookings/new-booking-button";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { shiftMonth } from "@/lib/calendar-grid";
import { type CalendarDay, type CalendarItemKind, type DaySegment } from "@/lib/calendar-layout";
import { cn } from "@/lib/cn";
import {
  addDaysToIsoDate,
  formatIsoDateRange,
  formatIsoDayLong,
  formatIsoDayNumber,
  formatIsoMonthYear,
  formatIsoWeekdayShort,
  zonedDateTime,
} from "@/lib/format";

export type CalendarViewMode = "day" | "week" | "month";

const hourHeight = 48;
const maxMonthChips = 3;

const viewLabels: Record<CalendarViewMode, string> = {
  day: "Dzień",
  week: "Tydzień",
  month: "Miesiąc",
};

const kindClasses: Record<CalendarItemKind, string> = {
  booking: "border-l-3 border-primary-600 bg-primary-100 text-primary-700",
  pending: "border border-dashed border-primary-400 bg-primary-50 text-primary-700",
  busy: "busy-stripes text-slate-600",
  focus: "border-l-3 border-warning bg-warning-bg text-warning",
  suggested: "border border-dashed border-teal-500 bg-teal-50 text-teal-700",
};

const legend: Array<{ kind: CalendarItemKind; label: string }> = [
  { kind: "booking", label: "Spotkanie Slotly" },
  { kind: "pending", label: "Oczekuje na potwierdzenie" },
  { kind: "busy", label: "Zajęty w Google" },
  { kind: "focus", label: "Czas skupienia" },
  { kind: "suggested", label: "Polecany termin" },
];

function calendarHref(view: CalendarViewMode, date: string, booking?: string): string {
  const params = new URLSearchParams({ view, date });
  if (booking) params.set("booking", booking);
  return `/app/calendar?${params.toString()}`;
}

function shiftDate(view: CalendarViewMode, date: string, delta: number): string {
  if (view === "day") return addDaysToIsoDate(date, delta);
  if (view === "week") return addDaysToIsoDate(date, delta * 7);
  return `${shiftMonth(date.slice(0, 7), delta)}-01`;
}

function minuteLabel(minute: number): string {
  const hours = Math.floor(minute / 60) % 24;
  return `${String(hours).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

function segmentTime(segment: DaySegment): string {
  return `${minuteLabel(segment.startMinute)}–${segment.endMinute >= 1440 ? "24:00" : minuteLabel(segment.endMinute)}`;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

function SegmentBlock({
  segment,
  hours,
  onOpen,
  onCreate,
}: {
  segment: DaySegment;
  hours: { start: number; end: number };
  onOpen: (bookingId: string) => void;
  onCreate: (date: string, minute: number) => void;
}) {
  const top = ((segment.startMinute - hours.start * 60) / 60) * hourHeight;
  const height = Math.max(18, ((segment.endMinute - segment.startMinute) / 60) * hourHeight - 2);
  const width = 100 / segment.lanes;
  const style = {
    top,
    height,
    left: `calc(${segment.lane * width}% + 3px)`,
    width: `calc(${width}% - 6px)`,
  };
  const content = (
    <>
      <span className="flex items-center gap-1 text-2xs font-semibold tabular-nums">
        {segment.kind === "suggested" && <Icon name="sparkles" size={12} />}
        {segmentTime(segment)}
      </span>
      <strong className="block truncate text-2xs text-text">{segment.title}</strong>
      {segment.meta && height > 44 && (
        <small className="block truncate text-2xs text-text-muted">{segment.meta}</small>
      )}
    </>
  );
  const className = cn(
    "absolute z-10 overflow-hidden rounded-sm px-1.5 py-1 text-left",
    kindClasses[segment.kind],
  );
  if (segment.kind === "suggested") {
    return (
      <button
        type="button"
        style={style}
        className={cn(className, "hover:shadow-md")}
        onClick={(event) => {
          event.stopPropagation();
          onCreate(segment.date, segment.startMinute);
        }}
        aria-label={`Polecany termin ${segmentTime(segment)} — utwórz spotkanie`}
      >
        {content}
      </button>
    );
  }
  if (segment.bookingId) {
    const bookingId = segment.bookingId;
    return (
      <button
        type="button"
        style={style}
        className={cn(className, "hover:shadow-md")}
        onClick={(event) => {
          event.stopPropagation();
          onOpen(bookingId);
        }}
        aria-label={`${segment.title}, ${segmentTime(segment)}${segment.meta ? `, ${segment.meta}` : ""}`}
      >
        {content}
      </button>
    );
  }
  return (
    <div style={style} className={className}>
      {content}
    </div>
  );
}

function AllDayChip({ segment, onOpen }: { segment: DaySegment; onOpen: (id: string) => void }) {
  const className = cn(
    "block w-full truncate rounded-sm px-1.5 py-0.5 text-left text-2xs",
    kindClasses[segment.kind],
  );
  if (segment.bookingId) {
    const bookingId = segment.bookingId;
    return (
      <button type="button" className={className} onClick={() => onOpen(bookingId)}>
        {segment.title}
      </button>
    );
  }
  return <span className={className}>{segment.title}</span>;
}

export function TimeGrid({
  dates,
  days,
  hours,
  today,
  nowMinute,
  onOpen,
  onCreate,
  showDayLinks,
}: {
  dates: string[];
  days: Record<string, CalendarDay>;
  hours: { start: number; end: number };
  today: string;
  nowMinute: number;
  onOpen: (bookingId: string) => void;
  onCreate: (date: string, minute: number) => void;
  showDayLinks: boolean;
}) {
  const hourList = Array.from(
    { length: hours.end - hours.start },
    (_, index) => hours.start + index,
  );
  const columns = { gridTemplateColumns: `56px repeat(${dates.length}, minmax(0, 1fr))` };
  const hasAllDay = dates.some((date) => (days[date]?.allDay.length ?? 0) > 0);
  const nowTop = ((nowMinute - hours.start * 60) / 60) * hourHeight;
  const nowVisible = nowMinute >= hours.start * 60 && nowMinute <= hours.end * 60;

  function handleColumnClick(event: MouseEvent<HTMLDivElement>, date: string) {
    const rect = event.currentTarget.getBoundingClientRect();
    const offset = ((event.clientY - rect.top) / hourHeight) * 60;
    const minute = Math.floor((hours.start * 60 + offset) / 30) * 30;
    onCreate(date, Math.min(minute, 23 * 60 + 30));
  }

  return (
    <div className="overflow-x-auto">
      <div className={cn(dates.length > 1 && "min-w-180")}>
        <div className="grid border-b border-border" style={columns}>
          <span aria-hidden className="self-end px-2 pb-2 text-2xs text-text-muted" />
          {dates.map((date) => {
            const isToday = date === today;
            const label = (
              <>
                <span className="text-2xs font-semibold text-text-muted">
                  {formatIsoWeekdayShort(date)}
                </span>
                <strong
                  className={cn(
                    "grid size-8 place-items-center rounded-full text-md",
                    isToday && "bg-primary-600 text-white",
                  )}
                >
                  {formatIsoDayNumber(date)}
                </strong>
              </>
            );
            return (
              <div
                key={date}
                className="grid justify-items-center gap-0.5 border-l border-border py-2"
              >
                {showDayLinks ? (
                  <Link
                    href={calendarHref("day", date)}
                    aria-label={formatIsoDayLong(date)}
                    aria-current={isToday ? "date" : undefined}
                    className="grid justify-items-center gap-0.5 rounded-md px-2 hover:bg-subtle"
                  >
                    {label}
                  </Link>
                ) : (
                  <span
                    className="grid justify-items-center gap-0.5"
                    aria-current={isToday ? "date" : undefined}
                  >
                    {label}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {hasAllDay && (
          <div className="grid border-b border-border" style={columns}>
            <span className="px-2 py-1.5 text-2xs text-text-muted">Cały dzień</span>
            {dates.map((date) => (
              <div key={date} className="grid gap-1 border-l border-border p-1">
                {days[date]?.allDay.map((segment) => (
                  <AllDayChip key={segment.id} segment={segment} onOpen={onOpen} />
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="grid" style={columns}>
          <div aria-hidden>
            {hourList.map((hour) => (
              <span
                key={hour}
                className="block -translate-y-2 pr-2 text-right text-2xs text-text-muted tabular-nums"
                style={{ height: hourHeight }}
              >
                {hour === hours.start ? "" : minuteLabel(hour * 60)}
              </span>
            ))}
          </div>
          {dates.map((date) => {
            const day = days[date];
            return (
              <div
                key={date}
                role="presentation"
                className="relative cursor-copy border-l border-border hour-lines [--hour-height:48px]"
                style={{ height: hourList.length * hourHeight }}
                onClick={(event) => handleColumnClick(event, date)}
              >
                {day?.timed.map((segment) => (
                  <SegmentBlock
                    key={`${segment.id}:${date}`}
                    segment={segment}
                    hours={hours}
                    onOpen={onOpen}
                    onCreate={onCreate}
                  />
                ))}
                {date === today && nowVisible && (
                  <div
                    className="pointer-events-none absolute inset-x-0 z-20 border-t border-error"
                    style={{ top: nowTop }}
                  >
                    <span className="absolute -top-1 -left-1 size-2 rounded-full bg-error" />
                    <span className="sr-only">Teraz, {minuteLabel(nowMinute)}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function MonthGrid({
  weeks,
  month,
  days,
  today,
  onOpen,
}: {
  weeks: string[][];
  month: string;
  days: Record<string, CalendarDay>;
  today: string;
  onOpen: (bookingId: string) => void;
}) {
  const headers = weeks[0] ?? [];
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-150 table-fixed border-collapse">
        <thead>
          <tr>
            {headers.map((date) => (
              <th
                key={date}
                scope="col"
                className="border-b border-border py-2 text-2xs font-semibold text-text-muted"
              >
                {formatIsoWeekdayShort(date)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((date) => {
                const day = days[date];
                const segments = [...(day?.allDay ?? []), ...(day?.timed ?? [])].sort(
                  (a, b) => a.startMinute - b.startMinute,
                );
                const hidden = segments.length - maxMonthChips;
                const inMonth = date.startsWith(month);
                const isToday = date === today;
                return (
                  <td
                    key={date}
                    className={cn(
                      "h-28 border-r border-b border-border p-1.5 align-top last:border-r-0",
                      !inMonth && "bg-slate-25",
                    )}
                  >
                    <Link
                      href={calendarHref("day", date)}
                      aria-label={formatIsoDayLong(date)}
                      aria-current={isToday ? "date" : undefined}
                      className={cn(
                        "mb-1 grid size-6 place-items-center rounded-full text-xs hover:bg-subtle",
                        isToday && "bg-primary-600 font-semibold text-white hover:bg-primary-700",
                        !inMonth && !isToday && "text-text-muted",
                      )}
                    >
                      {formatIsoDayNumber(date)}
                    </Link>
                    <ul className="grid gap-0.5">
                      {segments.slice(0, maxMonthChips).map((segment) => {
                        const label = `${segment.startMinute === 0 && segment.endMinute >= 1440 ? "" : `${minuteLabel(segment.startMinute)} `}${segment.title}`;
                        const className = cn(
                          "block w-full truncate rounded-sm px-1.5 py-0.5 text-left text-2xs",
                          kindClasses[segment.kind],
                        );
                        return (
                          <li key={segment.id}>
                            {segment.bookingId ? (
                              <button
                                type="button"
                                className={className}
                                onClick={() => segment.bookingId && onOpen(segment.bookingId)}
                              >
                                {label}
                              </button>
                            ) : (
                              <span className={className}>{label}</span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    {hidden > 0 && (
                      <Link
                        href={calendarHref("day", date)}
                        className="mt-0.5 block px-1.5 text-2xs font-semibold text-primary-600 hover:underline"
                      >
                        +{hidden} więcej
                      </Link>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function CalendarLegend({
  kinds,
  hint,
}: {
  kinds: readonly CalendarItemKind[];
  hint?: string;
}) {
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2 text-2xs text-text-secondary">
      {legend
        .filter((entry) => kinds.includes(entry.kind))
        .map((entry) => (
          <span key={entry.kind} className="flex items-center gap-1.5">
            <i
              aria-hidden
              className={cn("inline-block size-2.5 rounded-sm", kindClasses[entry.kind])}
            />
            {entry.label}
          </span>
        ))}
      {hint && <span className="text-text-muted">{hint}</span>}
    </div>
  );
}

export function CalendarView({
  view,
  date,
  today,
  dates,
  weeks,
  days,
  hours,
  nowMinute,
  timeZone,
  zoneLabel,
  eventTypes,
}: {
  view: CalendarViewMode;
  date: string;
  today: string;
  dates: string[];
  weeks: string[][];
  days: Record<string, CalendarDay>;
  hours: { start: number; end: number };
  nowMinute: number;
  timeZone: string;
  zoneLabel: string;
  eventTypes: EventTypeOption[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const prevHref = calendarHref(view, shiftDate(view, date, -1));
  const nextHref = calendarHref(view, shiftDate(view, date, 1));
  const todayHref = calendarHref(view, today);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target) || document.querySelector("dialog[open]")) return;
      const targets: Record<string, string> = {
        ArrowLeft: prevHref,
        ArrowRight: nextHref,
        t: todayHref,
        d: calendarHref("day", date),
        w: calendarHref("week", date),
        m: calendarHref("month", date),
      };
      const href = targets[event.key.length === 1 ? event.key.toLowerCase() : event.key];
      if (!href) return;
      event.preventDefault();
      router.push(href, { scroll: false });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, prevHref, nextHref, todayHref, date]);

  const openBooking = (bookingId: string) =>
    router.push(calendarHref(view, date, bookingId), { scroll: false });

  const createAt = (day: string, minute: number) => {
    const start = zonedDateTime(day, minute, timeZone) ?? zonedDateTime(day, minute + 60, timeZone);
    if (start) setDraft(emptyDraft(start, timeZone, eventTypes));
  };

  const title =
    view === "day"
      ? formatIsoDayLong(date)
      : view === "week"
        ? formatIsoDateRange(dates[0] ?? date, dates[dates.length - 1] ?? date)
        : formatIsoMonthYear(date);

  return (
    <section
      aria-label="Kalendarz"
      className="overflow-hidden rounded-lg border border-border bg-surface shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-3">
          <Segmented
            label="Nawigacja"
            items={[
              {
                key: "prev",
                label: <Icon name="chevron" size={16} className="rotate-180" />,
                ariaLabel: "Poprzedni okres",
                href: prevHref,
              },
              { key: "today", label: "Dziś", href: todayHref },
              {
                key: "next",
                label: <Icon name="chevron" size={16} />,
                ariaLabel: "Następny okres",
                href: nextHref,
              },
            ]}
          />
          <h2 className="text-md font-semibold first-letter:uppercase" aria-live="polite">
            {title}
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-2xs text-text-muted lg:inline">
            Skróty: ← → · T · D / W / M · {zoneLabel}
          </span>
          <Segmented
            label="Widok"
            items={(["day", "week", "month"] as const).map((mode) => ({
              key: mode,
              label: viewLabels[mode],
              href: calendarHref(mode, date),
              active: mode === view,
            }))}
          />
        </div>
      </div>

      {view === "month" ? (
        <MonthGrid
          weeks={weeks}
          month={date.slice(0, 7)}
          days={days}
          today={today}
          onOpen={openBooking}
        />
      ) : (
        <TimeGrid
          dates={dates}
          days={days}
          hours={hours}
          today={today}
          nowMinute={nowMinute}
          onOpen={openBooking}
          onCreate={createAt}
          showDayLinks={view === "week"}
        />
      )}

      <CalendarLegend
        kinds={["booking", "pending", "busy", "focus"]}
        hint={view !== "month" ? "Kliknij wolne pole, aby dodać spotkanie." : undefined}
      />

      {draft && (
        <BookingDialog
          open
          onClose={() => setDraft(null)}
          initial={draft}
          eventTypes={eventTypes}
          timeZone={timeZone}
        />
      )}
    </section>
  );
}
