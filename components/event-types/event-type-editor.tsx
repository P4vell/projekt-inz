"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { Card, SectionHeading } from "@/components/ui/card";
import { ChoiceChips } from "@/components/ui/choice-chips";
import {
  describedBy,
  Field,
  Input,
  InputPrefix,
  prefixedInputClasses,
  Select,
  Textarea,
} from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import {
  durationPresets,
  eventTypeColorClasses,
  eventTypeColors,
  locationKinds,
  locationMeta,
  type EventTypeColor,
  type LocationKind,
} from "@/lib/event-types";
import { formatDuration } from "@/lib/time";
import { slugify } from "@/lib/validation/slug";
import { saveEventTypeAction, type EventTypeFormState } from "@/server/actions/event-types";
import { QuestionsBuilder, type QuestionDraft } from "./questions-builder";

export type EventTypeDraft = {
  name: string;
  slug: string;
  description: string;
  durationMinutes: number;
  color: EventTypeColor;
  locationKind: LocationKind;
  locationValue: string;
  scheduleId: string | null;
  minimumNoticeMinutes: number;
  bookingWindowDays: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  maxBookingsPerDay: number | null;
  slotIntervalMinutes: number | null;
  requiresConfirmation: boolean;
  isActive: boolean;
  questions: QuestionDraft[];
};

const noticeOptions = [0, 30, 60, 120, 240, 720, 1440, 2880, 10080];
const bufferOptions = [0, 5, 10, 15, 30, 45, 60];
const intervalOptions = [5, 10, 15, 20, 30, 45, 60, 90, 120];

function noticeLabel(minutes: number): string {
  if (minutes === 0) return "Bez minimalnego wyprzedzenia";
  if (minutes === 10080) return "1 tydzień";
  if (minutes >= 1440) return `${minutes / 1440} ${minutes === 1440 ? "dzień" : "dni"}`;
  return formatDuration(minutes);
}

function NumberField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  suffix,
  placeholder,
  error,
  hint,
}: {
  id: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  min: number;
  max: number;
  suffix?: string;
  placeholder?: string;
  error?: string;
  hint?: string;
}) {
  return (
    <Field id={id} label={label} error={error} hint={hint} className="mb-0">
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          value={value ?? ""}
          placeholder={placeholder}
          onChange={(event) =>
            onChange(event.target.value === "" ? null : Math.round(Number(event.target.value)))
          }
          invalid={Boolean(error)}
          aria-describedby={describedBy(id, error, hint)}
          className="w-28"
        />
        {suffix && <span className="text-xs text-text-muted">{suffix}</span>}
      </div>
    </Field>
  );
}

