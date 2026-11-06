import { type IconName } from "@/components/ui/icon";

export const sidebarCookie = "slotly-sidebar";

export type NavItem = { href: string; label: string; shortLabel: string; icon: IconName };

export const primaryNav: NavItem[] = [
  { href: "/app", label: "Pulpit", shortLabel: "Pulpit", icon: "home" },
  { href: "/app/calendar", label: "Kalendarz", shortLabel: "Kalendarz", icon: "calendar" },
  { href: "/app/bookings", label: "Spotkania", shortLabel: "Spotkania", icon: "video" },
  { href: "/app/event-types", label: "Typy wydarzeń", shortLabel: "Typy", icon: "link" },
  { href: "/app/availability", label: "Dostępność", shortLabel: "Dostępność", icon: "clock" },
  {
    href: "/app/smart-scheduling",
    label: "Inteligentne planowanie",
    shortLabel: "Smart",
    icon: "sparkles",
  },
  { href: "/app/integrations", label: "Integracje", shortLabel: "Integracje", icon: "google" },
];

export const settingsNav: NavItem = {
  href: "/app/settings",
  label: "Ustawienia",
  shortLabel: "Ustawienia",
  icon: "settings",
};

export const mobileNav: NavItem[] = [
  primaryNav[0]!,
  primaryNav[1]!,
  primaryNav[2]!,
  primaryNav[5]!,
];

export function isActive(pathname: string, href: string): boolean {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(href + "/");
}
