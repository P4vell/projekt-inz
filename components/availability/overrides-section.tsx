"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { describedBy, Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { TimeRangeInput } from "@/components/ui/time-input";
import { useToast } from "@/components/ui/toast";
import { formatIsoDateRange } from "@/lib/format";
import { minutesToTime } from "@/lib/time";
import {
  addOverrideAction,
  deleteOverrideAction,
  type AvailabilityFormState,
} from "@/server/actions/availability";

export type OverrideView = {
  id: string;
  startDate: string;
  endDate: string;
  isUnavailable: boolean;
  ranges: Array<{ start: number; end: number }>;
  label: string | null;
};

function AddOverrideDialog({
  scheduleId,
  today,
  open,
  onClose,
}: {
  scheduleId: string;
  today: string;
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const [state, action] = useActionState<AvailabilityFormState, FormData>(addOverrideAction, null);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [isUnavailable, setUnavailable] = useState(true);
  const [ranges, setRanges] = useState([{ start: 9 * 60, end: 13 * 60 }]);
  const [label, setLabel] = useState("");
  const handled = useRef(state);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  useEffect(() => {
    if (state === handled.current) return;
    handled.current = state;
    if (state?.ok) {
      toast.success("Wyjątek dodany.");
      onClose();
    }
  }, [state, toast, onClose]);

  return (
    <Dialog open={open} onClose={onClose} title="Dodaj wyjątek">
      <form action={action} noValidate>
        <input
          type="hidden"
          name="payload"
          value={JSON.stringify({
            scheduleId,
            startDate,
            endDate: endDate < startDate ? startDate : endDate,
            isUnavailable,
            ranges: isUnavailable ? [] : ranges,
            label: label || undefined,
          })}
        />
        {state && !state.ok && !errors && (
          <Alert tone="error" title={state.error} className="mb-4" live />
        )}
        <div className="grid gap-x-4 sm:grid-cols-2">
          <Field id="override-start" label="Od" error={errors?.startDate}>
            <Input
              id="override-start"
              type="date"
              min={today}
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              invalid={Boolean(errors?.startDate)}
              aria-describedby={describedBy("override-start", errors?.startDate)}
            />
          </Field>
          <Field id="override-end" label="Do" error={errors?.endDate}>
            <Input
              id="override-end"
              type="date"
              min={startDate}
              value={endDate < startDate ? startDate : endDate}
              onChange={(event) => setEndDate(event.target.value)}
              invalid={Boolean(errors?.endDate)}
              aria-describedby={describedBy("override-end", errors?.endDate)}
            />
          </Field>
        </div>
        <fieldset className="mb-5 grid gap-2">
          <legend className="mb-2 text-xs font-semibold">Dostępność w tym czasie</legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="kind"
              checked={isUnavailable}
              onChange={() => setUnavailable(true)}
              className="accent-primary-600"
            />
            Niedostępny przez cały dzień
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="kind"
              checked={!isUnavailable}
              onChange={() => setUnavailable(false)}
              className="accent-primary-600"
            />
            Niestandardowe godziny
          </label>
          {!isUnavailable && (
            <div className="mt-2 grid gap-2 pl-6">
              {ranges.map((range, index) => (
                <div key={index} className="flex items-center gap-1">
                  <TimeRangeInput
                    label={`Przedział ${index + 1}`}
                    start={range.start}
                    end={range.end}
                    invalid={Boolean(errors?.ranges)}
                    onChange={(next) =>
                      setRanges(ranges.map((value, i) => (i === index ? next : value)))
                    }
                  />
                  {ranges.length > 1 && (
                    <IconButton
                      icon="x"
                      size={17}
                      label={`Usuń przedział ${index + 1}`}
                      onClick={() => setRanges(ranges.filter((_, i) => i !== index))}
                    />
                  )}
                </div>
              ))}
              {errors?.ranges && (
                <p role="alert" className="text-2xs text-error">
                  {errors.ranges}
                </p>
              )}
              <Button
                variant="ghost"
                size="s"
                icon="plus"
                className="w-max"
                onClick={() => {
                  const last = ranges[ranges.length - 1];
                  const start = Math.min((last?.end ?? 780) + 60, 1380);
                  setRanges([...ranges, { start, end: Math.min(start + 60, 1440) }]);
                }}
              >
                Dodaj przedział
              </Button>
            </div>
          )}
        </fieldset>
        <Field id="override-label" label="Opis" optional>
          <Input
            id="override-label"
            value={label}
            maxLength={80}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Np. Urlop"
          />
        </Field>
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button variant="ghost" onClick={onClose}>
            Anuluj
          </Button>
          <SubmitButton size="m" icon="check">
            Dodaj wyjątek
          </SubmitButton>
        </div>
      </form>
    </Dialog>
  );
}

export function OverridesSection({
  scheduleId,
  overrides,
  today,
}: {
  scheduleId: string;
  overrides: OverrideView[];
  today: string;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [dialogKey, setDialogKey] = useState(0);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  return (
    <div className="mt-7 border-t border-border pt-6">
      <SectionHeading
        title="Wyjątki dat"
        description="Urlopy, dni wolne i niestandardowe godziny."
        action={
          <Button
            variant="secondary"
            size="s"
            icon="plus"
            onClick={() => {
              setDialogKey((value) => value + 1);
              setOpen(true);
            }}
          >
            Dodaj wyjątek
          </Button>
        }
      />
      {overrides.length === 0 ? (
        <p className="mt-4 rounded-md border border-dashed border-border p-4 text-center text-xs text-text-muted">
          Brak wyjątków. Dodaj urlop lub dzień z innymi godzinami pracy.
        </p>
      ) : (
        <ul className="mt-3 grid gap-3">
          {overrides.map((override) => (
            <li
              key={override.id}
              className="flex items-center gap-3 rounded-md border border-border p-3.5"
              aria-busy={pendingId === override.id || undefined}
            >
              <Icon name="calendar" className="shrink-0 text-text-secondary" />
              <div className="grid min-w-0 flex-1">
                <strong className="text-xs">
                  {formatIsoDateRange(override.startDate, override.endDate)}
                </strong>
                <span className="text-2xs text-text-muted">
                  {[
                    override.label,
                    override.isUnavailable
                      ? "Niedostępny"
                      : override.ranges
                          .map(
                            (range) => `${minutesToTime(range.start)}–${minutesToTime(range.end)}`,
                          )
                          .join(", "),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </div>
              <Badge tone={override.isUnavailable ? "muted" : "primary"}>
                {override.isUnavailable ? "Dzień wolny" : "Inne godziny"}
              </Badge>
              <IconButton
                icon="trash"
                size={18}
                label={`Usuń wyjątek ${formatIsoDateRange(override.startDate, override.endDate)}`}
                disabled={pendingId === override.id}
                className="hover:text-error"
                onClick={() => {
                  setPendingId(override.id);
                  startTransition(async () => {
                    const result = await deleteOverrideAction(override.id);
                    setPendingId(null);
                    if (result.ok) toast.success("Wyjątek usunięty.");
                    else toast.error(result.error);
                  });
                }}
              />
            </li>
          ))}
        </ul>
      )}
      <AddOverrideDialog
        key={dialogKey}
        scheduleId={scheduleId}
        today={today}
        open={open}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}
