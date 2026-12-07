"use client";

import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { Icon } from "./icon";
import { useToast } from "./toast";

function useCopy() {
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
  successMessage,
}: {
  value: string;
  children: ReactNode;
  successMessage?: string;
}) {
  const copy = useCopy();
  return (
    <Button variant="secondary" size="s" icon="copy" onClick={() => copy(value, successMessage)}>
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
