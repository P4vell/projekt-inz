import "server-only";
import { and, eq, inArray, notInArray } from "drizzle-orm";
import { db } from "@/server/db/client";
import { connectedCalendars } from "@/server/db/schema";
import { type CalendarConnection, withGoogleAccess } from "./connection";
import { googleRequest } from "./http";

export type ConnectedCalendar = typeof connectedCalendars.$inferSelect;

type CalendarListResponse = {
  items?: Array<{
    id: string;
    summary?: string;
    summaryOverride?: string;
    backgroundColor?: string;
    primary?: boolean;
    accessRole?: string;
    deleted?: boolean;
  }>;
  nextPageToken?: string;
};

const calendarApi = "https://www.googleapis.com/calendar/v3";

export const writableRoles = new Set(["owner", "writer"]);

export async function syncCalendarList(
  connection: CalendarConnection,
): Promise<ConnectedCalendar[]> {
  const items: NonNullable<CalendarListResponse["items"]> = [];
  await withGoogleAccess(connection, async (accessToken) => {
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({ minAccessRole: "reader", maxResults: "250" });
      if (pageToken) params.set("pageToken", pageToken);
      const { data } = await googleRequest<CalendarListResponse>(
        accessToken,
        `${calendarApi}/users/me/calendarList?${params}`,
      );
      items.push(...(data.items ?? []).filter((item) => !item.deleted));
      pageToken = data.nextPageToken;
    } while (pageToken);
  });

  return db.transaction(async (tx) => {
    const existing = await tx
      .select()
      .from(connectedCalendars)
      .where(eq(connectedCalendars.connectionId, connection.id));
    const existingById = new Map(existing.map((calendar) => [calendar.googleCalendarId, calendar]));
    const hasWriteTarget = existing.some(
      (calendar) =>
        calendar.isWriteTarget && items.some((item) => item.id === calendar.googleCalendarId),
    );

    for (const item of items) {
      const current = existingById.get(item.id);
      const accessRole = item.accessRole ?? "reader";
      if (current) {
        await tx
          .update(connectedCalendars)
          .set({
            summary: item.summaryOverride ?? item.summary ?? item.id,
            backgroundColor: item.backgroundColor ?? null,
            isPrimary: Boolean(item.primary),
            accessRole,
            isWriteTarget: current.isWriteTarget && writableRoles.has(accessRole),
          })
          .where(eq(connectedCalendars.id, current.id));
        continue;
      }
      await tx.insert(connectedCalendars).values({
        connectionId: connection.id,
        googleCalendarId: item.id,
        summary: item.summaryOverride ?? item.summary ?? item.id,
        backgroundColor: item.backgroundColor ?? null,
        isPrimary: Boolean(item.primary),
        accessRole,
        checkConflicts: Boolean(item.primary),
        isWriteTarget: Boolean(item.primary) && !hasWriteTarget && writableRoles.has(accessRole),
      });
    }

    const keepIds = items.map((item) => item.id);
    await tx
      .delete(connectedCalendars)
      .where(
        keepIds.length > 0
          ? and(
              eq(connectedCalendars.connectionId, connection.id),
              notInArray(connectedCalendars.googleCalendarId, keepIds),
            )
          : eq(connectedCalendars.connectionId, connection.id),
      );

    return tx
      .select()
      .from(connectedCalendars)
      .where(eq(connectedCalendars.connectionId, connection.id))
      .orderBy(connectedCalendars.summary);
  });
}

export async function listConnectedCalendars(connectionId: string): Promise<ConnectedCalendar[]> {
  return db
    .select()
    .from(connectedCalendars)
    .where(eq(connectedCalendars.connectionId, connectionId))
    .orderBy(connectedCalendars.summary);
}

export async function conflictCalendars(connectionId: string): Promise<ConnectedCalendar[]> {
  return db
    .select()
    .from(connectedCalendars)
    .where(
      and(
        eq(connectedCalendars.connectionId, connectionId),
        eq(connectedCalendars.checkConflicts, true),
      ),
    );
}

export async function writeTargetCalendar(connectionId: string): Promise<ConnectedCalendar | null> {
  const [calendar] = await db
    .select()
    .from(connectedCalendars)
    .where(
      and(
        eq(connectedCalendars.connectionId, connectionId),
        eq(connectedCalendars.isWriteTarget, true),
      ),
    )
    .limit(1);
  return calendar ?? null;
}

export async function updateCalendarSettings(input: {
  connectionId: string;
  conflictCalendarIds: string[];
  writeTargetId: string | null;
}): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(connectedCalendars)
      .set({ checkConflicts: false, isWriteTarget: false })
      .where(eq(connectedCalendars.connectionId, input.connectionId));
    if (input.conflictCalendarIds.length > 0) {
      await tx
        .update(connectedCalendars)
        .set({ checkConflicts: true })
        .where(
          and(
            eq(connectedCalendars.connectionId, input.connectionId),
            inArray(connectedCalendars.id, input.conflictCalendarIds),
          ),
        );
    }
    if (input.writeTargetId) {
      await tx
        .update(connectedCalendars)
        .set({ isWriteTarget: true })
        .where(
          and(
            eq(connectedCalendars.connectionId, input.connectionId),
            eq(connectedCalendars.id, input.writeTargetId),
            inArray(connectedCalendars.accessRole, [...writableRoles]),
          ),
        );
    }
  });
}
