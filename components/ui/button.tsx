import Link from "next/link";
import { type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";
import { Spinner } from "./spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "smart" | "danger";
export type ButtonSize = "s" | "m" | "l";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-primary-600 text-white shadow-xs hover:bg-primary-700",
  secondary: "border-border-strong bg-surface text-text-secondary hover:bg-subtle hover:text-text",
  ghost: "bg-transparent text-text-secondary hover:bg-subtle hover:text-text",
  smart: "bg-teal-600 text-white hover:bg-teal-700",
  danger: "bg-error text-white hover:opacity-90",
};

const sizeClasses: Record<ButtonSize, string> = {
  s: "min-h-8 px-3 text-xs",
  m: "min-h-10 px-3.5 text-base",
  l: "min-h-12 px-5 text-base",
};

export function buttonClasses({
  variant = "primary",
  size = "m",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-md border border-transparent font-semibold whitespace-nowrap transition duration-150 hover:-translate-y-px disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}

type ButtonOwnProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconPosition?: "start" | "end";
  loading?: boolean;
  children?: ReactNode;
};

function ButtonContent({
  icon,
  iconPosition = "start",
  size = "m",
  loading,
  children,
}: ButtonOwnProps) {
  const iconSize = size === "s" ? 16 : 18;
  const iconNode = loading ? (
    <Spinner size={iconSize} />
  ) : icon ? (
    <Icon name={icon} size={iconSize} />
  ) : null;
  return (
    <>
      {iconPosition === "start" && iconNode}
      {children !== undefined && <span>{children}</span>}
      {iconPosition === "end" && iconNode}
    </>
  );
}

export function Button({
  variant,
  size,
  icon,
  iconPosition,
  loading,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonOwnProps & Omit<ComponentProps<"button">, "children">) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      <ButtonContent icon={icon} iconPosition={iconPosition} size={size} loading={loading}>
        {children}
      </ButtonContent>
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  icon,
  iconPosition,
  className,
  children,
  ...rest
}: ButtonOwnProps & Omit<ComponentProps<typeof Link>, "children">) {
  return (
    <Link className={buttonClasses({ variant, size, className })} {...rest}>
      <ButtonContent icon={icon} iconPosition={iconPosition} size={size}>
        {children}
      </ButtonContent>
    </Link>
  );
}

export function IconButton({
  icon,
  label,
  className,
  size = 20,
  type = "button",
  ...rest
}: { icon: IconName; label: string; size?: number } & Omit<
  ComponentProps<"button">,
  "children" | "aria-label"
>) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "relative grid size-10 shrink-0 place-items-center rounded-md text-text-secondary hover:bg-subtle hover:text-text disabled:opacity-50",
        className,
      )}
      {...rest}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}
