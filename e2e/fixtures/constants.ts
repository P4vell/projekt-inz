export const e2ePort = 3100;
export const e2eBaseUrl = `http://localhost:${e2ePort}`;
export const e2eTimeZone = "Europe/Warsaw";

export const e2eHost = {
  name: "Ewa Organizatorka",
  email: "e2e-host@slotly.test",
  password: "E2eHaslo!2026",
  slug: "e2e-host",
  eventName: "Konsultacja",
  eventSlug: "konsultacja",
  existingMeeting: "Przegląd projektu",
};

export function warsawDate(offsetDays: number, from: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: e2eTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(from.getTime() + offsetDays * 24 * 60 * 60 * 1000));
}
