"use client";

import { useEffect, useState } from "react";
import { InputPrefix, prefixedInputClasses } from "@/components/ui/field";
import { cn } from "@/lib/cn";
import { checkSlugAction } from "@/server/actions/onboarding";

type CheckResult = { slug: string; available: boolean; message: string };

export function SlugField({
  defaultValue,
  initialSlug,
  prefix,
  serverError,
  label = "Twój publiczny adres",
}: {
  defaultValue: string;
  initialSlug?: string | null;
  prefix: string;
  serverError?: string;
  label?: string;
}) {
  const [value, setValue] = useState(defaultValue);
  const [result, setResult] = useState<CheckResult | null>(null);
  const slug = value.trim().toLowerCase();
  const isCurrent = slug === initialSlug;
  const needsCheck = slug.length > 0 && !isCurrent;

  useEffect(() => {
    if (!needsCheck) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const response = await checkSlugAction(slug);
      if (!cancelled) setResult({ slug, ...response });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [slug, needsCheck]);

  const status = isCurrent
    ? { available: true, message: "To Twój obecny adres" }
    : result?.slug === slug
      ? result
      : null;
  const checking = needsCheck && status === null;
  const message = serverError ?? (checking ? "Sprawdzam dostępność…" : status?.message);
  const invalid = Boolean(serverError) || status?.available === false;

  return (
    <div className="mb-5 grid gap-1.5">
      <label htmlFor="slug" className="text-xs font-semibold">
        {label}
      </label>
      <InputPrefix
        prefix={prefix}
        status={
          checking ? "checking" : invalid ? "invalid" : status?.available ? "valid" : undefined
        }
      >
        <input
          id="slug"
          name="slug"
          value={value}
          onChange={(event) => setValue(event.target.value.toLowerCase())}
          autoComplete="off"
          spellCheck={false}
          required
          aria-invalid={invalid || undefined}
          aria-describedby="slug-status"
          className={prefixedInputClasses}
        />
      </InputPrefix>
      <p
        id="slug-status"
        aria-live="polite"
        className={cn(
          "min-h-4 text-2xs",
          invalid ? "text-error" : status?.available ? "text-success" : "text-text-muted",
        )}
      >
        {message}
      </p>
    </div>
  );
}
