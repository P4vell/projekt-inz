"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  name,
  label,
  labelledBy,
  disabled,
  id,
  tone = "primary",
}: {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  name?: string;
  label?: string;
  labelledBy?: string;
  disabled?: boolean;
  id?: string;
  tone?: "primary" | "smart";
}) {
  const [internal, setInternal] = useState(defaultChecked);
  const isOn = checked ?? internal;

  function toggle() {
    const next = !isOn;
    if (checked === undefined) setInternal(next);
    onCheckedChange?.(next);
  }

  return (
    <>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-label={label}
        aria-labelledby={labelledBy}
        disabled={disabled}
        onClick={toggle}
        className={cn(
          "inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors disabled:opacity-50",
          isOn ? (tone === "smart" ? "bg-teal-600" : "bg-primary-600") : "bg-slate-300",
        )}
      >
        <span
          className={cn(
            "block size-4 rounded-full bg-white shadow-xs transition-transform",
            isOn && "translate-x-4",
          )}
        />
      </button>
      {name && <input type="hidden" name={name} value={isOn ? "on" : "off"} />}
    </>
  );
}
