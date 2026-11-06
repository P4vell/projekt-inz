import { type Metadata } from "next";
import Link from "next/link";
import { BookingDrawer } from "@/components/bookings/booking-drawer";
import { NewBookingButton } from "@/components/bookings/new-booking-button";
import { SmartPanel, type SmartSlotView } from "@/components/dashboard/smart-panel";
import { StatCard } from "@/components/dashboard/stat-card";
import { UpcomingCard } from "@/components/dashboard/upcoming-card";
import { WeekPreview } from "@/components/dashboard/week-preview";
import { RecommendationCard } from "@/components/smart/recommendation-card";
import { Badge } from "@/components/ui/badge";
import { Card, Eyebrow, SectionHeading } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { Icon } from "@/components/ui/icon";
import { Gauge } from "@/components/ui/meter";
import { layoutCalendarDays, visibleHours, type CalendarItem } from "@/lib/calendar-layout";
import { env } from "@/lib/env";
import {
  addDaysToIsoDate,
  dayStartInZone,
  formatDateLong,
  formatDateTile,
  formatIsoDateRange,
  formatIsoDayLong,
  formatTime,
  formatTimeAgo,
  formatTimeRange,
  isoDateInZone,
} from "@/lib/format";
import { formatMinutes, meetingsCount } from "@/lib/scheduling/labels";
import { timeZoneAbbreviation } from "@/lib/time-zones";
import { requireOnboardedUser } from "@/server/auth/session";
import { bookingDetailsView, eventTypeOptions } from "@/server/services/booking-views";
import { getHostBookingDetails } from "@/server/services/bookings";
import { calendarItems } from "@/server/services/calendar-items";
import { getDashboard } from "@/server/services/dashboard";
import { getSmartOverview } from "@/server/services/smart";
import { recommendationView } from "@/server/services/smart/views";

