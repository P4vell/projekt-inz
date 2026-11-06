import "server-only";
import { and, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { startOfIsoWeek, weekDates } from "@/lib/calendar-grid";
import { addDaysToIsoDate, dayStartInZone, formatTime, isoDateInZone } from "@/lib/format";
import { fail, notFoundError, type Failure } from "@/lib/result";
import { minuteMs } from "@/lib/scheduling/intervals";
import {
  generateRecommendations,
  type RecommendationDraft,
  type RecommendationInput,
} from "@/lib/scheduling/recommendations";
import {
  meetingHeatmap,
  scoreSchedule,
  type Heatmap,
  type ScheduleScore,
} from "@/lib/scheduling/schedule-score";
import { recommendationPayloadSchema } from "@/lib/validation/smart";
import { env } from "@/lib/env";
import { db } from "@/server/db/client";
import { bookings, eventTypes, profiles, recommendations } from "@/server/db/schema";
import { canCreateFocusBlocks, createFocusBlock } from "@/server/google/focus";
import { getDefaultSchedule } from "@/server/services/availability";
import { bookingBusyBlocks, externalBusyBlocks } from "@/server/services/booking/busy";
import { type Booking } from "@/server/services/booking/public";
import { issueRescheduleToken, type BookingTokenPair } from "@/server/services/booking/tokens";
import { saveManualBooking } from "@/server/services/bookings";
import { planningContext, scheduleAvailability } from "./planning";

export type WeekChoice = "current" | "next";

export type Recommendation = typeof recommendations.$inferSelect;

export type SmartOverview = {
  weekStart: string;
  dates: string[];
  timeZone: string;
  score: ScheduleScore;
  heatmap: Heatmap;
  recommendations: Recommendation[];
  canCreateFocusBlocks: boolean;
};

export type ApplyOutcome = {
  message: string;
  link?: string;
  rescheduled?: { bookingId: string; tokens: BookingTokenPair };
};

async function profileTimeZone(userId: string): Promise<string> {
  const [row] = await db
    .select({ timeZone: profiles.timeZone })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);
  return row?.timeZone ?? "Europe/Warsaw";
}

export function weekStartFor(now: Date, timeZone: string, choice: WeekChoice): string {
  const current = startOfIsoWeek(isoDateInZone(now, timeZone));
  return choice === "next" ? addDaysToIsoDate(current, 7) : current;
}

export async function loadRecommendationInput(
  userId: string,
  weekStart: string,
  now: Date,
): Promise<RecommendationInput & { canCreateFocusBlocks: boolean }> {
  const timeZone = await profileTimeZone(userId);
  const dates = weekDates(weekStart);
  const range = {
    start: dayStartInZone(weekStart, timeZone).getTime(),
    end: dayStartInZone(addDaysToIsoDate(weekStart, 7), timeZone).getTime(),
  };
  const [schedule, bookingBusy, external, meetingRows, typeRows, focusAllowed] = await Promise.all([
    getDefaultSchedule(userId),
    bookingBusyBlocks(db, userId, range),
    externalBusyBlocks(userId, range),
    db
      .select()
      .from(bookings)
      .where(
        and(
          eq(bookings.hostId, userId),
          inArray(bookings.status, ["confirmed", "pending"]),
          lt(bookings.startAt, new Date(range.end)),
          gt(bookings.endAt, new Date(range.start)),
        ),
      ),
    db
      .select({
        id: eventTypes.id,
        bufferAfterMinutes: eventTypes.bufferAfterMinutes,
        maxBookingsPerDay: eventTypes.maxBookingsPerDay,
        isActive: eventTypes.isActive,
      })
      .from(eventTypes)
      .where(eq(eventTypes.userId, userId)),
    canCreateFocusBlocks(userId),
  ]);
  const planning = await planningContext({
    hostId: userId,
    timeZone,
    availability: scheduleAvailability(schedule),
    busy: [...bookingBusy, ...external],
  });
  return {
    ...planning,
    timeZone,
    dates,
    weekStart,
    now,
    canCreateFocusBlocks: focusAllowed,
    eventTypes: typeRows,
    meetings: meetingRows.map((row) => ({
      id: row.id,
      title: row.title,
      eventTypeId: row.eventTypeId,
      createdBy: row.createdBy,
      status: row.status === "pending" ? "pending" : "confirmed",
      start: row.startAt.getTime(),
      end: row.endAt.getTime(),
      bufferBefore: row.bufferBeforeMinutes,
      bufferAfter: row.bufferAfterMinutes,
    })),
  };
}

