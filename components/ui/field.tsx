import { type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

export const inputClasses =
  "h-10 w-full min-w-0 rounded-md border border-border-strong bg-surface px-3 text-base text-text placeholder:text-text-muted disabled:bg-subtle disabled:text-text-muted aria-invalid:border-error";

export function Field({
  id,
  label,
  hint,
  error,
  optional,
  className,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("mb-5 grid gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-semibold text-text">
        {label}
        {optional && <span className="ml-1 font-normal text-text-muted">(opcjonalnie)</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-2xs text-text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="flex items-center gap-1 text-2xs text-error" role="alert">
          <Icon name="alert" size={14} />
          {error}
        </p>
      )}
    </div>
  );
}

export function describedBy(id: string, error?: string, hint?: ReactNode): string | undefined {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

export function Input({
  className,
  invalid,
  ...rest
}: ComponentProps<"input"> & { invalid?: boolean }) {
  return (
    <input className={cn(inputClasses, className)} aria-invalid={invalid || undefined} {...rest} />
  );
}

export function Textarea({
  className,
  invalid,
  ...rest
}: ComponentProps<"textarea"> & { invalid?: boolean }) {
  return (
    <textarea
      className={cn(inputClasses, "h-auto min-h-24 py-2", className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}

export function Select({
  className,
  invalid,
  children,
  ...rest
}: ComponentProps<"select"> & { invalid?: boolean }) {
  return (
    <select
      className={cn(inputClasses, "pr-8", className)}
      aria-invalid={invalid || undefined}
      {...rest}
    >
      {children}
    </select>
  );
}

export function InputPrefix({
  prefix,
  status,
  children,
}: {
  prefix: string;
  status?: "valid" | "invalid" | "checking";
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex h-10 items-center overflow-hidden rounded-md border bg-surface focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-primary-500/45",
        status === "invalid" ? "border-error" : "border-border-strong",
      )}
    >
      <span className="flex h-full items-center bg-subtle px-2.5 text-xs text-text-muted">
        {prefix}
      </span>
      {children}
      {status === "valid" && <Icon name="check" className="mr-2.5 text-success" />}
      {status === "invalid" && <Icon name="x" className="mr-2.5 text-error" />}
    </div>
  );
}

export const prefixedInputClasses =
  "h-full min-w-0 flex-1 border-0 bg-surface px-2 text-base text-text outline-none";

export function Checkbox({ className, ...rest }: ComponentProps<"input">) {
  return <input type="checkbox" className={cn("size-4 accent-primary-600", className)} {...rest} />;
}
