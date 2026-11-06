"use client";

import { useActionState, useEffect, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, describedBy, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { locationKinds, locationMeta, type LocationKind } from "@/lib/event-types";
import { formatDateTime, formatTime, formatTimeRange, isoDateInZone } from "@/lib/format";
import { timeToMinutes } from "@/lib/time";
import {
  checkConflictsAction,
  saveManualBookingAction,
  type ManualBookingState,
} from "@/server/actions/bookings";
import { type ConflictView } from "@/lib/validation/manual-booking";

export type BookingDraft = {
  id: string | null;
  title: string;
  eventTypeId: string | null;
  date: string;
  time: string;
  durationMinutes: number;
  inviteeName: string;
  inviteeEmail: string;
  locationKind: LocationKind;
  locationValue: string;
  hostNotes: string;
};

export type EventTypeOption = {
  id: string;
  name: string;
  durationMinutes: number;
  locationKind: LocationKind;
  locationValue: string | null;
};

type LiveCheck = { key: string; conflicts: ConflictView[]; suggestions: string[] };

const sourceLabels: Record<ConflictView["source"], string> = {
  booking: "Spotkanie Slotly",
  google: "Wydarzenie Google",
  focus: "Blok skupienia",
};

export function ConflictList({
  conflicts,
  timeZone,
}: {
  conflicts: ConflictView[];
  timeZone: string;
}) {
  return (
    <ul className="mt-1 grid gap-0.5">
      {conflicts.slice(0, 4).map((conflict) => (
        <li key={`${conflict.source}-${conflict.start}`}>
          {conflict.title ?? sourceLabels[conflict.source]} ·{" "}
          {formatTimeRange(new Date(conflict.start), new Date(conflict.end), timeZone)}
          {conflict.kind === "buffer" && " (bufor)"}
        </li>
      ))}
    </ul>
  );
}

export function BookingDialog({
  open,
  onClose,
  initial,
  eventTypes,
  timeZone,
}: {
  open: boolean;
  onClose: () => void;
  initial: BookingDraft;
  eventTypes: EventTypeOption[];
  timeZone: string;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial.id ? "Edytuj spotkanie" : "Wybierz najlepszy termin"}
      eyebrow={initial.id ? "Spotkanie" : "Nowe spotkanie"}
      icon="wand"
    >
      {open && (
        <BookingForm
          key={`${initial.id ?? "new"}-${initial.date}-${initial.time}`}
          initial={initial}
          eventTypes={eventTypes}
          timeZone={timeZone}
          onDone={onClose}
        />
      )}
    </Dialog>
  );
}