async function persistDrafts(userId: string, weekStart: string, drafts: RecommendationDraft[]) {
  if (drafts.length === 0) return;
  await db
    .insert(recommendations)
    .values(
      drafts.map((draft) => ({
        userId,
        weekStart,
        kind: draft.kind,
        fingerprint: draft.fingerprint,
        title: draft.title,
        description: draft.description,
        payload: draft.payload,
        scoreBefore: draft.scoreBefore,
        scoreAfter: draft.scoreAfter,
      })),
    )
    .onConflictDoUpdate({
      target: [recommendations.userId, recommendations.fingerprint],
      set: {
        title: sql`excluded.title`,
        description: sql`excluded.description`,
        payload: sql`excluded.payload`,
        scoreBefore: sql`excluded.score_before`,
        scoreAfter: sql`excluded.score_after`,
      },
      setWhere: eq(recommendations.status, "proposed"),
    });
}

export async function getSmartOverview(
  userId: string,
  choice: WeekChoice,
  now: Date = new Date(),
): Promise<SmartOverview> {
  const timeZone = await profileTimeZone(userId);
  const weekStart = weekStartFor(now, timeZone, choice);
  const input = await loadRecommendationInput(userId, weekStart, now);
  const drafts = generateRecommendations(input);
  await persistDrafts(userId, weekStart, drafts);
  const rows =
    drafts.length === 0
      ? []
      : await db
          .select()
          .from(recommendations)
          .where(
            and(
              eq(recommendations.userId, userId),
              eq(recommendations.status, "proposed"),
              inArray(
                recommendations.fingerprint,
                drafts.map((draft) => draft.fingerprint),
              ),
            ),
          )
          .orderBy(
            desc(sql`${recommendations.scoreAfter} - ${recommendations.scoreBefore}`),
            recommendations.fingerprint,
          );
  return {
    weekStart,
    dates: input.dates.slice(),
    timeZone,
    score: scoreSchedule(input),
    heatmap: meetingHeatmap(input),
    recommendations: rows,
    canCreateFocusBlocks: input.canCreateFocusBlocks,
  };
}

async function claim(userId: string, id: string): Promise<Recommendation | null> {
  const [row] = await db
    .update(recommendations)
    .set({ status: "applied", resolvedAt: new Date() })
    .where(
      and(
        eq(recommendations.id, id),
        eq(recommendations.userId, userId),
        eq(recommendations.status, "proposed"),
      ),
    )
    .returning();
  return row ?? null;
}

async function release(id: string): Promise<void> {
  await db
    .update(recommendations)
    .set({ status: "proposed", resolvedAt: null })
    .where(eq(recommendations.id, id));
}

const staleMessage = "Ta rekomendacja jest już nieaktualna. Odśwież stronę.";

