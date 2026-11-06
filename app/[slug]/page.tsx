import { type Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/booking/public-shell";
import { Alert } from "@/components/ui/alert";
import { Avatar, toneForName } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { colorClasses, locationMeta } from "@/lib/event-types";
import { formatDuration } from "@/lib/time";
import { rateLimitByClient } from "@/server/rate-limit";
import { getPublicHost, listPublicEventTypes } from "@/server/services/booking/context";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const host = await getPublicHost((await params).slug);
  if (!host) return { title: "Nie znaleziono strony" };
  return {
    title: `Umów spotkanie z ${host.name}`,
    description: host.bio ?? `Wybierz rodzaj spotkania i zarezerwuj termin z ${host.name}.`,
  };
}

export default async function PublicProfilePage({ params }: { params: Params }) {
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
  const host = await getPublicHost((await params).slug);
  if (!host) notFound();
  const eventTypes = await listPublicEventTypes(host.id);

  return (
    <PublicShell>
      <div className="mx-auto mt-3 w-[calc(100%-24px)] max-w-200 overflow-hidden rounded-xl border border-border bg-surface shadow-md sm:mt-12">
        <section className="flex flex-col items-center border-b border-border bg-[linear-gradient(155deg,var(--color-primary-50),var(--color-surface)_65%)] px-6 py-10 text-center">
          <Avatar
            name={host.name}
            src={host.avatarUrl}
            size="l"
            tone={toneForName(host.name)}
            ring
            className="mb-5"
          />
          <h1 className="text-2xl font-bold tracking-[-0.015em]">{host.name}</h1>
          {host.bio && (
            <p className="mt-3 max-w-130 text-base leading-[22px] whitespace-pre-line text-text-secondary">
              {host.bio}
            </p>
          )}
        </section>
        <section aria-labelledby="event-types-heading" className="p-4 sm:p-8">
          <h2 id="event-types-heading" className="mb-4 text-md font-semibold">
            Wybierz rodzaj spotkania
          </h2>
          {eventTypes.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="Brak dostępnych spotkań"
              description={`${host.name} nie udostępnia obecnie żadnych typów spotkań.`}
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {eventTypes.map((eventType) => {
                const colors = colorClasses(eventType.color);
                const location = locationMeta[eventType.locationKind];
                return (
                  <li key={eventType.id}>
                    <Link
                      href={`/${host.slug}/${eventType.slug}`}
                      className={cn(
                        "group flex h-full flex-col rounded-lg border border-l-4 border-border bg-surface p-4 hover:border-primary-200 hover:shadow-md",
                        colors.border,
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <strong className="text-base">{eventType.name}</strong>
                        <Icon
                          name="arrow"
                          size={18}
                          className="shrink-0 text-text-muted group-hover:text-primary-600"
                        />
                      </span>
                      {eventType.description && (
                        <span className="mt-1 line-clamp-2 text-xs text-text-secondary">
                          {eventType.description}
                        </span>
                      )}
                      <span className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-2xs text-text-secondary">
                        <span className="flex items-center gap-1">
                          <Icon name="clock" size={14} />
                          {formatDuration(eventType.durationMinutes)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Icon name={location.icon} size={14} />
                          {location.label}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </PublicShell>
  );
}
