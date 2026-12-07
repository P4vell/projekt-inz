"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

export function Switch({
  checked,
  defaultChecked = false,
  onCheckedChange,
  name,
  labelledBy,
  tone = "primary",
}: {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  name?: string;
  labelledBy?: string;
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
        type="button"
        role="switch"
        aria-checked={isOn}
        aria-labelledby={labelledBy}
        onClick={toggle}
        className={cn(
          "inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors",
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