async function execute(
  userId: string,
  row: Recommendation,
  now: Date,
): Promise<{ ok: true; data: ApplyOutcome & { reference: string | null } } | Failure> {
  const parsed = recommendationPayloadSchema.safeParse(row.payload);
  if (!parsed.success) return fail(staleMessage);
  const payload = parsed.data;
  const fresh = generateRecommendations(await loadRecommendationInput(userId, row.weekStart, now));
  if (!fresh.some((draft) => draft.fingerprint === row.fingerprint)) return fail(staleMessage);

  switch (payload.type) {
    case "focus_block": {
      const start = new Date(payload.start);
      const end = new Date(payload.end);
      if (start <= now) return fail(staleMessage);
      const eventId = await createFocusBlock(userId, { start, end });
      if (!eventId) return fail("Połącz Google Calendar, aby tworzyć bloki skupienia.");
      return {
        ok: true,
        data: { message: "Dodano blok skupienia w Google Calendar.", reference: eventId },
      };
    }
    case "add_buffer": {
      await db
        .update(eventTypes)
        .set({
          bufferAfterMinutes: sql`greatest(${eventTypes.bufferAfterMinutes}, ${payload.bufferMinutes})`,
          updatedAt: now,
        })
        .where(and(eq(eventTypes.userId, userId), inArray(eventTypes.id, payload.eventTypeIds)));
      return {
        ok: true,
        data: {
          message: `Ustawiono ${payload.bufferMinutes} min bufora po spotkaniach.`,
          reference: null,
        },
      };
    }
    case "limit_day": {
      await db
        .update(eventTypes)
        .set({ maxBookingsPerDay: payload.maxPerDay, updatedAt: now })
        .where(
          and(
            eq(eventTypes.userId, userId),
            inArray(eventTypes.id, payload.eventTypeIds),
            or(
              isNull(eventTypes.maxBookingsPerDay),
              gt(eventTypes.maxBookingsPerDay, payload.maxPerDay),
            ),
          ),
        );
      return {
        ok: true,
        data: {
          message: `Ustawiono limit ${payload.maxPerDay} rezerwacji dziennie.`,
          reference: null,
        },
      };
    }
    case "reschedule_meeting": {
      const [booking] = await db
        .select()
        .from(bookings)
        .where(and(eq(bookings.id, payload.bookingId), eq(bookings.hostId, userId)))
        .limit(1);
      if (!booking || booking.status !== "confirmed" || booking.startAt <= now) {
        return fail(staleMessage);
      }
      if (booking.createdBy === "invitee") {
        const token = await issueRescheduleToken(db, booking.id, booking.endAt);
        return {
          ok: true,
          data: {
            message: "Skopiuj link i wyślij go uczestnikowi.",
            link: `${env().APP_URL}/booking/${token}`,
            reference: booking.id,
          },
        };
      }
      return moveHostBooking(userId, booking, new Date(payload.to), now);
    }
  }
}

async function moveHostBooking(
  userId: string,
  booking: Booking,
  target: Date,
  now: Date,
): Promise<{ ok: true; data: ApplyOutcome & { reference: string | null } } | Failure> {
  const timeZone = await profileTimeZone(userId);
  const result = await saveManualBooking(
    userId,
    {
      id: booking.id,
      title: booking.title,
      eventTypeId: booking.eventTypeId,
      date: isoDateInZone(target, timeZone),
      time: (() => {
        const [hours = 0, minutes = 0] = formatTime(target, timeZone).split(":").map(Number);
        return hours * 60 + minutes;
      })(),
      durationMinutes: Math.round((booking.endAt.getTime() - booking.startAt.getTime()) / minuteMs),
      inviteeName: booking.inviteeName,
      inviteeEmail: booking.inviteeEmail,
      locationKind: booking.locationKind,
      locationValue: booking.locationValue,
      hostNotes: booking.hostNotes,
      notifyInvitee: true,
      acknowledgeConflicts: false,
    },
    now,
  );
  if (!result.ok)
    return fail(result.error === "Popraw zaznaczone pola." ? staleMessage : result.error);
  const tokens = result.data.tokens;
  return {
    ok: true,
    data: {
      message: "Spotkanie zostało przeniesione.",
      reference: booking.id,
      rescheduled: tokens ? { bookingId: booking.id, tokens } : undefined,
    },
  };
}

export async function applyRecommendation(
  userId: string,
  id: string,
  now: Date = new Date(),
): Promise<{ ok: true; data: ApplyOutcome } | Failure> {
  const row = await claim(userId, id);
  if (!row) return fail(notFoundError);
  try {
    const result = await execute(userId, row, now);
    if (!result.ok) {
      await release(row.id);
      return result;
    }
    const { reference, ...outcome } = result.data;
    await db
      .update(recommendations)
      .set({ resultReference: reference })
      .where(eq(recommendations.id, row.id));
    return { ok: true, data: outcome };
  } catch (error) {
    await release(row.id);
    throw error;
  }
}

export async function dismissRecommendation(
  userId: string,
  id: string,
): Promise<{ ok: true; data: null } | Failure> {
  const [row] = await db
    .update(recommendations)
    .set({ status: "dismissed", resolvedAt: new Date() })
    .where(
      and(
        eq(recommendations.id, id),
        eq(recommendations.userId, userId),
        eq(recommendations.status, "proposed"),
      ),
    )
    .returning({ id: recommendations.id });
  return row ? { ok: true, data: null } : fail(notFoundError);
}
