"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Alert } from "@/components/ui/alert";
import { Button, IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Menu } from "@/components/ui/menu";
import { Switch } from "@/components/ui/switch";
import { TimeRangeInput } from "@/components/ui/time-input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { weekdayName } from "@/lib/time";
import {
  deleteScheduleAction,
  saveScheduleAction,
  setDefaultScheduleAction,
  type AvailabilityFormState,
} from "@/server/actions/availability";
import { SubmitButton } from "@/components/auth/submit-button";

type Range = { start: number; end: number };
type WeekRanges = Record<number, Range[]>;

const weekdays = [1, 2, 3, 4, 5, 6, 7];

function nextRange(ranges: Range[]): Range {
  const last = ranges[ranges.length - 1];
  if (!last) return { start: 9 * 60, end: 17 * 60 };
  const start = Math.min(last.end + 60, 23 * 60);
  return { start, end: Math.min(start + 60, 1440) };
}

function CopyHoursDialog({
  open,
  onClose,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  onApply: (source: number, targets: number[]) => void;
}) {
  const [source, setSource] = useState(1);
  const [targets, setTargets] = useState<number[]>([2, 3, 4, 5]);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Kopiuj godziny"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Anuluj
          </Button>
          <Button
            icon="copy"
            disabled={targets.length === 0}
            onClick={() => {
              onApply(
                source,
                targets.filter((day) => day !== source),
              );
              onClose();
            }}
          >
            Kopiuj
          </Button>
        </>
      }
    >
      <Field id="copy-source" label="Skopiuj godziny z dnia">
        <Select
          id="copy-source"
          value={source}
          onChange={(event) => setSource(Number(event.target.value))}
        >
          {weekdays.map((day) => (
            <option key={day} value={day}>
              {weekdayName(day)}
            </option>
          ))}
        </Select>
      </Field>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-xs font-semibold">Do dni</legend>
        {weekdays
          .filter((day) => day !== source)
          .map((day) => (
            <label key={day} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={targets.includes(day)}
                onChange={(event) =>
                  setTargets((current) =>
                    event.target.checked
                      ? [...current, day]
                      : current.filter((value) => value !== day),
                  )
                }
              />
              {weekdayName(day)}
            </label>
          ))}
      </fieldset>
    </Dialog>
  );
}

