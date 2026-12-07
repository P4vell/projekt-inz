import { type Metadata } from "next";
import Link from "next/link";
import { BookingDrawer } from "@/components/bookings/booking-drawer";
import { NewBookingButton } from "@/components/bookings/new-booking-button";
import { Avatar, toneForName } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, PageHeading } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { Segmented } from "@/components/ui/segmented";
import { LinkTabs } from "@/components/ui/tabs";
import { statusMeta } from "@/lib/booking-status";
import { formatRelativeDateTime } from "@/lib/format";
import { bookingListQuerySchema, type BookingTab } from "@/lib/validation/manual-booking";
import { requireOnboardedUser } from "@/server/auth/session";
import { bookingDetailsView, eventTypeOptions } from "@/server/services/booking-views";
import { getHostBookingDetails, listHostBookings } from "@/server/services/bookings";

export const metadata: Metadata = { title: "Spotkania" };

const tabLabels: Record<BookingTab, string> = {
  upcoming: "Nadchodzące",
  pending: "Oczekujące",
  past: "Przeszłe",
  cancelled: "Anulowane",
};

const emptyCopy: Record<BookingTab, { title: string; description: string }> = {
  upcoming: {
    title: "Brak nadchodzących spotkań",
    description: "Udostępnij swój link do rezerwacji albo dodaj spotkanie ręcznie.",
  },
  pending: {
    title: "Nic nie czeka na decyzję",
    description: "Tu pojawią się rezerwacje typów wydarzeń wymagających potwierdzenia.",
  },
  past: { title: "Brak przeszłych spotkań", description: "Odbyte spotkania pojawią się tutaj." },
  cancelled: {
    title: "Brak anulowanych spotkań",
    description: "Anulowane i odrzucone rezerwacje pojawią się tutaj.",
  },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function BookingsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const query = bookingListQuerySchema.parse({
    tab: params.tab,
    q: params.q,
    eventType: params.eventType || null,
    page: params.page,
  });
  const timeZone = user.profile.timeZone;
  const selectedId = typeof params.booking === "string" ? params.booking : null;

  const [list, eventTypes, details] = await Promise.all([
    listHostBookings(user.id, query),
    eventTypeOptions(user.id),
    selectedId && /^[0-9a-f-]{36}$/i.test(selectedId)
      ? getHostBookingDetails(user.id, selectedId)
      : Promise.resolve(null),
  ]);

  const href = (overrides: Record<string, string | number | null>) => {
    const next = new URLSearchParams();
    const merged = {
      tab: query.tab === "upcoming" ? null : query.tab,
      q: query.q,
      eventType: query.eventType,
      page: query.page > 1 ? query.page : null,
      ...overrides,
    };
    for (const [key, value] of Object.entries(merged)) {
      if (value !== null && value !== "") next.set(key, String(value));
    }
    const search = next.toString();
    return search ? `/app/bookings?${search}` : "/app/bookings";
  };

  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));
  const from = list.total === 0 ? 0 : (query.page - 1) * list.pageSize + 1;
  const to = Math.min(list.total, query.page * list.pageSize);
  const filtered = Boolean(query.q || query.eventType);

  return (
    <>
      <PageHeading
        eyebrow="Zarządzanie"
        title="Spotkania"
        description="Zarządzaj rezerwacjami i uczestnikami."
        actions={<NewBookingButton eventTypes={eventTypes} timeZone={timeZone} />}
      />
      <Card className="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-3 sm:px-4">
          <LinkTabs
            label="Status spotkań"
            className="min-w-0 basis-full lg:basis-auto"
            tabs={(Object.keys(tabLabels) as BookingTab[]).map((tab) => ({
              href: href({ tab: tab === "upcoming" ? null : tab, page: null }),
              label: tabLabels[tab],
              active: tab === query.tab,
              count: list.counts[tab],
            }))}
          />
          <form
            method="get"
            action="/app/bookings"
            role="search"
            className="flex w-full flex-wrap items-center gap-2 lg:w-auto"
          >
            {query.tab !== "upcoming" && <input type="hidden" name="tab" value={query.tab} />}
            <label className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-md border border-border-strong bg-surface px-2.5 text-text-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary-600 lg:w-56 lg:flex-none">
              <Icon name="search" size={17} />
              <span className="sr-only">Szukaj spotkań</span>
              <input
                type="search"
                name="q"
                defaultValue={query.q ?? ""}
                placeholder="Szukaj…"
                className="h-full min-w-0 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
              />
            </label>
            {eventTypes.length > 0 && (
              <Select
                name="eventType"
                defaultValue={query.eventType ?? ""}
                aria-label="Filtruj według typu wydarzenia"
                className="h-9 w-auto max-w-48 text-sm"
              >
                <option value="">Wszystkie typy</option>
                {eventTypes.map((eventType) => (
                  <option key={eventType.id} value={eventType.id}>
                    {eventType.name}
                  </option>
                ))}
              </Select>
            )}
            <Button type="submit" variant="secondary" size="s" icon="filter">
              Filtruj
            </Button>
          </form>
        </div>

        {list.items.length === 0 ? (
          <EmptyState
            icon={filtered ? "search" : "calendar"}
            title={filtered ? "Brak wyników" : emptyCopy[query.tab].title}
            description={
              filtered
                ? "Nie znaleźliśmy spotkań pasujących do wyszukiwania."
                : emptyCopy[query.tab].description
            }
            action={
              filtered ? (
                <Link
                  href={href({ q: null, eventType: null, page: null })}
                  className="text-sm font-semibold text-primary-600 hover:underline"
                >
                  Wyczyść filtry
                </Link>
              ) : undefined
            }
          />
        ) : (
          <ul aria-label={tabLabels[query.tab]}>
            {list.items.map((item) => {
              const status = statusMeta[item.status];
              return (
                <li key={item.id} className="border-b border-border last:border-b-0">
                  <Link
                    href={href({ booking: item.id })}
                    scroll={false}
                    className="grid min-h-19 grid-cols-[36px_1fr_auto] items-center gap-3 px-3 py-3 hover:bg-subtle sm:grid-cols-[36px_1fr_180px_120px_20px] sm:px-4"
                  >
                    <Avatar name={item.inviteeName} tone={toneForName(item.inviteeName)} />
                    <span className="grid min-w-0">
                      <strong className="truncate text-sm">{item.inviteeName}</strong>
                      <span className="truncate text-xs text-text-secondary">
                        {item.eventTypeName ?? item.title}
                      </span>
                      <span className="text-2xs text-text-muted sm:hidden">
                        {formatRelativeDateTime(item.startAt, timeZone)}
                      </span>
                    </span>
                    <span className="hidden text-xs text-text-muted tabular-nums sm:block">
                      {formatRelativeDateTime(item.startAt, timeZone)}
                    </span>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    <Icon name="chevron" size={18} className="hidden text-text-muted sm:block" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex min-h-14 items-center justify-between gap-3 border-t border-border px-4 text-xs text-text-muted">
          <span>
            {list.total === 0 ? "Brak spotkań" : `Wyświetlono ${from}–${to} z ${list.total}`}
          </span>
          <Segmented
            label="Strony"
            items={[
              {
                key: "prev",
                label: <Icon name="chevron" size={16} className="rotate-180" />,
                ariaLabel: "Poprzednia strona",
                href: href({ page: query.page - 1 > 1 ? query.page - 1 : null }),
                disabled: query.page <= 1,
              },
              { key: "current", label: `${query.page} / ${pages}`, active: true },
              {
                key: "next",
                label: <Icon name="chevron" size={16} />,
                ariaLabel: "Następna strona",
                href: href({ page: query.page + 1 }),
                disabled: query.page >= pages,
              },
            ]}
          />
        </div>
      </Card>
      <BookingDrawer
        details={details ? bookingDetailsView(details, timeZone) : null}
        closeHref={href({})}
        eventTypes={eventTypes}
        timeZone={timeZone}
      />
    </>
  );
}
