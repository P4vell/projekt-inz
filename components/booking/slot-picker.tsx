import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

export type CalendarDay = {
  date: string;
  dayNumber: string;
  label: string;
  inMonth: boolean;
  isToday: boolean;
  available: boolean;
  href: string;
};

const weekdayHeaders = [
  { short: "Pn", long: "Poniedziałek" },
  { short: "Wt", long: "Wtorek" },
  { short: "Śr", long: "Środa" },
  { short: "Cz", long: "Czwartek" },
  { short: "Pt", long: "Piątek" },
  { short: "So", long: "Sobota" },
  { short: "Nd", long: "Niedziela" },
];

function MonthNavLink({
  href,
  label,
  direction,
}: {
  href: string | null;
  label: string;
  direction: "previous" | "next";
}) {
  const classes =
    "grid size-10 place-items-center rounded-md text-text-secondary hover:bg-subtle hover:text-text";
  const icon = <Icon name="chevron" className={direction === "previous" ? "rotate-180" : ""} />;
  if (!href) {
    return (
      <span className={cn(classes, "opacity-40")} aria-hidden="true">
        {icon}
      </span>
    );
  }
  return (
    <Link href={href} scroll={false} className={classes} aria-label={label}>
      {icon}
    </Link>
  );
}

export function MonthCalendar({
  monthLabel,
  weeks,
  selected,
  previousHref,
  nextHref,
}: {
  monthLabel: string;
  weeks: CalendarDay[][];
  selected: string | null;
  previousHref: string | null;
  nextHref: string | null;
}) {
  return (
    <div className="mb-6">
      <div className="flex items-center justify-between">
        <MonthNavLink href={previousHref} label="Poprzedni miesiąc" direction="previous" />
        <h3 className="text-sm font-bold" aria-live="polite">
          {monthLabel}
        </h3>
        <MonthNavLink href={nextHref} label="Następny miesiąc" direction="next" />
      </div>
      <table className="mt-3 w-full table-fixed border-separate border-spacing-1 sm:border-spacing-1.5">
        <caption className="sr-only">{`Dostępne dni — ${monthLabel}`}</caption>
        <thead>
          <tr>
            {weekdayHeaders.map((header) => (
              <th
                key={header.short}
                scope="col"
                abbr={header.long}
                className="pb-1 text-2xs font-semibold text-text-muted uppercase"
              >
                {header.short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]?.date}>
              {week.map((day) => {
                const isSelected = day.date === selected;
                const classes =
                  "relative flex h-11 items-center justify-center rounded-md border text-sm tabular-nums sm:h-12";
                let content: React.ReactNode;
                if (!day.inMonth) {
                  content = <span className="block h-11 sm:h-12" aria-hidden="true" />;
                } else if (day.available) {
                  content = (
                    <Link
                      href={day.href}
                      scroll={false}
                      aria-current={isSelected ? "date" : undefined}
                      aria-label={`${day.label}, ${isSelected ? "wybrany" : "dostępne terminy"}`}
                      className={cn(
                        classes,
                        "font-semibold",
                        isSelected
                          ? "border-primary-600 bg-primary-600 text-white"
                          : "border-primary-200 bg-surface text-primary-700 hover:bg-primary-50",
                      )}
                    >
                      {day.dayNumber}
                      {day.isToday && (
                        <i
                          className="absolute bottom-1 size-1 rounded-full bg-current"
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                  );
                } else {
                  content = (
                    <span
                      className={cn(classes, "border-transparent bg-subtle text-text-muted")}
                      aria-label={`${day.label}, brak wolnych terminów`}
                    >
                      {day.dayNumber}
                    </span>
                  );
                }
                return (
                  <td key={day.date} className="p-0">
                    {content}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type SlotOption = { value: string; label: string; recommended: boolean };

function slotCountLabel(count: number): string {
  if (count === 1) return "1 dostępny termin";
  const few = count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14);
  return few ? `${count} dostępne terminy` : `${count} dostępnych terminów`;
}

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
  return (
    <form method="get">
      {Object.entries(hiddenFields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <fieldset>
        <legend className="mb-3 flex w-full items-center justify-between">
          <strong className="text-xs">{dayLabel}</strong>
          <span className="text-2xs text-text-muted">{slotCountLabel(slots.length)}</span>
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
