"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

export type MenuItem =
  | {
      key: string;
      label: string;
      icon?: IconName;
      tone?: "danger";
      onSelect: () => void;
      disabled?: boolean;
    }
  | { key: string; label: string; icon?: IconName; tone?: "danger"; href: string };

const itemClasses =
  "flex min-h-10 w-full items-center gap-2.5 rounded-md px-3 text-left text-sm outline-none hover:bg-subtle focus-visible:bg-subtle disabled:opacity-50";

export function Menu({
  label,
  items,
  icon = "more",
  align = "end",
  className,
}: {
  label: string;
  items: MenuItem[];
  icon?: IconName;
  align?: "start" | "end";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>("[role=menuitem]:not([disabled])")?.focus();
    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  function close(restoreFocus = true) {
    setOpen(false);
    if (restoreFocus) buttonRef.current?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const elements = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not([disabled])") ?? [],
    );
    const index = elements.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      elements[(index + 1) % elements.length]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      elements[(index - 1 + elements.length) % elements.length]?.focus();
    } else if (event.key === "Home") {
      event.preventDefault();
      elements[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      elements[elements.length - 1]?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        title={label}
        onClick={() => setOpen((value) => !value)}
        className="grid size-10 place-items-center rounded-md text-text-secondary hover:bg-subtle hover:text-text"
      >
        <Icon name={icon} />
      </button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onKeyDown}
          className={cn(
            "absolute top-full z-40 mt-1 w-56 rounded-lg border border-border bg-surface p-1 shadow-lg",
            align === "end" ? "right-0" : "left-0",
          )}
        >
          {items.map((item) =>
            "href" in item ? (
              <Link
                key={item.key}
                role="menuitem"
                href={item.href}
                onClick={() => close(false)}
                className={cn(
                  itemClasses,
                  item.tone === "danger" && "text-error hover:bg-error-bg",
                )}
              >
                {item.icon && <Icon name={item.icon} size={18} />}
                {item.label}
              </Link>
            ) : (
              <button
                key={item.key}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  close();
                  item.onSelect();
                }}
                className={cn(
                  itemClasses,
                  item.tone === "danger" &&
                    "text-error hover:bg-error-bg focus-visible:bg-error-bg",
                )}
              >
                {item.icon && <Icon name={item.icon} size={18} />}
                {item.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
