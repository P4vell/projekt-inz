"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./button";
import { Eyebrow } from "./card";
import { Icon, type IconName } from "./icon";

export function Dialog({
  open,
  onClose,
  title,
  eyebrow,
  icon,
  variant = "modal",
  footer,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  icon?: IconName;
  variant?: "modal" | "drawer";
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "bg-surface p-0 text-text shadow-lg",
        variant === "modal" &&
          "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-140 rounded-xl",
        variant === "drawer" &&
          "my-0 mr-0 ml-auto h-dvh max-h-dvh w-full max-w-120 rounded-none sm:rounded-l-xl",
        className,
      )}
    >
      {open && (
        <div className={cn("flex flex-col", variant === "drawer" ? "h-full" : "max-h-[inherit]")}>
          <div className="flex items-center gap-3 px-4 pt-4 pb-4 sm:px-6 sm:pt-6">
            {icon && (
              <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-teal-600 text-white">
                <Icon name={icon} />
              </div>
            )}
            <div className="min-w-0">
              {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
              <h2 id={titleId} className="text-xl font-semibold">
                {title}
              </h2>
            </div>
            <IconButton icon="x" label="Zamknij" onClick={onClose} className="ml-auto" />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 sm:px-6 sm:pb-6">{children}</div>
          {footer && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-border px-4 py-4 sm:px-6">
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
