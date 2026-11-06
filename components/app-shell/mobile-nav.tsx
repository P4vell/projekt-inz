"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { isActive, mobileNav, primaryNav, settingsNav } from "./nav-items";

export function MobileNav({
  pathname,
  signOutAction,
}: {
  pathname: string;
  signOutAction: () => Promise<void>;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreItems = [...primaryNav.filter((item) => !mobileNav.includes(item)), settingsNav];
  const moreActive = moreItems.some((item) => isActive(pathname, item.href));

  useEffect(() => {
    if (!moreOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMoreOpen(false);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [moreOpen]);

  return (
    <>
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 sm:hidden"
          onClick={() => setMoreOpen(false)}
          aria-hidden="true"
        />
      )}
      {moreOpen && (
        <div
          id="mobile-more-menu"
          className="fixed inset-x-2 bottom-[calc(var(--height-bottom-nav)+8px)] z-50 rounded-xl border border-border bg-surface p-2 shadow-lg sm:hidden"
        >
          <nav aria-label="Więcej opcji">
            {moreItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
                className="flex min-h-12 items-center gap-3 rounded-md px-3 text-base aria-[current=page]:bg-primary-50 aria-[current=page]:text-primary-700"
              >
                <Icon name={item.icon} />
                {item.label}
              </Link>
            ))}
          </nav>
          <form action={signOutAction} className="mt-1 border-t border-border pt-1">
            <button
              type="submit"
              className="flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-base text-error"
            >
              <Icon name="logout" /> Wyloguj
            </button>
          </form>
        </div>
      )}
      <nav
        aria-label="Nawigacja mobilna"
        className="fixed inset-x-0 bottom-0 z-50 grid h-(--height-bottom-nav) grid-cols-5 border-t border-border bg-surface/95 px-2 pt-1.5 pb-[max(6px,env(safe-area-inset-bottom))] backdrop-blur-md sm:hidden"
      >
        {mobileNav.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-col items-center justify-center gap-0.5 text-2xs font-medium",
                active ? "text-primary-600" : "text-text-muted",
              )}
            >
              <Icon name={item.icon} />
              <span className="truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-controls="mobile-more-menu"
          onClick={() => setMoreOpen((value) => !value)}
          className={cn(
            "flex min-w-0 flex-col items-center justify-center gap-0.5 text-2xs font-medium",
            moreActive || moreOpen ? "text-primary-600" : "text-text-muted",
          )}
        >
          <Icon name="menu" />
          <span>Więcej</span>
        </button>
      </nav>
    </>
  );
}