export function EventTypeEditor({
  eventTypeId,
  initial,
  schedules,
  publicPrefix,
}: {
  eventTypeId: string | null;
  initial: EventTypeDraft;
  schedules: Array<{ id: string; name: string; isDefault: boolean }>;
  publicPrefix: string;
}) {
  const [state, action] = useActionState<EventTypeFormState, FormData>(saveEventTypeAction, null);
  const [draft, setDraft] = useState(initial);
  const [slugEdited, setSlugEdited] = useState(Boolean(eventTypeId));
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const isCustomDuration = !(durationPresets as readonly number[]).includes(draft.durationMinutes);
  const location = locationMeta[draft.locationKind];

  function set<K extends keyof EventTypeDraft>(key: K, value: EventTypeDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  const payload = JSON.stringify({
    ...draft,
    questions: draft.questions.map(({ key: _key, ...question }) => question),
  });

  return (
    <form action={action} className="grid gap-5 pb-24 sm:pb-0" noValidate>
      <input type="hidden" name="payload" value={payload} />
      {eventTypeId && <input type="hidden" name="id" value={eventTypeId} />}
      {state && !state.ok && (
        <Alert tone="error" title={state.error} live>
          {errors && "Sprawdź pola oznaczone na czerwono."}
        </Alert>
      )}

      <Card className="p-4 sm:p-6">
        <SectionHeading
          title="Podstawowe informacje"
          description="Widoczne na stronie rezerwacji."
        />
        <div className="mt-5">
          <Field id="name" label="Nazwa" error={errors?.name}>
            <Input
              id="name"
              value={draft.name}
              onChange={(event) => {
                const name = event.target.value;
                setDraft((current) => ({
                  ...current,
                  name,
                  slug: slugEdited ? current.slug : slugify(name),
                }));
              }}
              placeholder="Np. Konsultacja wstępna"
              invalid={Boolean(errors?.name)}
              aria-describedby={describedBy("name", errors?.name)}
            />
          </Field>
          <Field id="slug" label="Adres linku" error={errors?.slug}>
            <InputPrefix prefix={publicPrefix} status={errors?.slug ? "invalid" : undefined}>
              <input
                id="slug"
                value={draft.slug}
                onChange={(event) => {
                  setSlugEdited(true);
                  set("slug", event.target.value.toLowerCase());
                }}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={Boolean(errors?.slug) || undefined}
                aria-describedby={describedBy("slug", errors?.slug)}
                className={prefixedInputClasses}
              />
            </InputPrefix>
          </Field>
          <Field id="description" label="Opis" optional error={errors?.description}>
            <Textarea
              id="description"
              rows={3}
              value={draft.description}
              onChange={(event) => set("description", event.target.value)}
              placeholder="Krótko opisz, czego dotyczy spotkanie."
              invalid={Boolean(errors?.description)}
              aria-describedby={describedBy("description", errors?.description)}
            />
          </Field>
          <div className="mb-5 grid gap-2">
            <span className="text-xs font-semibold">Czas trwania</span>
            <div className="flex flex-wrap items-center gap-2">
              <ChoiceChips
                name="durationPreset"
                legend="Czas trwania"
                value={isCustomDuration ? "custom" : String(draft.durationMinutes)}
                onChange={(value) => {
                  if (value !== "custom") set("durationMinutes", Number(value));
                }}
                choices={[
                  ...durationPresets.map((minutes) => ({
                    value: String(minutes),
                    label: formatDuration(minutes),
                  })),
                ]}
              />
              <label className="flex items-center gap-2 text-xs text-text-secondary">
                lub
                <Input
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  aria-label="Własny czas trwania w minutach"
                  value={draft.durationMinutes}
                  onChange={(event) =>
                    set("durationMinutes", Math.round(Number(event.target.value)))
                  }
                  invalid={Boolean(errors?.durationMinutes)}
                  className="h-8 w-20"
                />
                min
              </label>
            </div>
            {errors?.durationMinutes && (
              <p role="alert" className="text-2xs text-error">
                {errors.durationMinutes}
              </p>
            )}
          </div>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-xs font-semibold">Kolor</legend>
            <div className="flex flex-wrap gap-2">
              {eventTypeColors.map((color) => (
                <label key={color} className="relative">
                  <input
                    type="radio"
                    name="colorChoice"
                    value={color}
                    checked={draft.color === color}
                    onChange={() => set("color", color)}
                    className="peer sr-only"
                  />
                  <span className="sr-only">{eventTypeColorClasses[color].label}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "block size-8 rounded-full border-2 border-surface shadow-[0_0_0_1px_var(--color-border)] peer-checked:shadow-[0_0_0_2px_var(--color-text)] peer-focus-visible:focus-ring",
                      eventTypeColorClasses[color].solid,
                    )}
                  />
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </Card>

      <Card className="p-4 sm:p-6">
        <SectionHeading title="Miejsce spotkania" />
        <div className="mt-5 grid gap-4">
          <ChoiceChips
            name="locationKindChoice"
            legend="Miejsce spotkania"
            value={draft.locationKind}
            onChange={(value) => set("locationKind", value as LocationKind)}
            choices={locationKinds.map((kind) => ({
              value: kind,
              label: locationMeta[kind].label,
            }))}
          />
          {draft.locationKind === "google_meet" ? (
            <p className="text-xs text-text-secondary">
              Link Google Meet wygenerujemy automatycznie przy każdej rezerwacji, jeśli kalendarz
              Google jest połączony.
            </p>
          ) : (
            <Field
              id="locationValue"
              label={location.valueLabel ?? "Szczegóły"}
              error={errors?.locationValue}
              className="mb-0"
            >
              <Input
                id="locationValue"
                value={draft.locationValue}
                onChange={(event) => set("locationValue", event.target.value)}
                placeholder={location.placeholder}
                type={
                  draft.locationKind === "custom_url"
                    ? "url"
                    : draft.locationKind === "phone"
                      ? "tel"
                      : "text"
                }
                invalid={Boolean(errors?.locationValue)}
                aria-describedby={describedBy("locationValue", errors?.locationValue)}
              />
            </Field>
          )}
        </div>
      </Card>

      <Card className="p-4 sm:p-6">
        <SectionHeading
          title="Zasady rezerwacji"
          description="Kiedy i jak często można rezerwować ten typ spotkania."
        />
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <Field id="scheduleId" label="Harmonogram dostępności" className="mb-0">
            <Select
              id="scheduleId"
              value={draft.scheduleId ?? ""}
              onChange={(event) => set("scheduleId", event.target.value || null)}
            >
              <option value="">Domyślny harmonogram</option>
              {schedules.map((schedule) => (
                <option key={schedule.id} value={schedule.id}>
                  {schedule.name}
                  {schedule.isDefault ? " (domyślny)" : ""}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="minimumNotice" label="Minimalne wyprzedzenie" className="mb-0">
            <Select
              id="minimumNotice"
              value={draft.minimumNoticeMinutes}
              onChange={(event) => set("minimumNoticeMinutes", Number(event.target.value))}
            >
              {[...new Set([...noticeOptions, draft.minimumNoticeMinutes])]
                .sort((a, b) => a - b)
                .map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {noticeLabel(minutes)}
                  </option>
                ))}
            </Select>
          </Field>
          <NumberField
            id="bookingWindowDays"
            label="Rezerwacje z wyprzedzeniem do"
            value={draft.bookingWindowDays}
            onChange={(value) => set("bookingWindowDays", value ?? 1)}
            min={1}
            max={365}
            suffix="dni"
            error={errors?.bookingWindowDays}
          />
          <NumberField
            id="maxBookingsPerDay"
            label="Limit spotkań dziennie"
            value={draft.maxBookingsPerDay}
            onChange={(value) => set("maxBookingsPerDay", value)}
            min={1}
            max={50}
            placeholder="Bez limitu"
            error={errors?.maxBookingsPerDay}
          />
          <Field id="bufferBefore" label="Bufor przed spotkaniem" className="mb-0">
            <Select
              id="bufferBefore"
              value={draft.bufferBeforeMinutes}
              onChange={(event) => set("bufferBeforeMinutes", Number(event.target.value))}
            >
              {bufferOptions.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes === 0 ? "Brak" : `${minutes} min`}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="bufferAfter" label="Bufor po spotkaniu" className="mb-0">
            <Select
              id="bufferAfter"
              value={draft.bufferAfterMinutes}
              onChange={(event) => set("bufferAfterMinutes", Number(event.target.value))}
            >
              {bufferOptions.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {minutes === 0 ? "Brak" : `${minutes} min`}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            id="slotInterval"
            label="Odstęp między proponowanymi terminami"
            className="mb-0 sm:col-span-2"
          >
            <Select
              id="slotInterval"
              value={draft.slotIntervalMinutes ?? ""}
              onChange={(event) =>
                set("slotIntervalMinutes", event.target.value ? Number(event.target.value) : null)
              }
              className="sm:w-1/2"
            >
              <option value="">Równy czasowi trwania</option>
              {intervalOptions.map((minutes) => (
                <option key={minutes} value={minutes}>
                  Co {formatDuration(minutes)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </Card>

      <Card className="p-4 sm:p-6">
        <SectionHeading
          title="Pytania do rezerwującego"
          description="Dodatkowe informacje, które zbierzesz przy rezerwacji."
        />
        <div className="mt-5">
          <QuestionsBuilder
            questions={draft.questions}
            onChange={(questions) => set("questions", questions)}
            errors={errors}
          />
        </div>
      </Card>

      <Card className="grid gap-4 p-4 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span id="requiresConfirmation-label" className="block text-sm font-semibold">
              Wymagaj mojego potwierdzenia
            </span>
            <span className="text-2xs text-text-muted">
              Rezerwacje trafią do zakładki „Oczekujące” i zablokują termin do czasu decyzji.
            </span>
          </div>
          <Switch
            checked={draft.requiresConfirmation}
            onCheckedChange={(value) => set("requiresConfirmation", value)}
            labelledBy="requiresConfirmation-label"
          />
        </div>
        <div className="flex items-start justify-between gap-4 border-t border-border pt-4">
          <div>
            <span id="isActive-label" className="block text-sm font-semibold">
              Aktywny
            </span>
            <span className="text-2xs text-text-muted">
              Wyłączony typ nie jest widoczny na Twojej stronie i nie można go zarezerwować.
            </span>
          </div>
          <Switch
            checked={draft.isActive}
            onCheckedChange={(value) => set("isActive", value)}
            labelledBy="isActive-label"
          />
        </div>
      </Card>

      <div className="fixed inset-x-0 bottom-(--height-bottom-nav) z-10 flex justify-end gap-2 border-t border-border bg-surface px-4 py-3 sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <ButtonLink href="/app/event-types" variant="ghost">
          Anuluj
        </ButtonLink>
        <SubmitButton size="m" icon="check">
          {eventTypeId ? "Zapisz zmiany" : "Utwórz typ wydarzenia"}
        </SubmitButton>
      </div>
    </form>
  );
}
