import { type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...rest }: ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-lg border border-border bg-surface shadow-xs", className)}
      {...rest}
    />
  );
}

export function SectionHeading({
  title,
  description,
  action,
  as: Heading = "h2",
  id,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  as?: "h2" | "h3";
  id?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <Heading id={id} className="text-md font-semibold">
          {title}
        </Heading>
        {description && <p className="mt-0.5 text-2xs text-text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeading({
  eyebrow,
  eyebrowTone = "primary",
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  eyebrowTone?: "primary" | "smart";
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-start justify-between gap-6 sm:mb-8 sm:items-end">
      <div className="min-w-0">
        {eyebrow && (
          <span
            className={cn(
              "mb-1 block text-xs font-semibold tracking-[0.06em] uppercase",
              eyebrowTone === "smart" ? "text-teal-700" : "text-primary-600",
            )}
          >
            {eyebrow}
          </span>
        )}
        <h1 className="text-2xl font-semibold tracking-[-0.015em] sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-base text-text-secondary">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Eyebrow({
  children,
  tone = "smart",
  className,
}: {
  children: ReactNode;
  tone?: "smart" | "primary";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "text-2xs font-bold tracking-[0.06em] uppercase",
        tone === "smart" ? "text-teal-700" : "text-primary-600",
        className,
      )}
    >
      {children}
    </span>
  );
}
