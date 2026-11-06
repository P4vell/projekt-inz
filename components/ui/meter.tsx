import { cn } from "@/lib/cn";

export function Meter({ value, label }: { value: number; label: string }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className="h-1.5 overflow-hidden rounded-full bg-teal-100"
    >
      <span className="block h-full rounded-full bg-teal-500" style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function Gauge({
  value,
  label,
  size = "l",
}: {
  value: number;
  label: string;
  size?: "s" | "l";
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className={cn(
        "relative grid shrink-0 place-items-center rounded-full",
        size === "l" ? "size-28" : "size-16",
      )}
      style={{
        background: `conic-gradient(var(--color-teal-500) ${clamped}%, var(--color-teal-100) 0)`,
      }}
    >
      <span
        className={cn("absolute rounded-full bg-surface", size === "l" ? "inset-3.5" : "inset-1.5")}
      />
      <span className="relative z-10 flex items-baseline">
        <strong className={cn("text-teal-700", size === "l" ? "text-3xl" : "text-lg")}>
          {clamped}
        </strong>
        <span className="text-2xs text-text-muted">/100</span>
      </span>
    </div>
  );
}
