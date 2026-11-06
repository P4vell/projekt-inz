export const calendarEventsScope = "https://www.googleapis.com/auth/calendar.events";
export const calendarReadonlyScope = "https://www.googleapis.com/auth/calendar.readonly";

export const googleScopes = [
  "openid",
  "email",
  "profile",
  calendarEventsScope,
  calendarReadonlyScope,
];

export function hasCalendarScopes(scope: string | null | undefined): boolean {
  const granted = new Set((scope ?? "").split(/\s+/));
  return granted.has(calendarEventsScope) && granted.has(calendarReadonlyScope);
}
