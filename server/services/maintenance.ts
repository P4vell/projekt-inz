import "server-only";
import { and, eq, isNull, lt, or, sql } from "drizzle-orm";
import { dayMs } from "@/lib/scheduling/intervals";
import { db } from "@/server/db/client";
import { bookingTokens, calendarConnections } from "@/server/db/schema";
import { purgeExpiredFreebusy } from "@/server/google/freebusy";
import { retryFailedBookingSyncs, syncGoogleConnection } from "@/server/google/sync";

const syncIntervalMs = 10 * 60_000;
const connectionsPerRun = 20;

export type MaintenanceReport = {
  connections: { synced: number; failed: number };
  bookingsResynced: number;
};

export async function runScheduledMaintenance(now: Date = new Date()): Promise<MaintenanceReport> {
  const due = await db
    .select()
    .from(calendarConnections)
    .where(
      and(
        eq(calendarConnections.status, "connected"),
        or(
          isNull(calendarConnections.lastSyncedAt),
          lt(calendarConnections.lastSyncedAt, new Date(now.getTime() - syncIntervalMs)),
        ),
      ),
    )
    .orderBy(sql`${calendarConnections.lastSyncedAt} asc nulls first`)
    .limit(connectionsPerRun);

  let synced = 0;
  let failed = 0;
  for (const connection of due) {
    const result = await syncGoogleConnection(connection, now);
    if (result.ok) synced += 1;
    else failed += 1;
  }

  const bookingsResynced = await retryFailedBookingSyncs(now);
  await Promise.all([
    db.execute(
      sql`delete from rate_limits where window_start < ${new Date(now.getTime() - dayMs)}`,
    ),
    purgeExpiredFreebusy(now),
    db
      .delete(bookingTokens)
      .where(lt(bookingTokens.expiresAt, new Date(now.getTime() - 30 * dayMs))),
  ]);

  return { connections: { synced, failed }, bookingsResynced };
}
