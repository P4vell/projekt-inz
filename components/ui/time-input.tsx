"use client";

import { cn } from "@/lib/cn";
import { minutesToTime, timeToMinutes } from "@/lib/time";

export function TimeInput({
  id,
  label,
  value,
  onChange,
  disabled,
  invalid,
  className,
}: {
  id?: string;
  label: string;
  value: number;
  onChange: (minutes: number) => void;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}) {
  return (
    <input
      id={id}
      type="time"
      step={300}
      aria-label={label}
      aria-invalid={invalid || undefined}
      value={minutesToTime(value === 1440 ? 1439 : value)}
      disabled={disabled}
      onChange={(event) => {
        const minutes = timeToMinutes(event.target.value);
        if (minutes !== null) onChange(minutes === 1439 ? 1440 : minutes);
      }}
      className={cn(
        "h-9 w-24 rounded-sm border border-border-strong bg-surface px-2 text-xs tabular-nums disabled:bg-subtle disabled:text-text-muted aria-invalid:border-error",
        className,
      )}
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
