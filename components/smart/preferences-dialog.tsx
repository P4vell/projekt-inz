"use client";

import { useActionState, useCallback, useEffect, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { Dialog } from "@/components/ui/dialog";
import { Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { TimeRangeInput } from "@/components/ui/time-input";
import { useToast } from "@/components/ui/toast";
import { weekdayName } from "@/lib/scheduling/labels";
import { timeOfDayLabels, timeOfDayWindows, type TimeOfDay } from "@/lib/scheduling/time-of-day";
import {
  bufferOptions,
  focusLengthOptions,
  type SmartPreferencesInput,
} from "@/lib/validation/smart";
import { saveSmartPreferencesAction, type SmartPreferencesState } from "@/server/actions/smart";

export type PreferencesDraft = SmartPreferencesInput;

const weightChoices = [
  { value: "0", label: "Nie" },
  { value: "0.5", label: "Może być" },
  { value: "1", label: "Preferowane" },
];

function minutesLabel(minutes: number): string {
  if (minutes === 0) return "Brak";
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return `${Number.isInteger(hours) ? hours : String(hours).replace(".", ",")} h`;
}

function SettingRow({
  title,
  description,
  children,
  labelId,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  labelId?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-4 last:border-b-0">
      <div className="grid gap-0.5">
        <span id={labelId} className="text-xs font-semibold">
          {title}
        </span>
        {description && <span className="text-2xs text-text-muted">{description}</span>}
      </div>
      {children}
    </div>
  );
}

function PreferencesForm({ initial, onDone }: { initial: PreferencesDraft; onDone: () => void }) {
  const toast = useToast();
  const [draft, setDraft] = useState(initial);
  const [state, action] = useActionState<SmartPreferencesState, FormData>(
    saveSmartPreferencesAction,
    null,
  );
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  useEffect(() => {
    if (state?.ok) {
      toast.success("Zapisano preferencje planowania.");
      onDone();
    }
  }, [state, toast, onDone]);

  const update = <K extends keyof PreferencesDraft>(key: K, value: PreferencesDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  return (
    <form action={action} noValidate>
      <input type="hidden" name="payload" value={JSON.stringify(draft)} />
      {state && !state.ok && <Alert tone="error" title={state.error} live className="mb-4" />}

      <fieldset className="border-b border-border pb-4">
        <legend className="mb-2 text-xs font-semibold">Pory spotkań</legend>
        <div className="grid gap-3">
          {(Object.keys(timeOfDayWindows) as TimeOfDay[]).map((time) => (
            <div key={time} className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-text-secondary">
                {timeOfDayLabels[time]} ({minutesToTime(timeOfDayWindows[time].start)}–
                {minutesToTime(timeOfDayWindows[time].end)})
              </span>
              <ChoiceChips
                name={`weight-${time}`}
                legend={`Waga: ${timeOfDayLabels[time]}`}
                value={String(draft.windows[time] ?? 0)}
                onChange={(value) =>
                  update("windows", { ...draft.windows, [time]: Number(value) as 0 | 0.5 | 1 })
                }
                choices={weightChoices}
              />
            </div>
          ))}
        </div>
        {errors?.windows && (
          <p role="alert" className="mt-2 text-2xs text-error">
            {errors.windows}
          </p>
        )}
      </fieldset>

      <SettingRow
        title="Maksymalnie spotkań dziennie"
        description="Powyżej limitu nie polecimy terminów."
      >
        <Stepper
          name="maxMeetingsPerDay"
          label="Maksymalnie spotkań dziennie"
          defaultValue={draft.maxMeetingsPerDay}
          onValueChange={(value) => update("maxMeetingsPerDay", value)}
          min={1}
          max={12}
        />
      </SettingRow>

      <div className="grid gap-2 border-b border-border py-4">
        <span className="text-xs font-semibold">Minimalna przerwa między spotkaniami</span>
        <ChoiceChips
          name="minBufferMinutes"
          legend="Minimalna przerwa między spotkaniami"
          value={String(draft.minBufferMinutes)}
          onChange={(value) => update("minBufferMinutes", Number(value))}
          choices={bufferOptions.map((minutes) => ({
            value: String(minutes),
            label: minutesLabel(minutes),
          }))}
        />
      </div>

      <SettingRow
        title="Grupuj spotkania w bloki"
        description="Polecaj terminy obok innych spotkań."
        labelId="group-label"
      >
        <Switch
          checked={draft.groupMeetings}
          onCheckedChange={(value) => update("groupMeetings", value)}
          labelledBy="group-label"
          tone="smart"
        />
      </SettingRow>

      <SettingRow
        title="Chroń bloki skupienia"
        description="Unikaj rozbijania długich okien wolnego czasu."
        labelId="focus-protect-label"
      >
        <Switch
          checked={draft.protectFocusBlocks}
          onCheckedChange={(value) => update("protectFocusBlocks", value)}
          labelledBy="focus-protect-label"
          tone="smart"
        />
      </SettingRow>

      <div className="grid gap-2 border-b border-border py-4">
        <span className="text-xs font-semibold">Minimalna długość bloku skupienia</span>
        <ChoiceChips
          name="focusMinMinutes"
          legend="Minimalna długość bloku skupienia"
          value={String(draft.focusMinMinutes)}
          onChange={(value) => update("focusMinMinutes", Number(value))}
          choices={focusLengthOptions.map((minutes) => ({
            value: String(minutes),
            label: minutesLabel(minutes),
          }))}
        />
      </div>

      <div className="grid gap-2 border-b border-border py-4">
        <TimeRangeInput
          label="Preferowany czas skupienia"
          start={draft.focusPreferredStartMinute}
          end={draft.focusPreferredEndMinute}
          onChange={(range) =>
            setDraft((current) => ({
              ...current,
              focusPreferredStartMinute: range.start,
              focusPreferredEndMinute: range.end,
            }))
          }
          invalid={Boolean(errors?.focusPreferredEndMinute)}
        />
        {errors?.focusPreferredEndMinute && (
          <p role="alert" className="text-2xs text-error">
            {errors.focusPreferredEndMinute}
          </p>
        )}
      </div>

      <div className="grid gap-2 py-4">
        <span className="text-xs font-semibold">Dni bez spotkań, jeśli to możliwe</span>
        <ChoiceChips
          name="avoidWeekdays"
          legend="Dni do unikania"
          multiple
          values={draft.avoidWeekdays.map(String)}
          onChange={(value, checked) =>
            update(
              "avoidWeekdays",
              checked
                ? [...draft.avoidWeekdays, Number(value)]
                : draft.avoidWeekdays.filter((day) => day !== Number(value)),
            )
          }
          choices={[1, 2, 3, 4, 5, 6, 7].map((day) => ({
            value: String(day),
            label: weekdayName(day).slice(0, 3),
          }))}
        />
        {errors?.avoidWeekdays && (
          <p role="alert" className="text-2xs text-error">
            {errors.avoidWeekdays}
          </p>
        )}
      </div>

      <div className="mt-2 flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          Anuluj
        </Button>
        <SubmitButton size="m" variant="smart" icon="check">
          Zapisz preferencje
        </SubmitButton>
      </div>
    </form>
  );
}

function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function PreferencesButton({ initial }: { initial: PreferencesDraft }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Button variant="secondary" icon="settings" onClick={() => setOpen(true)}>
        Preferencje
      </Button>
      <Dialog
        open={open}
        onClose={close}
        title="Preferencje planowania"
        eyebrow="Inteligentne planowanie"
        icon="sparkles"
      >
        {open && <PreferencesForm initial={initial} onDone={close} />}
      </Dialog>
    </>
  );
}
