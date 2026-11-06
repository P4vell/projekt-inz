"use client";

import { useState } from "react";
import {
  BookingDialog,
  type BookingDraft,
  type EventTypeOption,
} from "@/components/bookings/booking-dialog";
import { emptyDraft } from "@/components/bookings/new-booking-button";
import { Button } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";

export type SmartSlotView = {
  start: string;
  score: number;
  reasons: string[];
  tile: { weekday: string; day: string; month: string };
  dayLabel: string;
  timeLabel: string;
};

function DateTile({ tile }: { tile: SmartSlotView["tile"] }) {
  return (
    <div
      aria-hidden
      className="grid h-16 w-13 shrink-0 place-content-center rounded-md border border-teal-100 bg-teal-50 text-center text-teal-700"
    >
      <span className="text-2xs font-bold">{tile.weekday}</span>
      <strong className="text-xl leading-6 tabular-nums">{tile.day}</strong>
      <small className="text-2xs font-bold">{tile.month}</small>
    </div>
  );
}

export function SmartPanel({
  slots,
  eventTypes,
  timeZone,
}: {
  slots: SmartSlotView[];
  eventTypes: EventTypeOption[];
  timeZone: string;
}) {
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [best, ...others] = slots;

  const book = (slot: SmartSlotView) =>
    setDraft(emptyDraft(new Date(slot.start), timeZone, eventTypes));

  return (
    <section
      aria-labelledby="smart-panel-heading"
      className="relative mb-6 overflow-hidden rounded-xl border border-[color-mix(in_srgb,var(--color-teal-500)_32%,var(--color-border))] bg-linear-135 from-teal-50 to-surface to-48% p-4 sm:p-6"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute -top-30 -right-20 size-55 rounded-full bg-[color-mix(in_srgb,var(--color-teal-100)_65%,transparent)]"
      />
      <div className="relative flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-teal-600 text-white sm:size-10">
          <Icon name="sparkles" />
        </span>
        <div className="min-w-0">
          <Eyebrow>Inteligentny plan dnia</Eyebrow>
          <h2 id="smart-panel-heading" className="text-md font-semibold sm:text-lg">
            Najlepszy czas na spotkanie
          </h2>
        </div>
        {best && (
          <div className="ml-auto flex h-10 w-14 items-baseline justify-center rounded-full border border-teal-100 bg-surface pt-2 text-teal-700 sm:w-16">
            <strong className="text-lg leading-none">{best.score}</strong>
            <span className="text-2xs">/100</span>
            <span className="sr-only"> punktów dopasowania</span>
          </div>
        )}
      </div>

      {best ? (
        <>
          <p className="relative mt-3 mb-4 text-sm text-text-secondary sm:mb-5 sm:ml-13">
            Na podstawie Twojego kalendarza, preferencji i rytmu pracy ten termin najmniej zakłóci
            Twój dzień.
          </p>
          <div className="relative grid grid-cols-[52px_1fr] items-center gap-4 rounded-lg border border-border bg-surface p-3 sm:flex sm:p-4">
            <DateTile tile={best.tile} />
            <div className="grid min-w-0 flex-1 gap-0.5">
              <strong className="text-base">{best.dayLabel}</strong>
              <span className="flex items-center gap-1.5 text-xs text-text-secondary tabular-nums">
                <Icon name="clock" size={16} /> {best.timeLabel}
              </span>
              {best.reasons.length > 0 && (
                <small className="hidden text-2xs text-text-muted sm:block">
                  {best.reasons.join(" · ")}
                </small>
              )}
            </div>
            <Button
              variant="smart"
              size="m"
              icon="plus"
              className="col-span-2 w-full sm:w-auto"
              onClick={() => book(best)}
            >
              Dodaj spotkanie
            </Button>
          </div>
          {others.length > 0 && (
            <div className="relative mt-3 sm:ml-17">
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls="smart-panel-more"
                onClick={() => setExpanded((value) => !value)}
                className="flex min-h-8 items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline"
              >
                {expanded
                  ? "Ukryj polecane terminy"
                  : others.length === 1
                    ? "Zobacz inny polecany termin"
                    : `Zobacz ${others.length} inne polecane terminy`}
                <Icon name="arrow" size={16} className={expanded ? "-rotate-90" : "rotate-90"} />
              </button>
              {expanded && (
                <ul id="smart-panel-more" className="mt-2 grid gap-2">
                  {others.map((slot) => (
                    <li
                      key={slot.start}
                      className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-surface px-3 py-2"
                    >
                      <span className="grid min-w-0 flex-1">
                        <strong className="text-sm">{slot.dayLabel}</strong>
                        <span className="text-2xs text-text-muted tabular-nums">
                          {slot.timeLabel} · {slot.score}/100
                        </span>
                      </span>
                      <Button variant="secondary" size="s" icon="plus" onClick={() => book(slot)}>
                        Dodaj
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      ) : (
        <p className="relative mt-3 text-sm text-text-secondary sm:ml-13">
          W najbliższym tygodniu nie masz wolnych terminów w godzinach pracy. Sprawdź swoją
          dostępność.
        </p>
      )}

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
