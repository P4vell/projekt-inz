import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

export type StripDay = {
  date: string;
  weekday: string;
  dayNumber: string;
  available: boolean;
  href: string;
};

export function DateStrip({
  monthLabel,
  days,
  selected,
  previousHref,
  nextHref,
}: {
  monthLabel: string;
  days: StripDay[];
  selected: string | null;
  previousHref: string | null;
  nextHref: string | null;
}) {
  const navClasses =
    "grid size-10 place-items-center rounded-md text-text-secondary hover:bg-subtle hover:text-text";
  return (
    <nav aria-label="Wybór dnia">
      <div className="flex items-center justify-between">
        {previousHref ? (
          <Link
            href={previousHref}
            scroll={false}
            className={navClasses}
            aria-label="Poprzednie dni"
          >
            <Icon name="chevron" className="rotate-180" />
          </Link>
        ) : (
          <span className={cn(navClasses, "opacity-40")} aria-hidden="true">
            <Icon name="chevron" className="rotate-180" />
          </span>
        )}
        <strong className="text-sm" aria-live="polite">
          {monthLabel}
        </strong>
        {nextHref ? (
          <Link href={nextHref} scroll={false} className={navClasses} aria-label="Następne dni">
            <Icon name="chevron" />
          </Link>
        ) : (
          <span className={cn(navClasses, "opacity-40")} aria-hidden="true">
            <Icon name="chevron" />
          </span>
        )}
      </div>
      <ul className="mt-4 mb-7 grid grid-cols-5 gap-2">
        {days.map((day) => {
          const isSelected = day.date === selected;
          const content = (
            <>
              <span className="text-2xs font-semibold uppercase">{day.weekday}</span>
              <strong className="text-[17px] tabular-nums">{day.dayNumber}</strong>
              {day.available && !isSelected && (
                <i
                  className="absolute bottom-1.5 size-1 rounded-full bg-current"
                  aria-hidden="true"
                />
              )}
            </>
          );
          const classes =
            "relative flex h-17 flex-col items-center justify-center rounded-md border text-text-secondary";
          return (
            <li key={day.date}>
              {day.available ? (
                <Link
                  href={day.href}
                  scroll={false}
                  aria-current={isSelected ? "date" : undefined}
                  aria-label={`${day.weekday} ${day.dayNumber}${isSelected ? ", wybrany" : ""}`}
                  className={cn(
                    classes,
                    isSelected
                      ? "border-primary-600 bg-primary-600 text-white"
                      : "border-border bg-surface hover:border-primary-200 hover:bg-primary-50",
                  )}
                >
                  {content}
                </Link>
              ) : (
                <span
                  className={cn(classes, "cursor-not-allowed border-border bg-subtle opacity-60")}
                  aria-label={`${day.weekday} ${day.dayNumber}, brak wolnych terminów`}
                >
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export type SlotOption = { value: string; label: string; recommended: boolean };

export function SlotPicker({
  dayLabel,
  slots,
  selected,
  hiddenFields,
  submitLabel,
}: {
  dayLabel: string;
  slots: SlotOption[];
  selected: string | null;
  hiddenFields: Record<string, string>;
  submitLabel: string;
}) {
  const count = slots.length;
  const countLabel =
    count === 1
      ? "1 dostępny termin"
      : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14)
        ? `${count} dostępne terminy`
        : `${count} dostępnych terminów`;
  return (
    <form method="get">
      {Object.entries(hiddenFields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <fieldset>
        <legend className="mb-3 flex w-full items-center justify-between">
          <strong className="text-xs">{dayLabel}</strong>
          <span className="text-2xs text-text-muted">{countLabel}</span>
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {slots.map((slot) => (
            <label
              key={slot.value}
              className={cn(
                "group relative flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border text-sm font-semibold tabular-nums has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary-500/45",
                slot.recommended
                  ? "border-dashed border-teal-500 bg-teal-50 text-teal-700 has-checked:border-solid has-checked:border-teal-600 has-checked:bg-teal-600"
                  : "border-border-strong bg-surface text-primary-700 hover:bg-primary-50 has-checked:border-primary-600 has-checked:bg-primary-600",
              )}
            >
              <input
                type="radio"
                name="slot"
                value={slot.value}
                defaultChecked={slot.value === selected}
                required
                className="sr-only"
              />
              {slot.recommended && <Icon name="sparkles" size={16} />}
              <span>{slot.label}</span>
              {slot.recommended && <span className="sr-only">(polecany)</span>}
              <Icon name="check" size={17} className="hidden group-has-checked:block" />
            </label>
          ))}
        </div>
      </fieldset>
      <Button type="submit" size="l" icon="arrow" iconPosition="end" className="mt-5 w-full">
        {submitLabel}
      </Button>
    </form>
  );
}