export function ScheduleEditor({
  schedule,
  timeZones,
  canDelete,
}: {
  schedule: {
    id: string;
    name: string;
    timeZone: string;
    isDefault: boolean;
    rules: Array<Range & { weekday: number }>;
  };
  timeZones: Array<{ value: string; label: string }>;
  canDelete: boolean;
}) {
  const toast = useToast();
  const router = useRouter();
  const [state, action] = useActionState<AvailabilityFormState, FormData>(saveScheduleAction, null);
  const [name, setName] = useState(schedule.name);
  const [timeZone, setTimeZone] = useState(schedule.timeZone);
  const [week, setWeek] = useState<WeekRanges>(() =>
    Object.fromEntries(
      weekdays.map((day) => [
        day,
        schedule.rules
          .filter((rule) => rule.weekday === day)
          .map(({ start, end }) => ({ start, end })),
      ]),
    ),
  );
  const [copyOpen, setCopyOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();
  const lastState = useRef(state);

  useEffect(() => {
    if (state === lastState.current) return;
    lastState.current = state;
    if (state?.ok) toast.success("Harmonogram zapisany.");
  }, [state, toast]);

  const rules = weekdays.flatMap((weekday) =>
    (week[weekday] ?? []).map((range) => ({ weekday, ...range })),
  );
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const timeZoneKnown = timeZones.some((zone) => zone.value === timeZone);

  function setDay(day: number, ranges: Range[]) {
    setWeek((current) => ({ ...current, [day]: ranges }));
  }

  function invalidDay(day: number): boolean {
    const ranges = [...(week[day] ?? [])].sort((a, b) => a.start - b.start);
    return ranges.some(
      (range, index) =>
        range.end <= range.start || (index > 0 && range.start < (ranges[index - 1]?.end ?? 0)),
    );
  }

  return (
    <form action={action}>
      <input
        type="hidden"
        name="payload"
        value={JSON.stringify({ id: schedule.id, name, timeZone, rules })}
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid min-w-0 flex-1 gap-2 sm:max-w-100">
          <label htmlFor="schedule-name" className="sr-only">
            Nazwa harmonogramu
          </label>
          <Input
            id="schedule-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            invalid={Boolean(errors?.name)}
            className="h-9 border-transparent px-1 text-md font-semibold hover:border-border-strong"
          />
          <label htmlFor="schedule-tz" className="sr-only">
            Strefa czasowa
          </label>
          <Select
            id="schedule-tz"
            value={timeZone}
            onChange={(event) => setTimeZone(event.target.value)}
            className="h-8 text-xs"
          >
            {!timeZoneKnown && <option value={timeZone}>{timeZone}</option>}
            {timeZones.map((zone) => (
              <option key={zone.value} value={zone.value}>
                {zone.label}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="s" icon="copy" onClick={() => setCopyOpen(true)}>
            Kopiuj godziny
          </Button>
          <Menu
            label="Więcej akcji harmonogramu"
            items={[
              ...(!schedule.isDefault
                ? [
                    {
                      key: "default",
                      label: "Ustaw jako domyślny",
                      icon: "check" as const,
                      onSelect: () =>
                        startTransition(async () => {
                          const result = await setDefaultScheduleAction(schedule.id);
                          if (result.ok) toast.success("Ustawiono jako domyślny harmonogram.");
                          else toast.error(result.error);
                        }),
                    },
                  ]
                : []),
              ...(canDelete
                ? [
                    {
                      key: "delete",
                      label: "Usuń harmonogram",
                      icon: "trash" as const,
                      tone: "danger" as const,
                      onSelect: () => setConfirmDelete(true),
                    },
                  ]
                : []),
            ]}
          />
        </div>
      </div>

      {state && !state.ok && (
        <Alert tone="error" title={state.error} className="mt-4" live>
          {errors && Object.values(errors)[0]}
        </Alert>
      )}

      <div className="mt-5">
        {weekdays.map((day) => {
          const ranges = week[day] ?? [];
          const enabled = ranges.length > 0;
          const invalid = invalidDay(day);
          const labelId = `day-${day}-label`;
          return (
            <div
              key={day}
              className={cn(
                "grid min-h-13 grid-cols-[44px_1fr] items-start gap-2 border-t border-border py-2.5 sm:grid-cols-[44px_140px_1fr]",
                !enabled && "text-text-muted",
              )}
            >
              <div className="pt-2">
                <Switch
                  checked={enabled}
                  labelledBy={labelId}
                  onCheckedChange={(checked) => setDay(day, checked ? [nextRange([])] : [])}
                />
              </div>
              <strong id={labelId} className="pt-2 text-xs font-semibold text-text">
                {weekdayName(day)}
              </strong>
              <div className="col-span-2 grid gap-2 sm:col-span-1">
                {enabled ? (
                  ranges.map((range, index) => (
                    <div key={index} className="flex flex-wrap items-center gap-1">
                      <TimeRangeInput
                        label={`${weekdayName(day)}, przedział ${index + 1}`}
                        start={range.start}
                        end={range.end}
                        invalid={invalid}
                        onChange={(next) =>
                          setDay(
                            day,
                            ranges.map((value, i) => (i === index ? next : value)),
                          )
                        }
                      />
                      {index === 0 ? (
                        <IconButton
                          icon="plus"
                          size={17}
                          label={`Dodaj przedział: ${weekdayName(day)}`}
                          disabled={ranges.length >= 6}
                          onClick={() => setDay(day, [...ranges, nextRange(ranges)])}
                        />
                      ) : (
                        <IconButton
                          icon="x"
                          size={17}
                          label={`Usuń przedział ${index + 1}: ${weekdayName(day)}`}
                          onClick={() =>
                            setDay(
                              day,
                              ranges.filter((_, i) => i !== index),
                            )
                          }
                        />
                      )}
                    </div>
                  ))
                ) : (
                  <small className="pt-2 text-2xs">Niedostępny</small>
                )}
                {invalid && (
                  <p role="alert" className="text-2xs text-error">
                    Przedziały muszą się kończyć po rozpoczęciu i nie mogą na siebie nachodzić.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex justify-end border-t border-border pt-4">
        <SubmitButton size="m" icon="check" disabled={weekdays.some(invalidDay) || pending}>
          Zapisz harmonogram
        </SubmitButton>
      </div>

      <CopyHoursDialog
        open={copyOpen}
        onClose={() => setCopyOpen(false)}
        onApply={(source, targets) => {
          const ranges = week[source] ?? [];
          setWeek((current) => ({
            ...current,
            ...Object.fromEntries(
              targets.map((day) => [day, ranges.map((range) => ({ ...range }))]),
            ),
          }));
          toast.info("Godziny skopiowane. Zapisz harmonogram, aby zachować zmiany.");
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        title="Usunąć harmonogram?"
        confirmLabel="Usuń"
        pending={pending}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() =>
          startTransition(async () => {
            const result = await deleteScheduleAction(schedule.id);
            setConfirmDelete(false);
            if (result.ok) {
              toast.success("Harmonogram usunięty.");
              router.replace("/app/availability");
            } else toast.error(result.error);
          })
        }
      >
        <p>Typy wydarzeń korzystające z „{schedule.name}” przejdą na harmonogram domyślny.</p>
      </ConfirmDialog>
    </form>
  );
}
