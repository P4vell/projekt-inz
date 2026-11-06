import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

export function StatCard({
  label,
  value,
  note,
  icon,
  smart = false,
}: {
  label: string;
  value: string;
  note: string;
  icon: IconName;
  smart?: boolean;
}) {
  return (
    <article className="flex items-start gap-2.5 rounded-lg border border-border bg-surface px-4 py-3.5 shadow-xs sm:items-center sm:gap-4 sm:p-5 sm:last:col-span-2 md:last:col-span-1">
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-lg sm:size-11",
          smart ? "bg-teal-50 text-teal-700" : "bg-primary-50 text-primary-600",
        )}
      >
        <Icon name={icon} />
      </span>
      <div className="grid min-w-0">
        <span className="text-xs text-text-secondary">{label}</span>
        <strong className="text-lg tracking-[-0.02em] tabular-nums sm:text-xl">{value}</strong>
        <small
          className={cn(
            "flex items-center gap-1 text-2xs",
            smart ? "text-teal-700" : "text-text-muted",
          )}
        >
          {note}
        </small>
      </div>
    </article>
  );
}
