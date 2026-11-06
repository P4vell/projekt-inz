"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { describedBy, Field, Input, Select } from "@/components/ui/field";
import { createScheduleAction, type AvailabilityFormState } from "@/server/actions/availability";

export function NewScheduleButton({
  defaultTimeZone,
  timeZones,
}: {
  defaultTimeZone: string;
  timeZones: Array<{ value: string; label: string }>;
}) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<AvailabilityFormState, FormData>(
    createScheduleAction,
    null,
  );
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const values = state && !state.ok ? state.values : undefined;

  return (
    <>
      <Button icon="plus" onClick={() => setOpen(true)}>
        <span className="sr-only sm:not-sr-only">Nowy harmonogram</span>
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Nowy harmonogram">
        <form action={action} noValidate>
          {state && !state.ok && !errors && (
            <Alert tone="error" title={state.error} className="mb-4" live />
          )}
          <Field id="new-schedule-name" label="Nazwa" error={errors?.name}>
            <Input
              id="new-schedule-name"
              name="name"
              defaultValue={values?.name}
              placeholder="Np. Korepetycje wieczorne"
              invalid={Boolean(errors?.name)}
              aria-describedby={describedBy("new-schedule-name", errors?.name)}
              autoFocus
            />
          </Field>
          <Field id="new-schedule-tz" label="Strefa czasowa" error={errors?.timeZone}>
            <Select
              id="new-schedule-tz"
              name="timeZone"
              defaultValue={values?.timeZone ?? defaultTimeZone}
            >
              {timeZones.map((zone) => (
                <option key={zone.value} value={zone.value}>
                  {zone.label}
                </option>
              ))}
            </Select>
          </Field>
          <p className="mb-5 text-2xs text-text-muted">
            Zaczniemy od godzin pon.–pt. 9:00–17:00. Zmienisz je po utworzeniu.
          </p>
          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Anuluj
            </Button>
            <SubmitButton size="m" icon="plus">
              Utwórz
            </SubmitButton>
          </div>
        </form>
      </Dialog>
    </>
  );
}
