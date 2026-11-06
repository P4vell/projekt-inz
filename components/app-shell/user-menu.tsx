"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

export type ShellUser = { name: string; email: string; avatarUrl: string | null };

export function UserMenu({
  user,
  collapsed,
  signOutAction,
  placement = "top",
}: {
  user: ShellUser;
  collapsed: boolean;
  signOutAction: () => Promise<void>;
  placement?: "top" | "bottom";
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={collapsed ? `Menu konta: ${user.name}` : undefined}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "grid w-full items-center gap-2.5 rounded-md px-1 py-2 text-left hover:bg-subtle",
          collapsed ? "flex justify-center" : "grid-cols-[36px_1fr_20px]",
        )}
      >
        <Avatar name={user.name} src={user.avatarUrl} />
        {!collapsed && (
          <>
            <span className="min-w-0">
              <strong className="block truncate text-sm font-semibold">{user.name}</strong>
              <span className="mt-0.5 block truncate text-2xs text-text-muted">{user.email}</span>
            </span>
            <Icon name="more" size={18} className="text-text-muted" />
          </>
        )}
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className={cn(
            "absolute z-40 w-56 rounded-lg border border-border bg-surface p-1 shadow-lg",
            placement === "top" ? "bottom-full left-0 mb-2" : "top-full right-0 mt-2",
          )}
        >
          <Link
            role="menuitem"
            href="/app/settings"
            onClick={() => setOpen(false)}
            className="flex min-h-10 items-center gap-2.5 rounded-md px-3 text-sm hover:bg-subtle"
          >
            <Icon name="settings" size={18} /> Ustawienia
          </Link>
          <form action={signOutAction}>
            <button
              role="menuitem"
              type="submit"
              className="flex min-h-10 w-full items-center gap-2.5 rounded-md px-3 text-sm text-error hover:bg-error-bg"
            >
              <Icon name="logout" size={18} /> Wyloguj
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