export const metadata: Metadata = { title: "Pulpit" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function currentInstant(): Date {
  return new Date();
}

function greeting(hour: number): string {
  if (hour < 5 || hour >= 18) return "Dobry wieczór";
  return "Dzień dobry";
}

function comparisonNote(current: number, previous: number): string {
  const diff = current - previous;
  if (diff === 0) return "Tyle samo co tydzień temu";
  const amount = Math.abs(diff);
  return `${amount} ${diff > 0 ? "więcej" : "mniej"} niż tydzień temu`;
}

export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const timeZone = user.profile.timeZone;
  const now = currentInstant();
  const selectedId =
    typeof params.booking === "string" && /^[0-9a-f-]{36}$/i.test(params.booking)
      ? params.booking
      : null;

  const [data, eventTypes, smart, details] = await Promise.all([
    getDashboard(user.id, timeZone, now),
    eventTypeOptions(user.id),
    getSmartOverview(user.id, "current", now),
    selectedId ? getHostBookingDetails(user.id, selectedId) : Promise.resolve(null),
  ]);

  const zone = timeZoneAbbreviation(timeZone, now);
  const slotViews: SmartSlotView[] = data.bestSlots.map((slot) => {
    const label = formatIsoDayLong(isoDateInZone(slot.start, timeZone));
    return {
      start: slot.start.toISOString(),
      score: slot.score,
      reasons: slot.reasons.filter((reason) => reason.positive).map((reason) => reason.text),
      tile: formatDateTile(slot.start, timeZone),
      dayLabel: label,
      timeLabel: `${formatTimeRange(slot.start, slot.end, timeZone)} · ${timeZone.replaceAll("_", " ")} (${zone})`,
    };
  });

  const hasWeekendItems = (items: CalendarItem[]) =>
    items.some((item) => {
      const day = isoDateInZone(new Date(item.start), timeZone);
      return day === data.weekDates[5] || day === data.weekDates[6];
    });
  const weekRange = {
    start: dayStartInZone(data.weekStart, timeZone).getTime(),
    end: dayStartInZone(addDaysToIsoDate(data.weekStart, 7), timeZone).getTime(),
  };
  const items = await calendarItems(user.id, weekRange);
  const suggested: CalendarItem[] = data.bestSlots
    .slice(0, 3)
    .filter((slot) => slot.start.getTime() < weekRange.end)
    .map((slot) => ({
      id: `suggested:${slot.start.toISOString()}`,
      kind: "suggested",
      title: "Polecany termin",
      start: slot.start.getTime(),
      end: slot.end.getTime(),
      bookingId: null,
      meta: `${slot.score}/100`,
    }));
  const previewDates = hasWeekendItems(items) ? data.weekDates : data.weekDates.slice(0, 5);
  const previewDays = layoutCalendarDays([...items, ...suggested], previewDates, timeZone);
  const [nowHour = 0, nowMinutes = 0] = formatTime(now, timeZone).split(":").map(Number);

  const firstName = user.name.split(" ")[0] ?? user.name;
  const todayLong = formatDateLong(now, timeZone);
  const bookingLink = `${env().APP_URL}/${user.profile.slug}`;
  const topRecommendations = smart.recommendations
    .slice(0, 2)
    .map((row) => recommendationView(row, timeZone, now));
  const connection = data.connection;

  return (
    <>
      <div className="mb-6 flex items-start justify-between gap-6 sm:mb-8 sm:items-end">
        <div className="min-w-0">
          <Eyebrow tone="primary" className="mb-1 block text-xs">
            {greeting(nowHour)}, {firstName}
          </Eyebrow>
          <h1 className="text-2xl font-semibold tracking-[-0.015em] sm:text-3xl">
            Twój plan na dziś
          </h1>
          <p className="mt-1 text-base text-text-secondary first-letter:uppercase">
            {todayLong} ·{" "}
            {data.todayBookings.length === 0
              ? "Nie masz dziś spotkań."
              : `Masz dziś ${meetingsCount(data.todayBookings.length)}.`}
          </p>
        </div>
        <NewBookingButton eventTypes={eventTypes} timeZone={timeZone} label="Utwórz spotkanie" />
      </div>

      <div className="mb-6 grid gap-2.5 sm:grid-cols-2 sm:gap-4 md:grid-cols-3">
        <StatCard
          label="Spotkania w tym tygodniu"
          value={String(data.stats.weekCount)}
          note={comparisonNote(data.stats.weekCount, data.stats.previousWeekCount)}
          icon="calendar"
        />
        <StatCard
          label="Łączny czas spotkań"
          value={data.stats.weekMinutes === 0 ? "0 min" : formatMinutes(data.stats.weekMinutes)}
          note={`Limit dzienny: ${smart.score.days.some((day) => day.overloaded) ? "przekroczony" : "zachowany"}`}
          icon="clock"
        />
        <StatCard
          label="Wskaźnik anulowań"
          value={data.stats.cancellationRate === null ? "—" : `${data.stats.cancellationRate}%`}
          note={
            data.stats.weekTotal === 0
              ? "Brak rezerwacji w tym tygodniu"
              : `Z ${meetingsCount(data.stats.weekTotal)} w tym tygodniu`
          }
          icon="sparkles"
          smart
        />
      </div>

      <SmartPanel slots={slotViews} eventTypes={eventTypes} timeZone={timeZone} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_292px]">
        <WeekPreview
          title={formatIsoDateRange(
            previewDates[0] ?? data.weekStart,
            previewDates[previewDates.length - 1] ?? data.weekStart,
          )}
          dates={previewDates}
          days={previewDays}
          hours={visibleHours(previewDays)}
          today={data.today}
          nowMinute={nowHour * 60 + nowMinutes}
          timeZone={timeZone}
          eventTypes={eventTypes}
        />
        <UpcomingCard
          upcoming={data.upcoming}
          todayLabel={`Dzisiaj, ${formatIsoDayLong(data.today).split(", ")[1] ?? ""}`}
          timeZone={timeZone}
          now={now}
        />
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card className="p-5">
          <SectionHeading
            title="Agenda na dziś"
            description={`${data.todayBookings.length} ${data.todayBookings.length === 1 ? "pozycja" : "pozycji"}`}
          />
          {data.todayBookings.length === 0 ? (
            <p className="mt-4 text-sm text-text-secondary">Dzisiejszy dzień jest wolny.</p>
          ) : (
            <ol className="mt-4 grid gap-2">
              {data.todayBookings.map((booking) => (
                <li key={booking.id}>
                  <Link
                    href={`/app?booking=${booking.id}`}
                    scroll={false}
                    className="grid grid-cols-[48px_1fr] items-center gap-3 rounded-md px-2 py-1.5 hover:bg-subtle"
                  >
                    <span className="text-xs font-semibold tabular-nums">
                      {formatTime(booking.startAt, timeZone)}
                    </span>
                    <span className="grid min-w-0">
                      <strong className="truncate text-sm">{booking.title}</strong>
                      <small className="truncate text-2xs text-text-muted">
                        {booking.inviteeName}
                        {booking.status === "pending" ? " · oczekuje" : ""}
                      </small>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-4">
            <Gauge value={smart.score.score} label="Wynik harmonogramu" size="s" />
            <div className="min-w-0">
              <Eyebrow>Wynik harmonogramu</Eyebrow>
              <h2 className="text-sm font-semibold">{smart.score.headline}</h2>
            </div>
          </div>
          <div className="mt-4 grid gap-2">
            {topRecommendations.length === 0 ? (
              <p className="text-xs text-text-secondary">
                Brak nowych rekomendacji na ten tydzień.
              </p>
            ) : (
              topRecommendations.map((view) => (
                <RecommendationCard key={view.id} recommendation={view} compact />
              ))
            )}
          </div>
          <Link
            href="/app/smart-scheduling"
            className="mt-3 flex min-h-8 items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline"
          >
            Pełna analiza tygodnia <Icon name="arrow" size={16} />
          </Link>
        </Card>

        <Card className="grid content-start gap-4 p-5 md:col-span-2 lg:col-span-1">
          <div>
            <SectionHeading title="Twój link do rezerwacji" />
            <p className="mt-2 truncate rounded-md border border-border bg-subtle px-3 py-2 text-xs">
              {bookingLink}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <CopyButton value={bookingLink} successMessage="Skopiowano link do rezerwacji.">
                Kopiuj link
              </CopyButton>
              <Link
                href={`/${user.profile.slug}`}
                target="_blank"
                className="flex min-h-8 items-center gap-1.5 px-2 text-xs font-semibold text-primary-600 hover:underline"
              >
                Podgląd <Icon name="external" size={14} />
              </Link>
            </div>
          </div>
          <div className="border-t border-border pt-4">
            <SectionHeading title="Google Calendar" />
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
              {connection?.status === "connected" ? (
                <>
                  <Badge tone="success" icon="check">
                    Połączono
                  </Badge>
                  <span>
                    {connection.lastSyncedAt
                      ? `Synchronizacja ${formatTimeAgo(connection.lastSyncedAt, timeZone, now)}`
                      : "Oczekuje na pierwszą synchronizację"}
                  </span>
                </>
              ) : connection ? (
                <>
                  <Badge tone="error" icon="alert">
                    Wymaga ponownego połączenia
                  </Badge>
                  <Link
                    href="/app/integrations"
                    className="font-semibold text-primary-600 hover:underline"
                  >
                    Napraw
                  </Link>
                </>
              ) : (
                <>
                  <Badge tone="muted">Nie połączono</Badge>
                  <Link
                    href="/app/integrations"
                    className="font-semibold text-primary-600 hover:underline"
                  >
                    Połącz kalendarz
                  </Link>
                </>
              )}
            </div>
          </div>
        </Card>
      </div>

      <BookingDrawer
        details={details ? bookingDetailsView(details, timeZone, now) : null}
        closeHref="/app"
        eventTypes={eventTypes}
        timeZone={timeZone}
      />
    </>
  );
}
