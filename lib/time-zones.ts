const fallbackZones = [
  "UTC",
  "Europe/Warsaw",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Kyiv",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Asia/Tokyo",
  "Australia/Sydney",
];

export function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function allTimeZones(): string[] {
  const supported =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : fallbackZones;
  return supported.includes("UTC") ? supported : ["UTC", ...supported];
}

export function timeZoneOffsetLabel(timeZone: string, at: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      timeZoneName: "shortOffset",
    }).formatToParts(at);
    const offset = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT";
    return offset === "GMT" ? "GMT+0" : offset;
  } catch {
    return "GMT";
  }
}

export function timeZoneAbbreviation(timeZone: string, at: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("pl-PL", {
      timeZone,
      timeZoneName: "short",
    }).formatToParts(at);
    return parts.find((part) => part.type === "timeZoneName")?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}

export function timeZoneLabel(timeZone: string, at: Date = new Date()): string {
  return `${timeZone.replaceAll("_", " ")} (${timeZoneAbbreviation(timeZone, at)})`;
}

export function timeZoneOptions(at: Date = new Date()): Array<{ value: string; label: string }> {
  return allTimeZones().map((zone) => ({
    value: zone,
    label: `${zone.replaceAll("_", " ")} · ${timeZoneOffsetLabel(zone, at)}`,
  }));
}
