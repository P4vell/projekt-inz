"use client";

import { useState } from "react";
import { Icon } from "./icon";

export function Stepper({
  name,
  label,
  defaultValue,
  min,
  max,
  step = 1,
  suffix,
  onValueChange,
}: {
  name: string;
  label: string;
  defaultValue: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onValueChange?: (value: number) => void;
}) {
  const [value, setValue] = useState(defaultValue);

  function update(next: number) {
    const clamped = Math.min(max, Math.max(min, next));
    setValue(clamped);
    onValueChange?.(clamped);
  }

  return (
    <div className="flex items-center gap-2.5" role="group" aria-label={label}>
      <button
        type="button"
        aria-label={`Zmniejsz: ${label}`}
        onClick={() => update(value - step)}
        disabled={value <= min}
        className="grid size-8 place-items-center rounded-sm border border-border bg-surface disabled:opacity-40"
      >
        <Icon name="minus" size={16} />
      </button>
      <output
        aria-live="polite"
        className="min-w-8 text-center text-base font-semibold tabular-nums"
      >
        {value}
        {suffix && <span className="ml-0.5 text-xs font-normal text-text-muted">{suffix}</span>}
      </output>
      <button
        type="button"
        aria-label={`Zwiększ: ${label}`}
        onClick={() => update(value + step)}
        disabled={value >= max}
        className="grid size-8 place-items-center rounded-sm border border-border bg-surface disabled:opacity-40"
      >
        <Icon name="plus" size={16} />
      </button>
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