function BookingForm({
  initial,
  eventTypes,
  timeZone,
  onDone,
}: {
  initial: BookingDraft;
  eventTypes: EventTypeOption[];
  timeZone: string;
  onDone: () => void;
}) {
  const toast = useToast();
  const [draft, setDraft] = useState(initial);
  const [notifyInvitee, setNotifyInvitee] = useState(true);
  const [acknowledge, setAcknowledge] = useState(false);
  const [live, setLive] = useState<LiveCheck | null>(null);

  const [state, action] = useActionState<ManualBookingState, FormData>(
    async (previous, formData) => {
      const result = await saveManualBookingAction(previous, formData);
      if (result?.ok) {
        toast.success(result.data.created ? "Spotkanie utworzone." : "Zmiany zapisane.");
        onDone();
      }
      return result;
    },
    null,
  );
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};

  const minutes = timeToMinutes(draft.time);
  const checkKey = `${draft.date}|${draft.time}|${draft.durationMinutes}|${draft.eventTypeId ?? ""}`;
  useEffect(() => {
    if (minutes === null || !draft.date || draft.durationMinutes < 5) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = await checkConflictsAction({
        date: draft.date,
        time: draft.time,
        durationMinutes: draft.durationMinutes,
        bookingId: draft.id,
        eventTypeId: draft.eventTypeId,
      });
      if (!cancelled && result.ok) setLive({ key: checkKey, ...result.data });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    checkKey,
    minutes,
    draft.date,
    draft.time,
    draft.durationMinutes,
    draft.id,
    draft.eventTypeId,
  ]);

  const current = live?.key === checkKey ? live : null;
  const conflicts = current?.conflicts ?? (state && !state.ok ? state.conflicts : undefined) ?? [];
  const suggestions =
    current?.suggestions ?? (state && !state.ok ? state.suggestions : undefined) ?? [];
  const hardConflict = conflicts.some(
    (conflict) => conflict.kind === "overlap" && conflict.source === "booking",
  );

  function update<K extends keyof BookingDraft>(key: K, value: BookingDraft[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    if (key === "date" || key === "time" || key === "durationMinutes") setAcknowledge(false);
  }

  function chooseEventType(id: string) {
    const eventType = eventTypes.find((item) => item.id === id);
    setDraft((previous) =>
      eventType
        ? {
            ...previous,
            eventTypeId: eventType.id,
            title: previous.title || eventType.name,
            durationMinutes: eventType.durationMinutes,
            locationKind: eventType.locationKind,
            locationValue: eventType.locationValue ?? "",
          }
        : { ...previous, eventTypeId: null },
    );
  }

  function applySuggestion(iso: string) {
    const date = new Date(iso);
    setDraft((previous) => ({
      ...previous,
      date: isoDateInZone(date, timeZone),
      time: formatTime(date, timeZone),
    }));
    setAcknowledge(false);
  }

  const payload = JSON.stringify({
    ...draft,
    notifyInvitee,
    acknowledgeConflicts: acknowledge,
  });
  const location = locationMeta[draft.locationKind];

  return (
    <form action={action} noValidate>
      <input type="hidden" name="payload" value={payload} />
      {conflicts.length > 0 && (
        <Alert
          tone={hardConflict ? "error" : "warning"}
          title={
            hardConflict
              ? "Ten termin jest już zajęty przez inne spotkanie"
              : "Wykryliśmy możliwy konflikt"
          }
          live
          className="mb-5"
        >
          <ConflictList conflicts={conflicts} timeZone={timeZone} />
        </Alert>
      )}
      {state && !state.ok && conflicts.length === 0 && (
        <Alert tone="error" title={state.error} live className="mb-5" />
      )}

      <Field id="booking-title" label="Tytuł spotkania" error={errors.title}>
        <Input
          id="booking-title"
          value={draft.title}
          onChange={(event) => update("title", event.target.value)}
          invalid={Boolean(errors.title)}
          aria-describedby={describedBy("booking-title", errors.title)}
        />
      </Field>
      {eventTypes.length > 0 && (
        <Field id="booking-type" label="Typ wydarzenia" optional>
          <Select
            id="booking-type"
            value={draft.eventTypeId ?? ""}
            onChange={(event) => chooseEventType(event.target.value)}
          >
            <option value="">Bez typu</option>
            {eventTypes.map((eventType) => (
              <option key={eventType.id} value={eventType.id}>
                {eventType.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-[1.4fr_1fr_1fr]">
        <Field
          id="booking-date"
          label="Data"
          error={errors.date}
          className="col-span-2 sm:col-span-1"
        >
          <Input
            id="booking-date"
            type="date"
            value={draft.date}
            onChange={(event) => update("date", event.target.value)}
            invalid={Boolean(errors.date)}
            aria-describedby={describedBy("booking-date", errors.date)}
          />
        </Field>
        <Field id="booking-time" label="Godzina" error={errors.time}>
          <Input
            id="booking-time"
            type="time"
            step={300}
            value={draft.time}
            onChange={(event) => update("time", event.target.value)}
            invalid={Boolean(errors.time)}
            aria-describedby={describedBy("booking-time", errors.time)}
          />
        </Field>
        <Field id="booking-duration" label="Czas (min)" error={errors.durationMinutes}>
          <Input
            id="booking-duration"
            type="number"
            min={5}
            max={720}
            step={5}
            value={draft.durationMinutes}
            onChange={(event) => update("durationMinutes", Number(event.target.value))}
            invalid={Boolean(errors.durationMinutes)}
            aria-describedby={describedBy("booking-duration", errors.durationMinutes)}
          />
        </Field>
      </div>

      {suggestions.length > 0 && (
        <fieldset className="mb-5">
          <legend className="mb-1.5 text-xs font-semibold">Polecane terminy</legend>
          <div className="grid gap-2">
            {suggestions.map((iso) => (
              <button
                key={iso}
                type="button"
                onClick={() => applySuggestion(iso)}
                className="flex min-h-11 items-center gap-2.5 rounded-md border border-dashed border-teal-500 bg-teal-50 px-3 text-left text-teal-700 hover:bg-teal-100"
              >
                <Icon name="sparkles" size={16} />
                <span className="grid">
                  <strong className="text-xs">{formatDateTime(new Date(iso), timeZone)}</strong>
                  <small className="text-2xs">{draft.durationMinutes} min</small>
                </span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid gap-x-3 sm:grid-cols-2">
        <Field id="booking-invitee" label="Uczestnik" error={errors.inviteeName}>
          <Input
            id="booking-invitee"
            autoComplete="off"
            value={draft.inviteeName}
            onChange={(event) => update("inviteeName", event.target.value)}
            invalid={Boolean(errors.inviteeName)}
            aria-describedby={describedBy("booking-invitee", errors.inviteeName)}
          />
        </Field>
        <Field id="booking-email" label="E-mail uczestnika" error={errors.inviteeEmail}>
          <Input
            id="booking-email"
            type="email"
            autoComplete="off"
            value={draft.inviteeEmail}
            onChange={(event) => update("inviteeEmail", event.target.value)}
            invalid={Boolean(errors.inviteeEmail)}
            aria-describedby={describedBy("booking-email", errors.inviteeEmail)}
          />
        </Field>
      </div>
      <div className={cn("grid gap-x-3", location.valueLabel && "sm:grid-cols-2")}>
        <Field id="booking-location" label="Miejsce">
          <Select
            id="booking-location"
            value={draft.locationKind}
            onChange={(event) => update("locationKind", event.target.value as LocationKind)}
          >
            {locationKinds.map((kind) => (
              <option key={kind} value={kind}>
                {locationMeta[kind].label}
              </option>
            ))}
          </Select>
        </Field>
        {location.valueLabel && (
          <Field
            id="booking-location-value"
            label={location.valueLabel}
            error={errors.locationValue}
          >
            <Input
              id="booking-location-value"
              value={draft.locationValue}
              placeholder={location.placeholder}
              onChange={(event) => update("locationValue", event.target.value)}
              invalid={Boolean(errors.locationValue)}
              aria-describedby={describedBy("booking-location-value", errors.locationValue)}
            />
          </Field>
        )}
      </div>
      <Field
        id="booking-notes"
        label="Notatki (widoczne tylko dla Ciebie)"
        optional
        error={errors.hostNotes}
      >
        <Textarea
          id="booking-notes"
          rows={2}
          value={draft.hostNotes}
          onChange={(event) => update("hostNotes", event.target.value)}
        />
      </Field>
      <label className="mb-3 flex items-center gap-2 text-xs">
        <Checkbox
          checked={notifyInvitee}
          onChange={(event) => setNotifyInvitee(event.target.checked)}
        />
        Wyślij uczestnikowi e-mail z potwierdzeniem
      </label>
      {conflicts.length > 0 && !hardConflict && (
        <label className="mb-3 flex items-center gap-2 text-xs font-semibold text-warning">
          <Checkbox
            checked={acknowledge}
            onChange={(event) => setAcknowledge(event.target.checked)}
          />
          Rozumiem — utwórz mimo konfliktu
        </label>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
        <Button variant="ghost" onClick={onDone}>
          Anuluj
        </Button>
        <SubmitButton
          size="m"
          icon="calendar"
          disabled={hardConflict || (conflicts.length > 0 && !acknowledge)}
        >
          {draft.id ? "Zapisz zmiany" : "Utwórz spotkanie"}
        </SubmitButton>
      </div>
    </form>
  );
}
