import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "@/components/ui/icon";

export function OnboardingCard({
  icon,
  tone = "primary",
  title,
  description,
  children,
}: {
  icon: IconName;
  tone?: "primary" | "smart";
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto min-h-130 w-[calc(100%-2rem)] max-w-150 rounded-xl border border-border bg-surface px-4 py-6 shadow-xs sm:p-10">
      <div
        className={cn(
          "mx-auto grid size-12 place-items-center rounded-lg",
          tone === "smart" ? "bg-teal-50 text-teal-700" : "bg-primary-50 text-primary-600",
        )}
      >
        <Icon name={icon} />
      </div>
      <h1 className="mt-4 mb-2 text-center text-2xl font-bold">{title}</h1>
      <p className="mb-7 text-center text-sm text-text-secondary">{description}</p>
      {children}
    </section>
  );
}

export function OnboardingActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 mt-7 flex justify-end gap-2 border-t border-border bg-surface pt-5 pb-1 sm:static">
      {children}
    </div>
  );
}
