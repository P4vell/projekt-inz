import { type Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingForm } from "@/components/booking/booking-form";
import { HostPanel } from "@/components/booking/host-panel";
import { RescheduleForm } from "@/components/booking/manage-forms";
import { BookingCard, PublicShell, StepLabel } from "@/components/booking/public-shell";
import { MonthCalendar, SlotPicker } from "@/components/booking/slot-picker";
import { TimeZoneSelect } from "@/components/booking/time-zone-select";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { locationMeta } from "@/lib/event-types";
import {
  formatDateTime,
  formatIsoDayLong,
  formatIsoMonthYear,
  formatTime,
  isoDateInZone,
} from "@/lib/format";
import { formatDuration } from "@/lib/time";
import { isValidTimeZone, timeZoneLabel, timeZoneOptions } from "@/lib/time-zones";
import { rateLimitByClient } from "@/server/rate-limit";
import { getBookingContext } from "@/server/services/booking/context";
import { loadBookingPageData } from "@/server/services/booking/page-data";
import { findManageableBooking } from "@/server/services/booking/public";

type Params = Promise<{ slug: string; eventSlug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug, eventSlug } = await params;
  const context = await getBookingContext(slug, eventSlug);
  if (!context) return { title: "Nie znaleziono strony" };
  return {
    title: `${context.eventType.name} — ${context.host.name}`,
    description: context.eventType.description ?? `Zarezerwuj spotkanie z ${context.host.name}.`,
  };
}

