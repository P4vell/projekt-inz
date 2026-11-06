import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

export type BadgeTone = "success" | "pending" | "muted" | "smart" | "error" | "primary";

const toneClasses: Record<BadgeTone, string> = {
  success: "bg-success-bg text-success",
  pending: "bg-warning-bg text-warning",
  muted: "bg-subtle text-text-secondary",
  smart: "bg-teal-50 text-teal-700",
  error: "bg-error-bg text-error",
  primary: "bg-primary-50 text-primary-700",
};

export function Badge({
  tone = "muted",
  icon,
  children,
  className,
}: {
  tone?: BadgeTone;
  icon?: IconName;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex w-max items-center gap-1 rounded-full px-2 py-1 text-2xs leading-none font-semibold",
        toneClasses[tone],
        className,
      )}
    >
      {icon && <Icon name={icon} size={13} />}
      {children}
    </span>
  );
}
