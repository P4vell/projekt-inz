"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyLink } from "@/components/ui/copy-button";
import { Icon } from "@/components/ui/icon";
import { Menu } from "@/components/ui/menu";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { colorClasses, locationMeta, type LocationKind } from "@/lib/event-types";
import { formatDuration } from "@/lib/time";
import {
  deleteEventTypeAction,
  duplicateEventTypeAction,
  toggleEventTypeAction,
} from "@/server/actions/event-types";

export type EventTypeCardData = {
  id: string;
  name: string;
  slug: string;
  durationMinutes: number;
  color: string;
  locationKind: LocationKind;
  isActive: boolean;
  requiresConfirmation: boolean;
  upcomingCount: number;
  publicUrl: string;
};

function upcomingLabel(count: number): string {
  if (count === 0) return "Brak nadchodzących spotkań";
  if (count === 1) return "1 nadchodzące spotkanie";
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  const few = lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14);
  return `${count} ${few ? "nadchodzące spotkania" : "nadchodzących spotkań"}`;
}

export function EventTypeCard({ eventType }: { eventType: EventTypeCardData }) {
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const location = locationMeta[eventType.locationKind];
  const colors = colorClasses(eventType.color);

  function run(action: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(success);
      else toast.error(result.error ?? "Coś poszło nie tak.");
    });
  }

  return (
    <article
      aria-busy={pending || undefined}
      className={cn(
        "grid min-h-35 grid-cols-[40px_1fr_auto] items-start gap-2.5 rounded-lg border border-border bg-surface p-4",
        !eventType.isActive && "bg-page",
        pending && "opacity-60",
      )}
    >
      <div className={cn("grid size-10 place-items-center rounded-full", colors.soft)}>
        <Icon name={location.icon} />
      </div>
      <div className="grid min-w-0 gap-0.5">
        <h3 className="truncate text-sm font-semibold">
          <Link href={`/app/event-types/${eventType.id}`} className="hover:underline">
            {eventType.name}
          </Link>
        </h3>
        <span className="text-2xs text-text-muted">
          {formatDuration(eventType.durationMinutes)} · {location.label}
        </span>
      </div>
      <Menu
        label={`Akcje: ${eventType.name}`}
        items={[
          { key: "edit", label: "Edytuj", icon: "edit", href: `/app/event-types/${eventType.id}` },
          {
            key: "preview",
            label: "Podgląd strony rezerwacji",
            icon: "eye",
            href: eventType.publicUrl,
          },
          {
            key: "duplicate",
            label: "Duplikuj",
            icon: "copy",
            onSelect: () =>
              run(
                () => duplicateEventTypeAction(eventType.id),
                "Utworzono kopię (wyłączoną). Włącz ją, gdy będzie gotowa.",
              ),
          },
          {
            key: "toggle",
            label: eventType.isActive ? "Wyłącz" : "Włącz",
            icon: eventType.isActive ? "eye" : "check",
            onSelect: () =>
              run(
                () => toggleEventTypeAction(eventType.id, !eventType.isActive),
                eventType.isActive
                  ? "Typ wydarzenia wyłączony — nie można go rezerwować."
                  : "Typ wydarzenia włączony.",
              ),
          },
          {
            key: "delete",
            label: "Usuń",
            icon: "trash",
            tone: "danger",
            onSelect: () => setConfirmDelete(true),
          },
        ]}
      />
      <div className="col-start-2 flex flex-wrap items-center gap-1.5">
        <Badge tone={eventType.isActive ? "success" : "muted"}>
          {eventType.isActive ? "Aktywny" : "Wyłączony"}
        </Badge>
        {eventType.requiresConfirmation && <Badge tone="pending">Wymaga potwierdzenia</Badge>}
      </div>
      <span className="col-start-2 text-2xs text-text-muted">
        {upcomingLabel(eventType.upcomingCount)}
      </span>
      {eventType.isActive && (
        <CopyLink value={eventType.publicUrl} className="col-start-2">
          Kopiuj link
        </CopyLink>
      )}
      <ConfirmDialog
        open={confirmDelete}
        title="Usunąć typ wydarzenia?"
        confirmLabel="Usuń"
        pending={pending}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          startTransition(async () => {
            const result = await deleteEventTypeAction(eventType.id);
            setConfirmDelete(false);
            if (result.ok) toast.success("Typ wydarzenia usunięty.");
            else toast.error(result.error);
          });
        }}
      >
        <p>
          „{eventType.name}” zniknie z Twojej strony rezerwacji, a link przestanie działać.
          {eventType.upcomingCount > 0 &&
            ` Zaplanowane spotkania (${eventType.upcomingCount}) pozostaną w kalendarzu.`}
        </p>
      </ConfirmDialog>
    </article>
  );
}
