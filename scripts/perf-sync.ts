/**
 * Pomiar wydajności synchronizacji z Google Calendar i generowania terminów.
 *
 * Skrypt działa na bazie testowej (TEST_DATABASE_URL) i podmienia Google Calendar API na
 * symulowany serwer z konfigurowalnym opóźnieniem sieci. Dzięki temu wyniki są powtarzalne
 * i nie zależą od limitów Google ani od zawartości prawdziwego kalendarza.
 *
 * Uruchomienie:
 *   npm run perf:sync
 *   npm run perf:sync -- --latency=80 --sizes=100,500,1000,2500 --runs=5
 *
 * UWAGA: skrypt czyści wszystkie tabele w bazie TEST_DATABASE_URL.
 */
import { performance } from "node:perf_hooks";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

type Options = { latencyMs: number; sizes: number[]; runs: number; changes: number };

function parseOptions(argv: string[]): Options {
  const value = (name: string) =>
    argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  return {
    latencyMs: Number(value("latency") ?? 80),
    sizes: (value("sizes") ?? "100,500,1000,2500").split(",").map(Number),
    runs: Number(value("runs") ?? 5),
    changes: Number(value("changes") ?? 10),
  };
}

const options = parseOptions(process.argv.slice(2));
const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) throw new Error("Ustaw TEST_DATABASE_URL (osobna baza, skrypt czyści tabele).");
if (testUrl === process.env.DATABASE_URL) {
  throw new Error("TEST_DATABASE_URL musi wskazywać inną bazę niż DATABASE_URL.");
}
process.env.DATABASE_URL = testUrl;

const migrationDb = drizzle(testUrl);
await migrate(migrationDb, { migrationsFolder: "server/db/migrations" });
await migrationDb.$client.end();

// Moduły aplikacji importujemy dopiero po podmianie DATABASE_URL.
const { db, pool } = await import("@/server/db/client");
const { connectedCalendars, externalEvents, freebusyCache } = await import("@/server/db/schema");
const { storeGoogleTokens } = await import("@/server/google/connection");
const { googleBusyBlocks } = await import("@/server/google/freebusy");
const { setGoogleTransport } = await import("@/server/google/http");
const { googleScopes } = await import("@/server/google/scopes");
const { syncGoogleConnection } = await import("@/server/google/sync");
const { upsertDefaultWorkingHours } = await import("@/server/services/availability");
const { getBookingContext } = await import("@/server/services/booking/context");
const { availableSlots, availabilityInput, slotRules } =
  await import("@/server/services/booking/slots");
const { createEventType } = await import("@/server/services/event-types");
const { generateSlots } = await import("@/lib/scheduling/slots");
const { eventTypeSchema } = await import("@/lib/validation/event-type");
const { createTestUser, resetDatabase } = await import("@/tests/support/db");

// ---------------------------------------------------------------------------
// Symulowane Google Calendar API
// ---------------------------------------------------------------------------

type FakeEvent = {
  id: string;
  summary: string;
  start: { dateTime: string };
  end: { dateTime: string };
};

const now = new Date("2030-03-04T07:00:00Z");
const calendarId = "primary@example.com";
const pageSize = 250;
let calendarEvents: FakeEvent[] = [];
let changedEvents: FakeEvent[] = [];
let requestCount = 0;

