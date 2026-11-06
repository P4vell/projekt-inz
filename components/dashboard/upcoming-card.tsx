import Link from "next/link";
import { Avatar, toneForName } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { locationMeta } from "@/lib/event-types";
import { formatRelativeDateTime, formatStartsIn, formatTime } from "@/lib/format";
import { minuteMs } from "@/lib/scheduling/intervals";
import { type DashboardBooking } from "@/server/services/dashboard";

function durationOf(booking: DashboardBooking): number {
  return Math.round((booking.endAt.getTime() - booking.startAt.getTime()) / minuteMs);
}

export function UpcomingCard({
  upcoming,
  todayLabel,
  timeZone,
  now,
}: {
  upcoming: DashboardBooking[];
  todayLabel: string;
  timeZone: string;
  now: Date;
}) {
  const [next, ...rest] = upcoming;
  return (
    <aside
      aria-labelledby="upcoming-heading"
      className="rounded-lg border border-border bg-surface p-5 shadow-xs"
    >
      <h2 id="upcoming-heading" className="text-lg font-semibold">
        Nadchodzące
      </h2>
      <p className="text-2xs text-text-muted">{todayLabel}</p>
      {next ? (
        <>
          <p className="mt-6 mb-3 text-2xs font-bold tracking-[0.05em] text-primary-600 uppercase">
            {formatStartsIn(next.startAt, next.endAt, now, timeZone)}
          </p>
          <div className="flex gap-3.5">
            <div className="flex flex-col items-center border-r border-border pr-3.5">
              <strong className="text-lg tabular-nums">{formatTime(next.startAt, timeZone)}</strong>
              <span className="text-2xs text-text-muted">{durationOf(next)} min</span>
            </div>
            <div className="grid min-w-0 gap-1.5">
              <h3 className="truncate text-base font-semibold">{next.title}</h3>
              <span className="flex items-center gap-1.5 text-xs text-text-secondary">
                <Avatar name={next.inviteeName} tone={toneForName(next.inviteeName)} size="s" />
                <span className="truncate">{next.inviteeName}</span>
              </span>
              <span className="flex items-center gap-1.5 text-xs text-text-secondary">
                <Icon name={locationMeta[next.locationKind].icon} size={16} />
                {locationMeta[next.locationKind].label}
              </span>
            </div>
          </div>
          <div className="mt-4 grid gap-2">
            {next.meetUrl && (
              <ButtonLink
                href={next.meetUrl}
                target="_blank"
                rel="noopener noreferrer"
                icon="video"
              >
                Dołącz do spotkania
              </ButtonLink>
            )}
            <ButtonLink href={`/app?booking=${next.id}`} scroll={false} variant="secondary">
              Szczegóły
            </ButtonLink>
          </div>
          {rest.length > 0 && (
            <ul className="mt-5 border-t border-border">
              {rest.map((booking) => (
                <li key={booking.id} className="border-b border-border">
                  <Link
                    href={`/app?booking=${booking.id}`}
                    scroll={false}
                    className="grid gap-0.5 py-3.5 hover:text-primary-700"
                  >
                    <span className="text-2xs text-text-muted tabular-nums">
                      {formatRelativeDateTime(booking.startAt, timeZone, now)}
                    </span>
                    <strong className="truncate text-sm">{booking.title}</strong>
                    <small className="truncate text-2xs text-text-muted">
                      {booking.inviteeName} · {durationOf(booking)} min
                    </small>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="mt-6 text-sm text-text-secondary">
          Brak zaplanowanych spotkań. Udostępnij swój link, aby przyjmować rezerwacje.
        </p>
      )}
      <Link
        href="/app/bookings"
        className="mt-3 flex min-h-8 items-center gap-1.5 text-xs font-semibold text-primary-600 hover:underline"
      >
        Wszystkie spotkania <Icon name="arrow" size={16} />
      </Link>
    </aside>
  );
}
