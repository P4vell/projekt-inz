import { type Heatmap } from "@/lib/scheduling/schedule-score";
import { cn } from "@/lib/cn";
import { formatIsoDayNumber, formatIsoWeekdayShort } from "@/lib/format";

const levelClasses = [
  "bg-teal-50",
  "bg-teal-100",
  "bg-[color-mix(in_srgb,var(--color-teal-500)_35%,var(--color-teal-50))]",
  "bg-[color-mix(in_srgb,var(--color-teal-500)_65%,var(--color-teal-50))]",
  "bg-teal-600",
];

export function LoadHeatmap({ heatmap, showWeekend }: { heatmap: Heatmap; showWeekend: boolean }) {
  const rows = showWeekend ? heatmap.rows : heatmap.rows.filter((row) => row.weekday <= 5);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-120 border-separate border-spacing-1.5">
        <caption className="sr-only">Liczba minut spotkań w przedziałach godzinowych</caption>
        <thead>
          <tr>
            <th scope="col" className="w-14">
              <span className="sr-only">Godziny</span>
            </th>
            {rows.map((row) => (
              <th key={row.date} scope="col" className="text-2xs font-semibold text-text-secondary">
                {formatIsoWeekdayShort(row.date)} {formatIsoDayNumber(row.date)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {heatmap.buckets.map((bucket, index) => (
            <tr key={bucket.startHour}>
              <th
                scope="row"
                className="pr-1 text-right text-2xs font-normal text-text-muted tabular-nums"
              >
                {bucket.label}
              </th>
              {rows.map((row) => {
                const cell = row.cells[index] ?? { minutes: 0, level: 0 };
                return (
                  <td key={row.date} className="p-0">
                    <span
                      className={cn(
                        "block h-7 rounded-sm",
                        levelClasses[cell.level] ?? levelClasses[0],
                      )}
                      title={`${cell.minutes} min spotkań`}
                    />
                    <span className="sr-only">{cell.minutes} min</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div
        className="mt-3 flex items-center justify-end gap-1.5 text-2xs text-text-muted"
        aria-hidden
      >
        Mniej
        {levelClasses.map((className) => (
          <i key={className} className={cn("inline-block size-3 rounded-[3px]", className)} />
        ))}
        Więcej
      </div>
    </div>
  );
}
