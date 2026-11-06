"use client";

import Link from "next/link";
import { useActionState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { timeOfDayLabels, type TimeOfDay } from "@/lib/scheduling/time-of-day";
import { finishOnboardingAction, type OnboardingState } from "@/server/actions/onboarding";
import { OnboardingActions, OnboardingCard } from "./onboarding-card";

const bufferChoices = [0, 5, 10, 15, 30].map((minutes) => ({
  value: String(minutes),
  label: minutes === 0 ? "Brak" : `${minutes} min`,
}));

export function PreferencesStep({
  defaults,
}: {
  defaults: {
    timesOfDay: TimeOfDay[];
    maxMeetingsPerDay: number;
    minBufferMinutes: number;
    protectFocusBlocks: boolean;
  };
}) {
  const [state, action] = useActionState<OnboardingState, FormData>(finishOnboardingAction, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <OnboardingCard
      icon="sparkles"
      tone="smart"
      title="Jak lubisz pracować?"
      description="Na tej podstawie Smart Scheduling poleci najlepsze terminy i zadba o Twój czas na skupienie."
    >
      <form action={action}>
        {state && !state.ok && !errors && (
          <Alert tone="error" title={state.error} className="mb-5" live />
        )}
        <div className="mb-6 grid gap-2">
          <span id="timesOfDay-label" className="text-xs font-semibold">
            Preferowane pory spotkań
          </span>
          <ChoiceChips
            name="timesOfDay"
            legend="Preferowane pory spotkań"
            multiple
            defaultValues={defaults.timesOfDay}
            choices={(Object.keys(timeOfDayLabels) as TimeOfDay[]).map((value) => ({
              value,
              label: timeOfDayLabels[value],
            }))}
          />
          {errors?.timesOfDay && (
            <p role="alert" className="text-2xs text-error">
              {errors.timesOfDay}
            </p>
          )}
        </div>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="grid gap-0.5">
            <span className="text-xs font-semibold">Maksymalnie spotkań dziennie</span>
            <span className="text-2xs text-text-muted">
              Powyżej tego limitu nie polecimy terminów.
            </span>
          </div>
          <Stepper
            name="maxMeetingsPerDay"
            label="Maksymalnie spotkań dziennie"
            defaultValue={defaults.maxMeetingsPerDay}
            min={1}
            max={12}
          />
        </div>
        <div className="mb-6 grid gap-2">
          <span className="text-xs font-semibold">Minimalna przerwa między spotkaniami</span>
          <ChoiceChips
            name="minBufferMinutes"
            legend="Minimalna przerwa między spotkaniami"
            defaultValue={String(defaults.minBufferMinutes)}
            choices={bufferChoices}
          />
        </div>
        <div className="flex items-start justify-between gap-4 rounded-md border border-teal-100 bg-teal-50 p-4">
          <div className="grid gap-0.5">
            <span id="focus-label" className="text-xs font-semibold text-teal-700">
              Chroń bloki skupienia
            </span>
            <span className="text-2xs text-text-secondary">
              Slotly będzie unikać rozbijania dłuższych okien wolnego czasu.
            </span>
          </div>
          <Switch
            name="protectFocusBlocks"
            defaultChecked={defaults.protectFocusBlocks}
            labelledBy="focus-label"
            tone="smart"
          />
        </div>
        <OnboardingActions>
          <Link href="/onboarding?step=3" className={buttonClasses({ variant: "ghost" })}>
            Wstecz
          </Link>
          <SubmitButton size="m" variant="smart" icon="check" iconPosition="end">
            Zakończ konfigurację
          </SubmitButton>
        </OnboardingActions>
      </form>
    </OnboardingCard>
  );
}
