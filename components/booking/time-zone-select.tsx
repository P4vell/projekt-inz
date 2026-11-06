"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/ui/icon";
import { useBrowserTimeZone } from "@/lib/hooks/use-browser-time-zone";

function withTimeZone(pathname: string, query: string, timeZone: string): string {
  const next = new URLSearchParams(query);
  next.set("tz", timeZone);
  next.delete("date");
  next.delete("month");
  return `${pathname}?${next.toString()}`;
}

export function TimeZoneSelect({
  value,
  options,
  autoDetect,
}: {
  value: string;
  options: Array<{ value: string; label: string }>;
  autoDetect: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const browserTimeZone = useBrowserTimeZone();

  const hrefFor = (timeZone: string) => withTimeZone(pathname, searchParams.toString(), timeZone);

  useEffect(() => {
    if (!autoDetect || !browserTimeZone || browserTimeZone === value) return;
    if (!options.some((option) => option.value === browserTimeZone)) return;
    router.replace(withTimeZone(pathname, searchParams.toString(), browserTimeZone), {
      scroll: false,
    });
  }, [autoDetect, browserTimeZone, value, options, pathname, searchParams, router]);

  return (
    <label className="relative flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-2xs text-text-secondary focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-primary-500/45">
      <Icon name="globe" size={17} className="shrink-0" />
      <span className="sr-only">Strefa czasowa</span>
      <select
        value={value}
        onChange={(event) => router.push(hrefFor(event.target.value), { scroll: false })}
        className="max-w-44 appearance-none truncate bg-transparent pr-1 outline-none"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
