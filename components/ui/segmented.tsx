import Link from "next/link";
import { type ReactNode } from "react";
import { cn } from "@/lib/cn";

export type SegmentItem = {
  key: string;
  label: ReactNode;
  ariaLabel?: string;
  href?: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
};

const itemClasses =
  "inline-flex h-8 min-w-8 items-center justify-center border-r border-border bg-surface px-2.5 text-xs text-text-secondary last:border-r-0 hover:bg-subtle hover:text-text aria-[current=true]:bg-primary-50 aria-[current=true]:font-semibold aria-[current=true]:text-primary-700 aria-disabled:pointer-events-none aria-disabled:opacity-40";

export function Segmented({
  items,
  label,
  className,
}: {
  items: SegmentItem[];
  label: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("flex items-center overflow-hidden rounded-md border border-border", className)}
    >
      {items.map((item) =>
        item.href && !item.disabled ? (
          <Link
            key={item.key}
            href={item.href}
            aria-label={item.ariaLabel}
            aria-current={item.active ? "true" : undefined}
            className={itemClasses}
          >
            {item.label}
          </Link>
        ) : (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            aria-label={item.ariaLabel}
            aria-current={item.active ? "true" : undefined}
            aria-disabled={item.disabled || undefined}
            disabled={item.disabled}
            className={itemClasses}
          >
            {item.label}
          </button>
        ),
      )}
    </div>
  );
}
