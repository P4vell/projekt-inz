"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  BookingDialog,
  type BookingDraft,
  type EventTypeOption,
} from "@/components/bookings/booking-dialog";
import { emptyDraft } from "@/components/bookings/new-booking-button";
import { CalendarLegend, TimeGrid } from "@/components/calendar/calendar-view";
import { ButtonLink } from "@/components/ui/button";
import { type CalendarDay } from "@/lib/calendar-layout";
import { zonedDateTime } from "@/lib/format";

export function WeekPreview({
  title,
  dates,
  days,
  hours,
  today,
  nowMinute,
  timeZone,
  eventTypes,
}: {
  title: string;
  dates: string[];
  days: Record<string, CalendarDay>;
  hours: { start: number; end: number };
  today: string;
  nowMinute: number;
  timeZone: string;
  eventTypes: EventTypeOption[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<BookingDraft | null>(null);

  const create = (date: string, minute: number) => {
    const start =
      zonedDateTime(date, minute, timeZone) ?? zonedDateTime(date, minute + 60, timeZone);
    if (start) setDraft(emptyDraft(start, timeZone, eventTypes));
  };

  return (
    <section
      aria-labelledby="week-preview-heading"
      className="min-w-0 overflow-hidden rounded-lg border border-border bg-surface shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <div>
          <h2 id="week-preview-heading" className="text-lg font-semibold">
            Twój tydzień
          </h2>
          <p className="text-2xs text-text-muted">{title}</p>
        </div>
        <ButtonLink href="/app/calendar" variant="secondary" size="s" icon="calendar">
          Pełny kalendarz
        </ButtonLink>
      </div>
      <TimeGrid
        dates={dates}
        days={days}
        hours={hours}
        today={today}
        nowMinute={nowMinute}
        onOpen={(bookingId) => router.push(`/app?booking=${bookingId}`, { scroll: false })}
        onCreate={create}
        showDayLinks={false}
      />
      <CalendarLegend kinds={["booking", "pending", "busy", "suggested"]} />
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
