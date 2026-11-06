"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Avatar } from "@/components/ui/avatar";
import { BrandMark } from "@/components/ui/brand";
import { buttonClasses } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { type ShellUser } from "./user-menu";

export function Topbar({
  user,
  bookingPageUrl,
}: {
  user: ShellUser;
  bookingPageUrl: string | null;
}) {
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <header className="sticky top-0 z-10 flex h-(--height-topbar) items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-6 md:px-8">
      <Link
        href="/app"
        className="flex items-center gap-2 font-bold sm:hidden"
        aria-label="Slotly — pulpit"
      >
        <BrandMark size="s" />
        <span>Slotly</span>
      </Link>
      <form
        action="/app/bookings"
        role="search"
        className="hidden h-9 w-60 items-center gap-2 rounded-md border border-border bg-page px-2.5 text-text-muted focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-primary-500/45 sm:flex md:w-80"
      >
        <Icon name="search" size={18} />
        <label htmlFor="global-search" className="sr-only">
          Szukaj spotkania lub osoby
        </label>
        <input
          ref={searchRef}
          id="global-search"
          name="q"
          type="search"
          placeholder="Szukaj spotkania lub osoby…"
          className="min-w-0 flex-1 border-0 bg-transparent text-sm text-text outline-none placeholder:text-text-muted"
        />
        <input type="hidden" name="tab" value="all" />
        <kbd className="rounded-sm border border-border bg-surface px-1.5 text-2xs text-text-muted">
          ⌘ K
        </kbd>
      </form>
      <div className="flex items-center gap-2">
        {bookingPageUrl && (
          <a
            href={bookingPageUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonClasses({ variant: "secondary", size: "s" })}
            aria-label="Podgląd strony rezerwacji (otwiera się w nowej karcie)"
          >
            <Icon name="link" size={16} />
            <span className="hidden md:inline">Podgląd strony rezerwacji</span>
          </a>
        )}
        <Link
          href="/app/settings"
          className="hidden rounded-full sm:block"
          aria-label="Ustawienia konta"
        >
          <Avatar name={user.name} src={user.avatarUrl} size="s" />
        </Link>
      </div>
    </header>
  );
}
