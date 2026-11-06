"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useBrowserTimeZone } from "@/lib/hooks/use-browser-time-zone";
import { minutesToTime, timeToMinutes } from "@/lib/time";
import { saveHoursStepAction, type OnboardingState } from "@/server/actions/onboarding";
import { OnboardingActions, OnboardingCard } from "./onboarding-card";

type Group = { enabled: boolean; start: number; end: number };
export type HourGroups = { weekdays: Group; friday: Group; weekend: Group };

const groupLabels: Record<keyof HourGroups, string> = {
  weekdays: "Pon. – Czw.",
  friday: "Piątek",
  weekend: "Sob. – Niedz.",
};

function TimeInput({
  id,
  label,
  value,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  disabled: boolean;
  onChange: (minutes: number) => void;
}) {
  return (
    <input
      id={id}
      type="time"
      step={900}
      aria-label={label}
      value={minutesToTime(value)}
      disabled={disabled}
      onChange={(event) => {
        const minutes = timeToMinutes(event.target.value);
        if (minutes !== null) onChange(minutes);
      }}
      className="h-9 w-24 rounded-sm border border-border-strong bg-surface px-2 text-xs tabular-nums disabled:bg-subtle disabled:text-text-muted"
    />
  );
}

export function HoursStep({
  defaultTimeZone,
  timeZones,
  defaultGroups,
}: {
  defaultTimeZone: string | null;
  timeZones: Array<{ value: string; label: string }>;
  defaultGroups: HourGroups;
}) {
  const [state, action] = useActionState<OnboardingState, FormData>(saveHoursStepAction, null);
  const detected = useBrowserTimeZone();
  const [chosenTimeZone, setTimeZone] = useState<string | null>(defaultTimeZone);
  const [groups, setGroups] = useState(defaultGroups);
  const timeZone =
    chosenTimeZone ??
    (detected && timeZones.some((zone) => zone.value === detected) ? detected : "Europe/Warsaw");

  function update(key: keyof HourGroups, patch: Partial<Group>) {
    setGroups((current) => ({ ...current, [key]: { ...current[key], ...patch } }));
  }

  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <OnboardingCard
      icon="clock"
      title="Kiedy jesteś dostępny?"
      description="Ustaw godziny, w których inni mogą rezerwować spotkania. Zmienisz je później w dowolnej chwili."
    >
      <form action={action}>
        <input type="hidden" name="payload" value={JSON.stringify({ timeZone, ...groups })} />
        {state && !state.ok && !fieldErrors && (
          <Alert tone="error" title={state.error} className="mb-5" live />
        )}
        <Field
          id="timeZone"
          label="Strefa czasowa"
          hint="Wykryliśmy ją automatycznie z przeglądarki."
        >
          <Select
            id="timeZone"
            value={timeZone}
            onChange={(event) => setTimeZone(event.target.value)}
            aria-describedby="timeZone-hint"
          >
            {timeZones.map((zone) => (
              <option key={zone.value} value={zone.value}>
                {zone.label}
              </option>
            ))}
          </Select>
        </Field>
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-xs font-semibold">Godziny pracy</legend>
          {(Object.keys(groupLabels) as Array<keyof HourGroups>).map((key) => {
            const group = groups[key];
            const error = fieldErrors?.[key];
            return (
              <div key={key} className="rounded-md border border-border p-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Switch
                    checked={group.enabled}
                    onCheckedChange={(enabled) => update(key, { enabled })}
                    labelledBy={`${key}-label`}
                  />
                  <span id={`${key}-label`} className="w-28 text-xs font-semibold">
                    {groupLabels[key]}
                  </span>
                  {group.enabled ? (
                    <div className="flex items-center gap-2">
                      <TimeInput
                        id={`${key}-start`}
                        label={`${groupLabels[key]}: początek`}
                        value={group.start}
                        disabled={false}
                        onChange={(start) => update(key, { start })}
                      />
                      <span aria-hidden="true" className="text-text-muted">
                        –
                      </span>
                      <TimeInput
                        id={`${key}-end`}
                        label={`${groupLabels[key]}: koniec`}
                        value={group.end}
                        disabled={false}
                        onChange={(end) => update(key, { end })}
                      />
                    </div>
                  ) : (
                    <span className="text-xs text-text-muted">Niedostępny</span>
                  )}
                </div>
                {error && (
                  <p role="alert" className="mt-2 text-2xs text-error">
                    {error}
                  </p>
                )}
              </div>
            );
          })}
        </fieldset>
        <OnboardingActions>
          <Link href="/onboarding?step=2" className={buttonClasses({ variant: "ghost" })}>
            Wstecz
          </Link>
          <SubmitButton size="m" icon="arrow" iconPosition="end">
            Dalej
          </SubmitButton>
        </OnboardingActions>
      </form>
    </OnboardingCard>
  );
}
