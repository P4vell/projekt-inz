import { type IconName } from "@/components/ui/icon";

export const eventTypeColors = ["primary", "teal", "amber", "green", "rose", "slate"] as const;
export type EventTypeColor = (typeof eventTypeColors)[number];

export const eventTypeColorClasses: Record<
  EventTypeColor,
  { label: string; soft: string; solid: string; border: string }
> = {
  primary: {
    label: "Indygo",
    soft: "bg-primary-100 text-primary-700",
    solid: "bg-primary-600",
    border: "border-l-primary-600",
  },
  teal: {
    label: "Morski",
    soft: "bg-teal-50 text-teal-700",
    solid: "bg-teal-600",
    border: "border-l-teal-600",
  },
  amber: {
    label: "Bursztynowy",
    soft: "bg-warning-bg text-warning",
    solid: "bg-warning",
    border: "border-l-warning",
  },
  green: {
    label: "Zielony",
    soft: "bg-success-bg text-success",
    solid: "bg-success",
    border: "border-l-success",
  },
  rose: {
    label: "Czerwony",
    soft: "bg-error-bg text-error",
    solid: "bg-error",
    border: "border-l-error",
  },
  slate: {
    label: "Grafitowy",
    soft: "bg-subtle text-text-secondary",
    solid: "bg-slate-600",
    border: "border-l-slate-600",
  },
};

export function toEventTypeColor(color: string): EventTypeColor {
  return (eventTypeColors as readonly string[]).includes(color)
    ? (color as EventTypeColor)
    : "primary";
}

export function colorClasses(color: string) {
  return eventTypeColorClasses[toEventTypeColor(color)];
}

export const locationKinds = ["google_meet", "phone", "in_person", "custom_url"] as const;
export type LocationKind = (typeof locationKinds)[number];

export const locationMeta: Record<
  LocationKind,
  { label: string; icon: IconName; valueLabel?: string; placeholder?: string }
> = {
  google_meet: { label: "Google Meet", icon: "video" },
  phone: {
    label: "Telefon",
    icon: "phone",
    valueLabel: "Numer telefonu",
    placeholder: "+48 600 000 000",
  },
  in_person: {
    label: "Spotkanie osobiste",
    icon: "map-pin",
    valueLabel: "Adres",
    placeholder: "ul. Marszałkowska 1, Warszawa",
  },
  custom_url: {
    label: "Własny link",
    icon: "globe",
    valueLabel: "Adres URL spotkania",
    placeholder: "https://zoom.us/j/…",
  },
};

export const questionKindLabels = {
  text: "Krótka odpowiedź",
  textarea: "Długa odpowiedź",
  select: "Lista wyboru",
} as const;

export const durationPresets = [15, 30, 45, 60, 90] as const;

export function publicEventUrl(appUrl: string, profileSlug: string, eventSlug: string): string {
  return `${appUrl}/${profileSlug}/${eventSlug}`;
}
