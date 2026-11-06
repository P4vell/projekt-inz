import { type Metadata } from "next";
import { BookingDrawer } from "@/components/bookings/booking-drawer";
import { NewBookingButton } from "@/components/bookings/new-booking-button";
import { CalendarView, type CalendarViewMode } from "@/components/calendar/calendar-view";
import { PageHeading } from "@/components/ui/card";
import { monthGrid, startOfIsoWeek, weekDates } from "@/lib/calendar-grid";
import { layoutCalendarDays, visibleHours, type CalendarItem } from "@/lib/calendar-layout";
import {
  addDaysToIsoDate,
  dayStartInZone,
  formatTime,
  isIsoDate,
  isoDateInZone,
} from "@/lib/format";
import { timeZoneAbbreviation } from "@/lib/time-zones";
import { requireOnboardedUser } from "@/server/auth/session";
import { syncedExternalBusyBlocks } from "@/server/services/booking/busy";
import { bookingDetailsView, eventTypeOptions } from "@/server/services/booking-views";
import { getHostBookingDetails, listHostBookingsInRange } from "@/server/services/bookings";

export const metadata: Metadata = { title: "Kalendarz" };

const views: CalendarViewMode[] = ["day", "week", "month"];

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function currentInstant(): Date {
  return new Date();
}

export default async function CalendarPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const timeZone = user.profile.timeZone;
  const now = currentInstant();
  const today = isoDateInZone(now, timeZone);
  const view = views.find((candidate) => candidate === params.view) ?? "week";
  const date = isIsoDate(params.date) ? params.date : today;
  const selectedId =
    typeof params.booking === "string" && /^[0-9a-f-]{36}$/i.test(params.booking)
      ? params.booking
      : null;

  const weeks = view === "month" ? monthGrid(date.slice(0, 7)) : [];
  const dates =
    view === "day" ? [date] : view === "week" ? weekDates(startOfIsoWeek(date)) : weeks.flat();
  const first = dates[0] ?? date;
  const last = dates[dates.length - 1] ?? date;
  const range = {
    start: dayStartInZone(first, timeZone).getTime(),
    end: dayStartInZone(addDaysToIsoDate(last, 1), timeZone).getTime(),
  };

  const [bookingRows, busy, eventTypes, details] = await Promise.all([
    listHostBookingsInRange(user.id, range),
    syncedExternalBusyBlocks(user.id, range),
    eventTypeOptions(user.id),
    selectedId ? getHostBookingDetails(user.id, selectedId) : Promise.resolve(null),
  ]);

  const items: CalendarItem[] = [
    ...bookingRows.map((row) => ({
      id: row.id,
      kind: row.status === "pending" ? ("pending" as const) : ("booking" as const),
      title: row.title,
      start: row.startAt.getTime(),
      end: row.endAt.getTime(),
      bookingId: row.id,
      meta: row.inviteeName,
    })),
    ...busy.map((block, index) => ({
      id: block.id ?? `busy:${index}`,
      kind: block.source === "focus" ? ("focus" as const) : ("busy" as const),
      title: block.source === "focus" ? "Czas skupienia" : (block.title ?? "Zajęty"),
      start: block.start,
      end: block.end,
      bookingId: null,
      meta: block.source === "focus" ? null : "Google Calendar",
    })),
  ];
  const days = layoutCalendarDays(items, dates, timeZone);
  const hours = visibleHours(days);
  const [nowHour = 0, nowMinutes = 0] = formatTime(now, timeZone).split(":").map(Number);
  const nowMinute = nowHour * 60 + nowMinutes;
  const closeParams = new URLSearchParams({ view, date });

  return (
    <>
      <PageHeading
        eyebrow="Planowanie"
        title="Kalendarz"
        description="Spotkania Slotly i zajęte terminy z Google Calendar w jednym miejscu."
        actions={<NewBookingButton eventTypes={eventTypes} timeZone={timeZone} />}
      />
      <CalendarView
        view={view}
        date={date}
        today={today}
        dates={dates}
        weeks={weeks}
        days={days}
        hours={hours}
        nowMinute={nowMinute}
        timeZone={timeZone}
        zoneLabel={timeZoneAbbreviation(timeZone, now)}
        eventTypes={eventTypes}
      />
      <BookingDrawer
        details={details ? bookingDetailsView(details, timeZone, now) : null}
        closeHref={`/app/calendar?${closeParams.toString()}`}
        eventTypes={eventTypes}
        timeZone={timeZone}
      />
    </>
  );
}
