import { describe, expect, it } from "vitest";
import { googleCalendarAddUrl } from "./calendar-links";
import { buildIcs } from "./ics";

const event = {
  uid: "booking-1@slotly",
  start: new Date("2026-11-17T12:30:00Z"),
  end: new Date("2026-11-17T13:00:00Z"),
  summary: "Konsultacja; wstępna, z Anną",
  description: "Linia 1\nLinia 2",
  organizer: { name: 'Anna "AK" Kowalska', email: "anna@example.com" },
  attendee: { name: "Piotr Nowak", email: "piotr@example.com" },
  now: new Date("2026-11-01T10:00:00Z"),
};

describe("buildIcs", () => {
  it("produces a valid VEVENT with UTC timestamps and CRLF line endings", () => {
    const ics = buildIcs(event);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261117T123000Z\r\n");
    expect(ics).toContain("DTEND:20261117T130000Z\r\n");
    expect(ics).toContain("DTSTAMP:20261101T100000Z\r\n");
    expect(ics).toContain("METHOD:PUBLISH");
    expect(ics).toContain("STATUS:CONFIRMED");
  });

  it("escapes text values and quotes parameters", () => {
    const ics = buildIcs(event);
    expect(ics).toContain("SUMMARY:Konsultacja\\; wstępna\\, z Anną");
    expect(ics).toContain("DESCRIPTION:Linia 1\\nLinia 2");
    expect(ics).toContain('ORGANIZER;CN="Anna AK Kowalska":mailto:anna@example.com');
  });

  it("folds long lines at 75 octets", () => {
    const ics = buildIcs({ ...event, description: "ż".repeat(100) });
    for (const line of ics.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain(`DESCRIPTION:${"ż".repeat(100)}`);
  });

  it("marks cancellations", () => {
    const ics = buildIcs({ ...event, method: "CANCEL", sequence: 2 });
    expect(ics).toContain("METHOD:CANCEL");
    expect(ics).toContain("STATUS:CANCELLED");
    expect(ics).toContain("SEQUENCE:2");
  });
});

describe("googleCalendarAddUrl", () => {
  it("encodes the event as a template link", () => {
    const url = new URL(
      googleCalendarAddUrl({ title: "Spotkanie & co", start: event.start, end: event.end }),
    );
    expect(url.hostname).toBe("calendar.google.com");
    expect(url.searchParams.get("text")).toBe("Spotkanie & co");
    expect(url.searchParams.get("dates")).toBe("20261117T123000Z/20261117T130000Z");
  });
});