function makeEvents(count: number, prefix: string): FakeEvent[] {
  return Array.from({ length: count }, (_, index) => {
    // 4 spotkania dziennie (8:00, 10:00, 12:00, 14:00 UTC), od 30 dni wstecz w przyszłość.
    const day = Math.floor(index / 4) - 30;
    const start = new Date(now.getTime() + day * 86_400_000);
    start.setUTCHours(8 + (index % 4) * 2, 0, 0, 0);
    const end = new Date(start.getTime() + 45 * 60_000);
    return {
      id: `${prefix}-${index}`,
      summary: `Wydarzenie ${index}`,
      start: { dateTime: start.toISOString() },
      end: { dateTime: end.toISOString() },
    };
  });
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function fakeGoogle(url: string): unknown {
  const parsed = new URL(url);
  if (parsed.pathname.endsWith("/users/me/calendarList")) {
    return {
      items: [{ id: calendarId, summary: "Kalendarz", primary: true, accessRole: "owner" }],
    };
  }
  if (parsed.pathname.endsWith("/freeBusy")) {
    return {
      calendars: {
        [calendarId]: {
          busy: calendarEvents.map((event) => ({
            start: event.start.dateTime,
            end: event.end.dateTime,
          })),
        },
      },
    };
  }
  if (parsed.pathname.endsWith("/events")) {
    if (parsed.searchParams.has("syncToken")) {
      return { items: changedEvents, nextSyncToken: "sync-incremental" };
    }
    const offset = Number(parsed.searchParams.get("pageToken") ?? 0);
    const items = calendarEvents.slice(offset, offset + pageSize);
    const next = offset + pageSize;
    return next < calendarEvents.length
      ? { items, nextPageToken: String(next) }
      : { items, nextSyncToken: "sync-full" };
  }
  return undefined;
}

setGoogleTransport({
  fetch: async (input) => {
    requestCount += 1;
    await new Promise((resolve) => setTimeout(resolve, options.latencyMs));
    const body = fakeGoogle(input);
    return body === undefined ? json({ error: "not_found" }, 404) : json(body);
  },
  sleep: async () => {},
});

// ---------------------------------------------------------------------------
// Pomocnicze
// ---------------------------------------------------------------------------

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

async function measure<T>(
  fn: () => Promise<T>,
): Promise<{ ms: number; requests: number; result: T }> {
  const before = requestCount;
  const start = performance.now();
  const result = await fn();
  return { ms: performance.now() - start, requests: requestCount - before, result };
}

const ms = (value: number) => `${value.toFixed(1)} ms`;

async function setupHost() {
  await resetDatabase();
  const host = await createTestUser({ slug: "perf", timeZone: "Europe/Warsaw" });
  await upsertDefaultWorkingHours(
    host.id,
    "Europe/Warsaw",
    [1, 2, 3, 4, 5].map((weekday) => ({ weekday, start: 9 * 60, end: 17 * 60 })),
  );
  const created = await createEventType(
    host.id,
    eventTypeSchema.parse({
      name: "Konsultacja",
      slug: "konsultacja",
      description: "",
      durationMinutes: 30,
      color: "primary",
      locationKind: "phone",
      locationValue: "+48 600 100 200",
      scheduleId: null,
      minimumNoticeMinutes: 60,
      bookingWindowDays: 60,
      bufferBeforeMinutes: 0,
      bufferAfterMinutes: 10,
      maxBookingsPerDay: null,
      slotIntervalMinutes: null,
      requiresConfirmation: false,
      isActive: true,
      questions: [],
    }),
  );
  if (!created.ok) throw new Error(created.error);
  const connection = await storeGoogleTokens({
    userId: host.id,
    providerAccountId: "google-perf",
    accountEmail: "perf@example.com",
    accessToken: "access-token",
    refreshToken: "refresh-token",
    expiresAtSeconds: Math.floor(Date.now() / 1000) + 3600,
    scope: googleScopes.join(" "),
  });
  await db.insert(connectedCalendars).values({
    connectionId: connection.id,
    googleCalendarId: calendarId,
    summary: "Kalendarz",
    isPrimary: true,
    accessRole: "owner",
    checkConflicts: true,
    isWriteTarget: true,
  });
  return { host, connection };
}

// ---------------------------------------------------------------------------
// Scenariusze
// ---------------------------------------------------------------------------

type Row = Record<string, string | number>;
const results: Record<string, Row[]> = { full: [], incremental: [], freebusy: [], slots: [] };

for (const size of options.sizes) {
  const fullRuns: number[] = [];
  const incrementalRuns: number[] = [];
  let fullRequests = 0;
  let incrementalRequests = 0;
  let stored = 0;

  for (let run = 0; run < options.runs; run += 1) {
    const { connection } = await setupHost();
    calendarEvents = makeEvents(size, `run${run}`);
    changedEvents = makeEvents(options.changes, `changed${run}`);

    const full = await measure(() => syncGoogleConnection(connection, now));
    if (!full.result.ok) throw new Error("Pełna synchronizacja nie powiodła się");
    fullRuns.push(full.ms);
    fullRequests = full.requests;
    stored = (await db.select({ id: externalEvents.id }).from(externalEvents)).length;

    const incremental = await measure(() =>
      syncGoogleConnection(connection, new Date(now.getTime() + 10 * 60_000)),
    );
    if (!incremental.result.ok) throw new Error("Synchronizacja przyrostowa nie powiodła się");
    incrementalRuns.push(incremental.ms);
    incrementalRequests = incremental.requests;
  }

  results.full!.push({
    "Wydarzeń w kalendarzu": size,
    "Zapisanych w bazie": stored,
    "Zapytań do Google": fullRequests,
    "Czas (mediana)": ms(median(fullRuns)),
    "Na wydarzenie": ms(median(fullRuns) / size),
  });
  results.incremental!.push({
    "Wydarzeń w kalendarzu": size,
    "Zmienionych wydarzeń": options.changes,
    "Zapytań do Google": incrementalRequests,
    "Czas (mediana)": ms(median(incrementalRuns)),
    "Przyspieszenie vs pełna": `${(median(fullRuns) / median(incrementalRuns)).toFixed(1)}×`,
  });
}

// Freebusy i generowanie terminów: kalendarz z największą liczbą wydarzeń.
{
  const size = Math.max(...options.sizes);
  const { host, connection } = await setupHost();
  calendarEvents = makeEvents(size, "slots");
  await syncGoogleConnection(connection, now);
  const range = { start: now.getTime(), end: now.getTime() + 30 * 86_400_000 };

  const missRuns: number[] = [];
  const hitRuns: number[] = [];
  let missRequests = 0;
  let hitRequests = 0;
  for (let run = 0; run < options.runs; run += 1) {
    await db.delete(freebusyCache);
    const miss = await measure(() => googleBusyBlocks(host.id, range, { now }));
    const hit = await measure(() => googleBusyBlocks(host.id, range, { now }));
    missRuns.push(miss.ms);
    hitRuns.push(hit.ms);
    missRequests = miss.requests;
    hitRequests = hit.requests;
  }
  results.freebusy!.push(
    {
      Wariant: "Bez cache (pierwsze zapytanie)",
      "Zapytań do Google": missRequests,
      "Czas (mediana)": ms(median(missRuns)),
    },
    {
      Wariant: "Z cache (TTL 2 min)",
      "Zapytań do Google": hitRequests,
      "Czas (mediana)": ms(median(hitRuns)),
    },
  );

  const context = await getBookingContext("perf", "konsultacja");
  if (!context) throw new Error("Brak kontekstu rezerwacji");
  const query = { range: { from: now, to: new Date(range.end) }, now };

  const endToEnd: number[] = [];
  let slotCount = 0;
  for (let run = 0; run < options.runs; run += 1) {
    const measured = await measure(() => availableSlots(context, query));
    endToEnd.push(measured.ms);
    slotCount = measured.result.length;
  }

  const availability = availabilityInput(context);
  if (!availability) throw new Error("Brak harmonogramu dostępności");
  // Do algorytmu trafiają tylko bloki z okna wyszukiwania, tak jak w pełnej ścieżce (zapytanie SQL).
  const busy = calendarEvents
    .map((event) => ({
      id: event.id,
      start: Date.parse(event.start.dateTime),
      end: Date.parse(event.end.dateTime),
      source: "google" as const,
    }))
    .filter((block) => block.end > range.start && block.start < range.end);
  const pure: number[] = [];
  for (let run = 0; run < Math.max(options.runs, 20); run += 1) {
    const start = performance.now();
    generateSlots({
      rules: slotRules(context),
      availability,
      busy,
      limitBookings: [],
      range: query.range,
      now,
    });
    pure.push(performance.now() - start);
  }

  results.slots!.push(
    {
      Wariant: "Sam algorytm generateSlots (CPU)",
      "Zajętych bloków w oknie": busy.length,
      "Wolnych terminów": slotCount,
      "Czas (mediana)": ms(median(pure)),
    },
    {
      Wariant: "Pełna ścieżka availableSlots (baza + freebusy z cache)",
      "Zajętych bloków w oknie": busy.length,
      "Wolnych terminów": slotCount,
      "Czas (mediana)": ms(median(endToEnd)),
    },
  );
}

await resetDatabase();
await pool.end();

// ---------------------------------------------------------------------------
// Raport (Markdown, gotowy do wklejenia)
// ---------------------------------------------------------------------------

function table(rows: Row[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]!);
  const line = (cells: Array<string | number>) => `| ${cells.join(" | ")} |`;
  return [
    line(headers),
    line(headers.map(() => "---")),
    ...rows.map((row) => line(headers.map((header) => row[header] ?? ""))),
  ].join("\n");
}

process.stdout.write(`
# Wyniki pomiarów wydajności

Parametry: symulowane opóźnienie Google API ${options.latencyMs} ms na zapytanie, ${options.runs} powtórzeń
(mediana), strona listy wydarzeń: ${pageSize} pozycji, Node.js ${process.version}.

## Pełna synchronizacja kalendarza

${table(results.full!)}

## Synchronizacja przyrostowa (syncToken)

${table(results.incremental!)}

## Zajętość (freebusy) z cache

${table(results.freebusy!)}

## Generowanie wolnych terminów (30 dni)

${table(results.slots!)}
`);
