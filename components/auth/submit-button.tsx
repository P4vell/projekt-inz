"use client";

import { type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { type IconName } from "@/components/ui/icon";

export function SubmitButton({
  children,
  variant = "primary",
  size = "l",
  icon,
  iconPosition,
  className,
  disabled,
}: {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconPosition?: "start" | "end";
  className?: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      icon={icon}
      iconPosition={iconPosition}
      loading={pending}
      disabled={disabled}
      className={className}
    >
      {children}
    </Button>
  );
}
