"use client";

import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button, type ButtonSize, type ButtonVariant } from "./button";
import { Icon } from "./icon";
import { useToast } from "./toast";

export function useCopy() {
  const toast = useToast();
  return async (value: string, successMessage = "Skopiowano do schowka") => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(successMessage);
    } catch {
      toast.error("Nie udało się skopiować. Skopiuj ręcznie: " + value);
    }
  };
}

export function CopyButton({
  value,
  children,
  variant = "secondary",
  size = "s",
  successMessage,
  className,
}: {
  value: string;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  successMessage?: string;
  className?: string;
}) {
  const copy = useCopy();
  return (
    <Button
      variant={variant}
      size={size}
      icon="copy"
      className={className}
      onClick={() => copy(value, successMessage)}
    >
      {children}
    </Button>
  );
}

export function CopyLink({
  value,
  children,
  className,
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  const copy = useCopy();
  return (
    <button
      type="button"
      onClick={() => copy(value, "Link skopiowany")}
      className={cn(
        "flex w-max items-center gap-1.5 text-2xs font-semibold text-primary-600 hover:underline",
        className,
      )}
    >
      <Icon name="copy" size={16} />
      {children}
    </button>
  );
}
