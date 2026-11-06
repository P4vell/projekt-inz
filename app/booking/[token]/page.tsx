import { type Metadata } from "next";
import Link from "next/link";
import { CancelForm } from "@/components/booking/manage-forms";
import { PublicShell, StepLabel } from "@/components/booking/public-shell";
import { Avatar, toneForName } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { googleCalendarAddUrl } from "@/lib/calendar-links";
import { formatDateLong, formatTimeRange } from "@/lib/format";
import { timeZoneLabel } from "@/lib/time-zones";
import { rateLimitByClient } from "@/server/rate-limit";
import { locationLabel } from "@/server/services/booking/notify";
import { getBookingSummary } from "@/server/services/booking/public";

export const metadata: Metadata = {
  title: "Twoje spotkanie",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto mt-3 w-[calc(100%-24px)] max-w-140 rounded-xl border border-border bg-surface p-6 shadow-md sm:mt-12 sm:p-10">
      {children}
    </div>
  );
}

function Expired() {
  return (
    <PublicShell>
      <Card>
        <EmptyState
          icon="alert"
          title="Link wygasł"
          description="Ten link wygasł lub został już wykorzystany. Jeśli chcesz zmienić spotkanie, skontaktuj się z organizatorem."
          action={
            <ButtonLink href="/" variant="secondary">
              Przejdź do Slotly
            </ButtonLink>
          }
        />
      </Card>
    </PublicShell>
  );
}

export default async function BookingTokenPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: SearchParams;
}) {
  const { token } = await params;
  const query = await searchParams;
  if (!(await rateLimitByClient("publicRead"))) return <Expired />;
  const summary = await getBookingSummary(token);
  if (!summary) return <Expired />;

  const { booking, host, manageable } = summary;
  const timeZone = booking.inviteeTimeZone;
  const selfHref = `/booking/${token}`;
  const when = `${formatDateLong(booking.startAt, timeZone)}`;
  const time = `${formatTimeRange(booking.startAt, booking.endAt, timeZone)} · ${timeZoneLabel(timeZone, booking.startAt)}`;
  const location = locationLabel(booking);
  const meetingBox = (
    <div className="my-6 grid gap-0.5 rounded-md border border-primary-200 bg-primary-50 p-3.5 text-left">
      <strong className="text-xs first-letter:uppercase">{when}</strong>
      <span className="text-2xs text-text-secondary">{time}</span>
      <span className="text-2xs text-text-secondary">
        {booking.title} z {host.name}
      </span>
      <span className="text-2xs break-words text-text-secondary">{location}</span>
    </div>
  );

  if (query.action === "cancel" && manageable) {
    return (
      <PublicShell>
        <Card>
          <StepLabel>Anulowanie spotkania</StepLabel>
          <h1 className="mt-1 text-xl font-bold">Czy na pewno chcesz anulować?</h1>
          {meetingBox}
          <CancelForm token={token} backHref={selfHref} />
        </Card>
      </PublicShell>
    );
  }

  const cancelled = booking.status === "cancelled" || booking.status === "declined";
  const pending = booking.status === "pending";
  const heading =
    query.created === "1"
      ? pending
        ? { label: "Rezerwacja wysłana", title: "Prawie gotowe!" }
        : { label: "Rezerwacja potwierdzona", title: "Do zobaczenia!" }
      : query.rescheduled === "1"
        ? { label: "Termin zmieniony", title: "Spotkanie przełożone" }
        : { label: "Szczegóły spotkania", title: booking.title };
  const description = cancelled
    ? "To spotkanie nie odbędzie się."
    : pending
      ? `${host.name} musi jeszcze potwierdzić spotkanie. Wyślemy Ci wiadomość e-mail z decyzją.`
      : query.created === "1" || query.rescheduled === "1"
        ? "Potwierdzenie ze szczegółami wysłaliśmy na Twój adres e-mail."
        : "Poniżej znajdziesz szczegóły swojego spotkania.";

  const rescheduleHref =
    manageable && summary.purpose === "reschedule" && host.slug && summary.eventSlug
      ? `/${host.slug}/${summary.eventSlug}?reschedule=${encodeURIComponent(token)}`
      : null;

  return (
    <PublicShell>
      <Card>
        <div className="text-center">
          {query.created === "1" || query.rescheduled === "1" ? (
            <div
              className={`mx-auto mb-5 grid size-14 place-items-center rounded-full ${pending ? "bg-warning-bg text-warning" : "bg-success-bg text-success"}`}
            >
              <Icon name={pending ? "clock" : "check"} size={28} />
            </div>
          ) : (
            <Avatar
              name={host.name}
              src={host.avatarUrl}
              size="l"
              tone={toneForName(host.name)}
              ring
              className="mx-auto mb-5"
            />
          )}
          <StepLabel>{heading.label}</StepLabel>
          <h1 className="mt-1 mb-3 text-xl font-bold">{heading.title}</h1>
          <p className="text-xs leading-5 text-text-secondary">{description}</p>
          <div className="mt-3 flex justify-center">
            {cancelled ? (
              <Badge tone="error">
                {booking.status === "declined" ? "Odrzucone" : "Anulowane"}
              </Badge>
            ) : pending ? (
              <Badge tone="pending">Oczekuje na potwierdzenie</Badge>
            ) : (
              <Badge tone="success">Potwierdzone</Badge>
            )}
          </div>
          {meetingBox}
          {!cancelled && (
            <div className="grid gap-2">
              {!pending && (
                <ButtonLink
                  href={googleCalendarAddUrl({
                    title: `${booking.title} — ${host.name}`,
                    start: booking.startAt,
                    end: booking.endAt,
                    location: booking.meetUrl ?? booking.locationValue ?? undefined,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="secondary"
                  size="l"
                  icon="google"
                  className="w-full"
                >
                  Dodaj do kalendarza Google
                </ButtonLink>
              )}
              <a
                href={`${selfHref}/ics`}
                download="spotkanie.ics"
                className="inline-flex min-h-10 items-center justify-center gap-2 text-xs font-semibold text-primary-600 hover:underline"
              >
                <Icon name="calendar" size={16} />
                Pobierz plik .ics
              </a>
            </div>
          )}
          {manageable && (
            <div className="mt-5 flex justify-center gap-4">
              {rescheduleHref && (
                <Link
                  href={rescheduleHref}
                  className="inline-flex min-h-10 items-center text-xs font-semibold text-primary-600 hover:underline"
                >
                  Przełóż spotkanie
                </Link>
              )}
              <Link
                href={`${selfHref}?action=cancel`}
                className="inline-flex min-h-10 items-center text-xs font-semibold text-primary-600 hover:underline"
              >
                Anuluj spotkanie
              </Link>
            </div>
          )}
        </div>
      </Card>
    </PublicShell>
  );
}
