import { type Metadata } from "next";
import { EventTypeCard } from "@/components/event-types/event-type-card";
import { ButtonLink } from "@/components/ui/button";
import { Card, PageHeading } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FlashToast } from "@/components/ui/flash-toast";
import { Icon } from "@/components/ui/icon";
import { LinkTabs } from "@/components/ui/tabs";
import { env } from "@/lib/env";
import { publicEventUrl, type LocationKind } from "@/lib/event-types";
import { requireOnboardedUser } from "@/server/auth/session";
import { countEventTypes, listEventTypes } from "@/server/services/event-types";

export const metadata: Metadata = { title: "Typy wydarzeń" };

const savedMessages = {
  created: "Typ wydarzenia utworzony.",
  updated: "Zmiany zapisane.",
};

export default async function EventTypesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string }>;
}) {
  const user = await requireOnboardedUser();
  const params = await searchParams;
  const tab = params.tab === "all" ? "all" : "active";
  const query = (params.q ?? "").trim().slice(0, 80);
  const [eventTypes, counts] = await Promise.all([
    listEventTypes(user.id, { activeOnly: tab === "active", query: query || undefined }),
    countEventTypes(user.id),
  ]);
  const appUrl = env().APP_URL;
  const tabHref = (value: string) => {
    const next = new URLSearchParams();
    if (value !== "active") next.set("tab", value);
    if (query) next.set("q", query);
    const search = next.toString();
    return search ? `/app/event-types?${search}` : "/app/event-types";
  };

  return (
    <>
      <FlashToast param="saved" messages={savedMessages} />
      <PageHeading
        eyebrow="Zarządzanie"
        title="Typy wydarzeń"
        description="Konfiguruj ofertę i publiczne linki."
        actions={
          <ButtonLink href="/app/event-types/new" icon="plus">
            <span className="sr-only sm:not-sr-only">Nowy typ wydarzenia</span>
          </ButtonLink>
        }
      />
      <Card>
        <div className="flex min-h-16 flex-wrap items-center gap-2 border-b border-border px-4 py-3">
          <LinkTabs
            label="Filtr typów wydarzeń"
            tabs={[
              {
                href: tabHref("active"),
                label: "Aktywne",
                active: tab === "active",
                count: counts.active,
              },
              {
                href: tabHref("all"),
                label: "Wszystkie",
                active: tab === "all",
                count: counts.all,
              },
            ]}
          />
          <form role="search" action="/app/event-types" className="w-full sm:w-52">
            {tab === "all" && <input type="hidden" name="tab" value="all" />}
            <label className="flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-2.5 text-text-muted focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-primary-500/45">
              <Icon name="search" size={17} />
              <span className="sr-only">Szukaj typów wydarzeń</span>
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Szukaj…"
                className="h-full min-w-0 flex-1 bg-transparent text-xs text-text outline-none"
              />
            </label>
          </form>
        </div>
        {eventTypes.length === 0 ? (
          query ? (
            <EmptyState
              icon="search"
              title="Brak wyników"
              description={`Nie znaleźliśmy typów wydarzeń pasujących do „${query}”.`}
            />
          ) : (
            <EmptyState
              icon="link"
              title={counts.all === 0 ? "Utwórz pierwszy typ wydarzenia" : "Brak aktywnych typów"}
              description="Typ wydarzenia określa czas trwania, miejsce i zasady rezerwacji. Każdy ma własny link, który możesz udostępnić."
              action={
                <ButtonLink href="/app/event-types/new" icon="plus">
                  Nowy typ wydarzenia
                </ButtonLink>
              }
            />
          )
        ) : (
          <div className="grid gap-3 p-4 md:grid-cols-2">
            {eventTypes.map((eventType) => (
              <EventTypeCard
                key={eventType.id}
                eventType={{
                  id: eventType.id,
                  name: eventType.name,
                  slug: eventType.slug,
                  durationMinutes: eventType.durationMinutes,
                  color: eventType.color,
                  locationKind: eventType.locationKind as LocationKind,
                  isActive: eventType.isActive,
                  requiresConfirmation: eventType.requiresConfirmation,
                  upcomingCount: eventType.upcomingCount,
                  publicUrl: publicEventUrl(appUrl, user.profile.slug, eventType.slug),
                }}
              />
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
