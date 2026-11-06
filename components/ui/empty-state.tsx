import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

export function EmptyState({
  icon,
  title,
  description,
  action,
  tone = "primary",
  className,
}: {
  icon: IconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  tone?: "primary" | "smart";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-12 text-center sm:px-12",
        className,
      )}
    >
      <div
        className={cn(
          "mb-5 grid size-16 place-items-center rounded-xl",
          tone === "smart" ? "bg-teal-50 text-teal-700" : "bg-primary-50 text-primary-600",
        )}
      >
        <Icon name={icon} size={28} />
      </div>
      <h2 className="mb-2 text-xl font-semibold">{title}</h2>
      {description && (
        <p className="mb-6 max-w-130 text-base leading-6 text-text-secondary">{description}</p>
      )}
      {action}
    </div>
  );
}
