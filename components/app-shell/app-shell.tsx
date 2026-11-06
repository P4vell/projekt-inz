"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import { BrandMark } from "@/components/ui/brand";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { MobileNav } from "./mobile-nav";
import { isActive, primaryNav, settingsNav, type NavItem } from "./nav-items";
import { Topbar } from "./topbar";
import { UserMenu, type ShellUser } from "./user-menu";

export const sidebarCookie = "slotly-sidebar";

function NavLink({
  item,
  pathname,
  collapsed,
}: {
  item: NavItem;
  pathname: string;
  collapsed: boolean;
}) {
  const active = isActive(pathname, item.href);
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        "flex min-h-11 w-full items-center gap-3 rounded-md text-base font-medium whitespace-nowrap",
        collapsed ? "justify-center px-0" : "justify-center px-0 md:justify-start md:px-3",
        active
          ? "bg-primary-50 font-semibold text-primary-700"
          : "text-text-secondary hover:bg-subtle hover:text-text",
      )}
    >
      <Icon name={item.icon} />
      <span className={cn(collapsed ? "sr-only" : "sr-only md:not-sr-only")}>{item.label}</span>
    </Link>
  );
}

export function AppShell({
  user,
  bookingPageUrl,
  initialCollapsed,
  signOutAction,
  banner,
  children,
}: {
  user: ShellUser;
  bookingPageUrl: string | null;
  initialCollapsed: boolean;
  signOutAction: () => Promise<void>;
  banner?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${sidebarCookie}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <div className="min-h-screen bg-page pb-(--height-bottom-nav) text-text sm:pb-0">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-surface px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Przejdź do treści
      </a>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-20 hidden w-(--width-rail) flex-col border-r border-border bg-surface px-3 pb-4 transition-[width] duration-200 sm:flex",
          collapsed ? "md:w-(--width-rail)" : "md:w-(--width-sidebar) md:px-4",
        )}
      >
        <Link
          href="/app"
          className="flex h-(--height-topbar) items-center justify-center gap-3 text-lg font-bold tracking-[-0.02em] md:justify-start"
          aria-label="Slotly — pulpit"
        >
          <BrandMark />
          <span className={cn(collapsed ? "hidden" : "hidden md:inline")}>Slotly</span>
        </Link>
        <nav aria-label="Główna nawigacja" className="mt-6 flex flex-col gap-1">
          {primaryNav.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} collapsed={collapsed} />
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-2">
          <NavLink item={settingsNav} pathname={pathname} collapsed={collapsed} />
          <div className="border-t border-border pt-3">
            <UserMenu
              user={user}
              collapsed={collapsed}
              signOutAction={signOutAction}
              placement="top"
            />
          </div>
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            className={cn(
              "hidden min-h-8 items-center gap-3 px-3 text-xs text-text-muted hover:text-text md:flex",
              collapsed && "justify-center px-0",
            )}
          >
            <Icon
              name="chevron-left"
              size={18}
              className={cn("transition-transform", collapsed && "rotate-180")}
            />
            <span className={cn(collapsed && "sr-only")}>
              {collapsed ? "Rozwiń menu" : "Zwiń menu"}
            </span>
          </button>
        </div>
      </aside>
      <div
        className={cn(
          "min-h-screen transition-[margin] duration-200 sm:ml-(--width-rail)",
          collapsed ? "md:ml-(--width-rail)" : "md:ml-(--width-sidebar)",
        )}
      >
        <Topbar user={user} bookingPageUrl={bookingPageUrl} />
        {banner}
        <main id="main-content" className="mx-auto max-w-360 px-4 py-6 sm:p-6 md:p-8">
          {children}
        </main>
      </div>
      <MobileNav pathname={pathname} signOutAction={signOutAction} />
    </div>
  );
}
