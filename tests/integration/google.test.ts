import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { bookings, connectedCalendars, externalEvents } from "@/server/db/schema";
import { storeGoogleTokens } from "@/server/google/connection";
import { googleEventIdFor, syncBookingToGoogle } from "@/server/google/events";
import { googleBusyBlocks } from "@/server/google/freebusy";
import { setGoogleTransport } from "@/server/google/http";
import { googleScopes } from "@/server/google/scopes";
import { parseGoogleEvent, syncGoogleConnection } from "@/server/google/sync";
import { createTestUser, resetDatabase } from "../support/db";

type Call = { method: string; url: string; body: unknown };
type Handler = (call: Call) => { status: number; body?: unknown } | undefined;

let calls: Call[] = [];
let handler: Handler = () => undefined;

function json(status: number, body?: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(async () => {
  await resetDatabase();
  calls = [];
  handler = () => undefined;
  setGoogleTransport({
    fetch: async (input, init) => {
      const call = {
        method: init?.method ?? "GET",
        url: input,
        body: typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : undefined,
      };
      calls.push(call);
      const response = handler(call);
      return response ? json(response.status, response.body) : json(404, { error: "not_found" });
    },
    sleep: async () => {},
  });
});

afterEach(() => {
  setGoogleTransport({ fetch: () => Promise.reject(new Error("network disabled")) });
});

async function connectedHost() {
  const host = await createTestUser({ timeZone: "Europe/Warsaw" });
  const connection = await storeGoogleTokens({
    userId: host.id,
    providerAccountId: "google-1",
    accountEmail: "host@example.com",
    accessToken: "access-token",
    refreshToken: "refresh-token",
    expiresAtSeconds: Math.floor(Date.now() / 1000) + 3600,
    scope: googleScopes.join(" "),
  });
  await db.insert(connectedCalendars).values({
    connectionId: connection.id,
    googleCalendarId: "primary@example.com",
    summary: "Kalendarz główny",
    isPrimary: true,
    accessRole: "owner",
    checkConflicts: true,
    isWriteTarget: true,
  });
  return { host, connection };
}

describe("freebusy", () => {
  it("returns live busy blocks, caches them and subtracts ignored intervals", async () => {
    const { host } = await connectedHost();
    handler = (call) =>
      call.url.endsWith("/freeBusy")
        ? {
            status: 200,
            body: {
              calendars: {
                "primary@example.com": {
                  busy: [
                    { start: "2030-03-05T09:00:00Z", end: "2030-03-05T10:00:00Z" },
                    { start: "2030-03-05T12:00:00Z", end: "2030-03-05T13:00:00Z" },
                  ],
                },
              },
            },
          }
        : undefined;
    const range = {
      start: Date.parse("2030-03-05T00:00:00Z"),
      end: Date.parse("2030-03-06T00:00:00Z"),
    };
    const now = new Date("2030-03-04T12:00:00Z");
    const first = await googleBusyBlocks(host.id, range, { now });
    expect(first).toHaveLength(2);
    expect(first?.[0]?.source).toBe("google");

    const second = await googleBusyBlocks(host.id, range, {
      now,
      ignore: [
        { start: Date.parse("2030-03-05T12:00:00Z"), end: Date.parse("2030-03-05T13:00:00Z") },
      ],
    });
    expect(second).toHaveLength(1);
    expect(calls.filter((call) => call.url.endsWith("/freeBusy"))).toHaveLength(1);
  });

  it("returns null when Google fails so callers fall back to synced events", async () => {
    const { host } = await connectedHost();
    handler = () => ({ status: 500, body: { error: { message: "boom" } } });
    const result = await googleBusyBlocks(host.id, { start: 0, end: 86_400_000 });
    expect(result).toBeNull();
  });

  it("returns null without a connection", async () => {
    const host = await createTestUser();
    expect(await googleBusyBlocks(host.id, { start: 0, end: 1 })).toBeNull();
    expect(calls).toHaveLength(0);
  });
});

describe("booking event sync", () => {
  async function insertBooking(hostId: string) {
    const [booking] = await db
      .insert(bookings)
      .values({
        hostId,
        title: "Konsultacja",
        startAt: new Date("2030-03-05T09:00:00Z"),
        endAt: new Date("2030-03-05T09:30:00Z"),
        status: "confirmed",
        inviteeName: "Piotr",
        inviteeEmail: "piotr@example.com",
        inviteeTimeZone: "Europe/Warsaw",
        locationKind: "google_meet",
        createdBy: "invitee",
      })
      .returning();
    if (!booking) throw new Error("insert failed");
    return booking;
  }

  it("creates an event with a deterministic id and stores the Meet link", async () => {
    const { host } = await connectedHost();
    const booking = await insertBooking(host.id);
    handler = (call) =>
      call.method === "POST" && call.url.includes("/events")
        ? {
            status: 200,
            body: {
              id: googleEventIdFor(booking.id),
              etag: '"1"',
              hangoutLink: "https://meet.google.com/abc",
            },
          }
        : undefined;
    expect(await syncBookingToGoogle(booking.id)).toBe("synced");
    const insert = calls.find((call) => call.method === "POST");
    expect(insert?.url).toContain("conferenceDataVersion=1");
    expect(insert?.url).toContain("sendUpdates=none");
    expect(insert?.body).toMatchObject({
      id: googleEventIdFor(booking.id),
      conferenceData: { createRequest: { requestId: booking.id } },
      extendedProperties: { private: { slotlyBookingId: booking.id } },
    });
    const [stored] = await db.select().from(bookings).where(eq(bookings.id, booking.id));
    expect(stored?.meetUrl).toBe("https://meet.google.com/abc");
    expect(stored?.googleSyncStatus).toBe("synced");
    expect(stored?.googleCalendarId).toBe("primary@example.com");
  });

  it("recovers from a duplicate insert by patching the existing event", async () => {
    const { host } = await connectedHost();
    const booking = await insertBooking(host.id);
    handler = (call) => {
      if (call.method === "POST") return { status: 409, body: { error: { message: "duplicate" } } };
      if (call.method === "PATCH")
        return { status: 200, body: { id: googleEventIdFor(booking.id) } };
      return undefined;
    };
    expect(await syncBookingToGoogle(booking.id)).toBe("synced");
    expect(calls.map((call) => call.method)).toEqual(["POST", "PATCH"]);
  });

  it("deletes the event after cancellation and tolerates already-deleted events", async () => {
    const { host } = await connectedHost();
    const booking = await insertBooking(host.id);
    await db
      .update(bookings)
      .set({
        status: "cancelled",
        googleCalendarId: "primary@example.com",
        googleEventId: "slotlyexisting",
      })
      .where(eq(bookings.id, booking.id));
    handler = (call) => (call.method === "DELETE" ? { status: 410, body: {} } : undefined);
    expect(await syncBookingToGoogle(booking.id)).toBe("synced");
    expect(calls.map((call) => call.method)).toEqual(["DELETE"]);
  });

  it("marks the booking as failed when Google keeps failing", async () => {
    const { host } = await connectedHost();
    const booking = await insertBooking(host.id);
    handler = () => ({ status: 503, body: { error: { message: "unavailable" } } });
    expect(await syncBookingToGoogle(booking.id)).toBe("failed");
    expect(calls).toHaveLength(4);
    const [stored] = await db.select().from(bookings).where(eq(bookings.id, booking.id));
    expect(stored?.googleSyncStatus).toBe("failed");
  });
});

describe("incremental calendar sync", () => {
  it("stores events, then resyncs fully when the sync token expires", async () => {
    const { connection } = await connectedHost();
    let listCalls = 0;
    handler = (call) => {
      if (call.url.includes("/calendarList")) {
        return {
          status: 200,
          body: {
            items: [
              {
                id: "primary@example.com",
                summary: "Kalendarz",
                primary: true,
                accessRole: "owner",
              },
            ],
          },
        };
      }
      if (call.url.includes("/events")) {
        listCalls += 1;
        if (call.url.includes("syncToken=token-1")) return { status: 410, body: { error: "gone" } };
        return {
          status: 200,
          body: {
            items: [
              {
                id: `event-${listCalls}`,
                summary: "Spotkanie zespołu",
                start: { dateTime: "2030-03-05T10:00:00Z" },
                end: { dateTime: "2030-03-05T11:00:00Z" },
              },
              {
                id: "free",
                transparency: "transparent",
                start: { date: "2030-03-06" },
                end: { date: "2030-03-07" },
              },
            ],
            nextSyncToken: listCalls === 1 ? "token-1" : "token-2",
          },
        };
      }
      return undefined;
    };

    const first = await syncGoogleConnection(connection, new Date("2030-03-01T00:00:00Z"));
    expect(first).toEqual({ ok: true, calendars: 1, events: 2 });
    const second = await syncGoogleConnection(connection, new Date("2030-03-01T00:10:00Z"));
    expect(second.ok).toBe(true);

    const rows = await db.select().from(externalEvents);
    expect(rows.map((row) => row.googleEventId).sort()).toEqual(["event-3", "free"]);
    const [calendar] = await db.select().from(connectedCalendars);
    expect(calendar?.syncToken).toBe("token-2");
  });
});

describe("parseGoogleEvent", () => {
  it("maps all-day events to local midnight in the host time zone", () => {
    const parsed = parseGoogleEvent(
      { id: "a", start: { date: "2030-07-01" }, end: { date: "2030-07-02" } },
      "Europe/Warsaw",
    );
    expect(parsed?.startAt.toISOString()).toBe("2030-06-30T22:00:00.000Z");
    expect(parsed?.isAllDay).toBe(true);
  });

  it("recognises cancelled, transparent and Slotly-owned events", () => {
    expect(parseGoogleEvent({ id: "c", status: "cancelled" }, "UTC")?.cancelled).toBe(true);
    const parsed = parseGoogleEvent(
      {
        id: "s",
        transparency: "transparent",
        start: { dateTime: "2030-01-01T10:00:00Z" },
        end: { dateTime: "2030-01-01T11:00:00Z" },
        extendedProperties: {
          private: { slotlyBookingId: "6f1c1c0e-2f7a-4f1e-9a43-1d2c3b4a5e6f", slotlyFocus: "1" },
        },
      },
      "UTC",
    );
    expect(parsed?.isBusy).toBe(false);
    expect(parsed?.slotlyBookingId).toBe("6f1c1c0e-2f7a-4f1e-9a43-1d2c3b4a5e6f");
    expect(parsed?.slotlyFocusBlock).toBe(true);
    expect(parseGoogleEvent({ id: "bad", start: {}, end: {} }, "UTC")).toBeNull();
  });
});
