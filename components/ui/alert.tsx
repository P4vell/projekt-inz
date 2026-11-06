import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

const toneClasses = {
  error: "border-error/25 bg-error-bg text-error",
  warning: "border-warning/25 bg-warning-bg text-warning",
  success: "border-success/25 bg-success-bg text-success",
  info: "border-primary-200 bg-primary-50 text-primary-700",
  smart: "border-teal-100 bg-teal-50 text-teal-700",
} as const;

const toneIcons: Record<keyof typeof toneClasses, IconName> = {
  error: "alert",
  warning: "alert",
  success: "check",
  info: "info",
  smart: "sparkles",
};

export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
  live,
}: {
  tone?: keyof typeof toneClasses;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
  live?: boolean;
}) {
  return (
    <div
      role={live ? (tone === "error" ? "alert" : "status") : undefined}
      className={cn("flex items-start gap-2.5 rounded-md border p-3", toneClasses[tone], className)}
    >
      <Icon name={toneIcons[tone]} className="mt-0.5 shrink-0" size={18} />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <strong className="text-xs">{title}</strong>
        {children && <div className="text-2xs text-text-secondary">{children}</div>}
      </div>
      {action}
    </div>
  );
}
