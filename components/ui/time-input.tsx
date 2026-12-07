"use client";

import { minutesToTime, timeToMinutes } from "@/lib/time";

function TimeInput({
  label,
  value,
  onChange,
  invalid,
}: {
  label: string;
  value: number;
  onChange: (minutes: number) => void;
  invalid?: boolean;
}) {
  return (
    <input
      type="time"
      step={300}
      aria-label={label}
      aria-invalid={invalid || undefined}
      value={minutesToTime(value === 1440 ? 1439 : value)}
      onChange={(event) => {
        const minutes = timeToMinutes(event.target.value);
        if (minutes !== null) onChange(minutes === 1439 ? 1440 : minutes);
      }}
      className="h-9 w-24 rounded-sm border border-border-strong bg-surface px-2 text-xs tabular-nums aria-invalid:border-error"
    />
  );
}

export function TimeRangeInput({
  label,
  start,
  end,
  onChange,
  invalid,
}: {
  label: string;
  start: number;
  end: number;
  onChange: (range: { start: number; end: number }) => void;
  invalid?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <TimeInput
        label={`${label}: początek`}
        value={start}
        invalid={invalid}
        onChange={(value) => onChange({ start: value, end })}
      />
      <span aria-hidden="true" className="text-text-muted">
        –
      </span>
      <TimeInput
        label={`${label}: koniec`}
        value={end}
        invalid={invalid}
        onChange={(value) => onChange({ start, end: value })}
      />
    </div>
  );
}
