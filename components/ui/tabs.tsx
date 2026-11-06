import Link from "next/link";
import { cn } from "@/lib/cn";

export type TabLink = { href: string; label: string; active: boolean; count?: number };

export function LinkTabs({
  tabs,
  label,
  className,
}: {
  tabs: TabLink[];
  label: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn("flex flex-1 gap-1 overflow-x-auto", className)}>
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-3 text-xs whitespace-nowrap",
            tab.active
              ? "bg-primary-50 font-semibold text-primary-700"
              : "text-text-secondary hover:bg-subtle hover:text-text",
          )}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span className="rounded-full bg-surface px-1.5 text-2xs text-text-muted">
              {tab.count}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