export default async function EventBookingPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { slug, eventSlug } = await params;
  const query = await searchParams;

  if (!(await rateLimitByClient("publicRead"))) {
    return (
      <PublicShell>
        <div className="mx-auto mt-12 max-w-120 px-4">
          <Alert tone="warning" title="Zbyt wiele zapytań">
            Odczekaj chwilę i odśwież stronę.
          </Alert>
        </div>
      </PublicShell>
    );
  }

  const context = await getBookingContext(slug, eventSlug);
  if (!context) notFound();
  const { host, eventType } = context;

  const rescheduleToken = single(query.reschedule);
  const reschedule = rescheduleToken
    ? await findManageableBooking(rescheduleToken, "reschedule")
    : null;
  const rescheduleValid = reschedule !== null && reschedule.booking.eventTypeId === eventType.id;

  const requestedTz = single(query.tz);
  const timeZone =
    requestedTz && isValidTimeZone(requestedTz)
      ? requestedTz
      : rescheduleValid
        ? reschedule.booking.inviteeTimeZone
        : host.timeZone;
  const basePath = `/${host.slug}/${eventType.slug}`;
  const location = locationMeta[eventType.locationKind];

  const hostPanel = (
    <HostPanel
      hostName={host.name}
      avatarUrl={host.avatarUrl}
      title={eventType.name}
      description={eventType.description}
      details={[
        { icon: "clock", label: formatDuration(eventType.durationMinutes) },
        { icon: location.icon, label: location.label },
        { icon: "globe", label: timeZoneLabel(timeZone) },
      ]}
      note={`Terminy oznaczone gwiazdką najlepiej pasują do kalendarza ${host.name}.`}
    />
  );

  if (rescheduleToken && !rescheduleValid) {
    return (
      <PublicShell>
        <BookingCard>
          {hostPanel}
          <section className="p-6 lg:p-10">
            <EmptyState
              icon="alert"
              title="Link wygasł"
              description="Ten link do przełożenia spotkania wygasł lub został już wykorzystany."
              action={
                <ButtonLink href={basePath} variant="secondary">
                  Umów nowe spotkanie
                </ButtonLink>
              }
            />
          </section>
        </BookingCard>
      </PublicShell>
    );
  }

  const data = await loadBookingPageData(context, {
    timeZone,
    month: single(query.month),
    date: single(query.date),
    excludeBookingId: rescheduleValid ? reschedule.booking.id : undefined,
  });

  const keep = (extra: Record<string, string>) => {
    const next = new URLSearchParams({ tz: timeZone, ...extra });
    if (rescheduleToken) next.set("reschedule", rescheduleToken);
    return `${basePath}?${next.toString()}`;
  };

  const requestedSlot = single(query.slot);
  const chosen = requestedSlot
    ? data.allSlots.find((slot) => slot.start.getTime() === Date.parse(requestedSlot))
    : undefined;
  const subtitle = `${formatDuration(eventType.durationMinutes)} · ${location.label} · ${timeZone.replaceAll("_", " ")}`;

  let panel: React.ReactNode;
  if (chosen) {
    const chosenDate = isoDateInZone(chosen.start, timeZone);
    const slotTitle = `${formatIsoDayLong(chosenDate)} · ${formatTime(chosen.start, timeZone)}`;
    const changeHref = keep({
      month: chosenDate.slice(0, 7),
      date: chosenDate,
      picked: chosen.start.toISOString(),
    });
    panel =
      rescheduleValid && rescheduleToken ? (
        <RescheduleForm
          token={rescheduleToken}
          start={chosen.start.toISOString()}
          timeZone={timeZone}
          previousLabel={formatDateTime(reschedule.booking.startAt, timeZone)}
          slotTitle={slotTitle}
          slotSubtitle={subtitle}
          changeHref={changeHref}
          basePath={basePath}
        />
      ) : (
        <BookingForm
          profileSlug={host.slug}
          eventSlug={eventType.slug}
          start={chosen.start.toISOString()}
          timeZone={timeZone}
          slotTitle={slotTitle}
          slotSubtitle={subtitle}
          changeHref={changeHref}
          basePath={basePath}
          questions={eventType.questions.map((question) => ({
            id: question.id,
            label: question.label,
            kind: question.kind,
            required: question.required,
            options: question.options,
          }))}
        />
      );
  } else {
    const selectedSlots = data.selectedDate ? data.slotsByDate.get(data.selectedDate) : undefined;
    panel = (
      <>
        <div className="mb-8 flex flex-wrap items-start justify-between gap-3">
          <div>
            <StepLabel>{rescheduleValid ? "Przełożenie spotkania" : "Krok 1 z 3"}</StepLabel>
            <h2 className="mt-1 text-xl font-bold">
              {rescheduleValid ? "Wybierz nowy termin" : "Wybierz termin"}
            </h2>
          </div>
          <TimeZoneSelect
            value={timeZone}
            options={timeZoneOptions()}
            autoDetect={!requestedTz && !rescheduleValid}
          />
        </div>
        {requestedSlot && (
          <Alert tone="warning" title="Ten termin nie jest już dostępny" live className="mb-5">
            Wybierz inny termin z listy poniżej.
          </Alert>
        )}
        {data.allSlots.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="Brak wolnych terminów"
            description={`${host.name} nie ma obecnie wolnych terminów. Spróbuj ponownie później.`}
          />
        ) : (
          <>
            <MonthCalendar
              monthLabel={formatIsoMonthYear(`${data.month}-01`)}
              selected={data.selectedDate}
              previousHref={data.previousMonth ? keep({ month: data.previousMonth }) : null}
              nextHref={data.nextMonth ? keep({ month: data.nextMonth }) : null}
              weeks={data.weeks.map((week) =>
                week.map((day) => ({
                  date: day.date,
                  dayNumber: day.dayNumber,
                  label: formatIsoDayLong(day.date),
                  inMonth: day.inMonth,
                  isToday: day.isToday,
                  available: day.slots.length > 0,
                  href: keep({ month: data.month, date: day.date }),
                })),
              )}
            />
            {data.selectedDate && selectedSlots ? (
              <SlotPicker
                dayLabel={formatIsoDayLong(data.selectedDate)}
                selected={single(query.picked) ?? null}
                submitLabel={rescheduleValid ? "Dalej — potwierdź termin" : "Dalej — podaj dane"}
                hiddenFields={{
                  tz: timeZone,
                  ...(rescheduleToken ? { reschedule: rescheduleToken } : {}),
                }}
                slots={selectedSlots.map((slot) => ({
                  value: slot.start.toISOString(),
                  label: formatTime(slot.start, timeZone),
                  recommended: data.recommended.has(slot.start.getTime()),
                }))}
              />
            ) : (
              <p className="rounded-md bg-subtle p-4 text-center text-sm text-text-secondary">
                Brak wolnych terminów w tym miesiącu. Przejdź do kolejnego miesiąca.
              </p>
            )}
          </>
        )}
      </>
    );
  }

  return (
    <PublicShell>
      <BookingCard>
        {hostPanel}
        <section aria-label="Rezerwacja" className="px-4 py-6 sm:p-6 lg:p-10">
          {panel}
        </section>
      </BookingCard>
    </PublicShell>
  );
}
