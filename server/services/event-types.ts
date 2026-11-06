import "server-only";
import { and, asc, count, eq, gte, ilike, inArray, max, notInArray, or } from "drizzle-orm";
import { fail, notFoundError, ok, type Result } from "@/lib/result";
import { type EventTypeInput } from "@/lib/validation/event-type";
import { db, type Executor } from "@/server/db/client";
import { isUniqueViolation } from "@/server/db/errors";
import {
  availabilitySchedules,
  bookings,
  eventTypeQuestions,
  eventTypes,
} from "@/server/db/schema";

export type EventType = typeof eventTypes.$inferSelect;
export type EventTypeQuestion = typeof eventTypeQuestions.$inferSelect;
export type EventTypeWithQuestions = EventType & { questions: EventTypeQuestion[] };

const slugTakenMessage = "Masz już typ wydarzenia z tym adresem";

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function listEventTypes(
  userId: string,
  options: { activeOnly?: boolean; query?: string } = {},
): Promise<Array<EventType & { upcomingCount: number }>> {
  const conditions = [eq(eventTypes.userId, userId)];
  if (options.activeOnly) conditions.push(eq(eventTypes.isActive, true));
  if (options.query) {
    const pattern = `%${escapeLike(options.query)}%`;
    const search = or(ilike(eventTypes.name, pattern), ilike(eventTypes.slug, pattern));
    if (search) conditions.push(search);
  }
  const rows = await db
    .select()
    .from(eventTypes)
    .where(and(...conditions))
    .orderBy(asc(eventTypes.position), asc(eventTypes.createdAt));
  if (rows.length === 0) return [];
  const upcoming = await db
    .select({ eventTypeId: bookings.eventTypeId, total: count() })
    .from(bookings)
    .where(
      and(
        eq(bookings.hostId, userId),
        inArray(
          bookings.eventTypeId,
          rows.map((row) => row.id),
        ),
        inArray(bookings.status, ["confirmed", "pending"]),
        gte(bookings.startAt, new Date()),
      ),
    )
    .groupBy(bookings.eventTypeId);
  return rows.map((row) => ({
    ...row,
    upcomingCount: upcoming.find((entry) => entry.eventTypeId === row.id)?.total ?? 0,
  }));
}

export async function countEventTypes(userId: string): Promise<{ active: number; all: number }> {
  const rows = await db
    .select({ isActive: eventTypes.isActive, total: count() })
    .from(eventTypes)
    .where(eq(eventTypes.userId, userId))
    .groupBy(eventTypes.isActive);
  const active = rows.find((row) => row.isActive)?.total ?? 0;
  const inactive = rows.find((row) => !row.isActive)?.total ?? 0;
  return { active, all: active + inactive };
}

export async function getOwnedEventType(
  userId: string,
  eventTypeId: string,
  executor: Executor = db,
): Promise<EventTypeWithQuestions | null> {
  const [eventType] = await executor
    .select()
    .from(eventTypes)
    .where(and(eq(eventTypes.id, eventTypeId), eq(eventTypes.userId, userId)))
    .limit(1);
  if (!eventType) return null;
  const questions = await executor
    .select()
    .from(eventTypeQuestions)
    .where(eq(eventTypeQuestions.eventTypeId, eventType.id))
    .orderBy(asc(eventTypeQuestions.position));
  return { ...eventType, questions };
}

async function scheduleBelongsToUser(
  executor: Executor,
  userId: string,
  scheduleId: string | null,
): Promise<boolean> {
  if (!scheduleId) return true;
  const [schedule] = await executor
    .select({ id: availabilitySchedules.id })
    .from(availabilitySchedules)
    .where(and(eq(availabilitySchedules.id, scheduleId), eq(availabilitySchedules.userId, userId)))
    .limit(1);
  return Boolean(schedule);
}

function eventTypeValues(input: EventTypeInput) {
  const { questions: _questions, ...values } = input;
  return values;
}

async function syncQuestions(
  executor: Executor,
  eventTypeId: string,
  questions: EventTypeInput["questions"],
): Promise<void> {
  const keptIds = questions.flatMap((question) => (question.id ? [question.id] : []));
  await executor
    .delete(eventTypeQuestions)
    .where(
      keptIds.length > 0
        ? and(
            eq(eventTypeQuestions.eventTypeId, eventTypeId),
            notInArray(eventTypeQuestions.id, keptIds),
          )
        : eq(eventTypeQuestions.eventTypeId, eventTypeId),
    );
  for (const [position, question] of questions.entries()) {
    const values = {
      label: question.label,
      kind: question.kind,
      required: question.required,
      options: question.options,
      position,
    };
    if (question.id) {
      const [updated] = await executor
        .update(eventTypeQuestions)
        .set(values)
        .where(
          and(
            eq(eventTypeQuestions.id, question.id),
            eq(eventTypeQuestions.eventTypeId, eventTypeId),
          ),
        )
        .returning({ id: eventTypeQuestions.id });
      if (updated) continue;
    }
    await executor.insert(eventTypeQuestions).values({ ...values, eventTypeId });
  }
}

export async function createEventType(
  userId: string,
  input: EventTypeInput,
): Promise<Result<{ id: string }>> {
  try {
    return await db.transaction(async (tx) => {
      if (!(await scheduleBelongsToUser(tx, userId, input.scheduleId))) return fail(notFoundError);
      const [last] = await tx
        .select({ position: max(eventTypes.position) })
        .from(eventTypes)
        .where(eq(eventTypes.userId, userId));
      const [created] = await tx
        .insert(eventTypes)
        .values({ ...eventTypeValues(input), userId, position: (last?.position ?? -1) + 1 })
        .returning({ id: eventTypes.id });
      if (!created) throw new Error("Event type insert returned no row");
      await syncQuestions(
        tx,
        created.id,
        input.questions.map(({ id: _id, ...question }) => question),
      );
      return ok({ id: created.id });
    });
  } catch (error) {
    if (isUniqueViolation(error)) return fail(slugTakenMessage, { slug: slugTakenMessage });
    throw error;
  }
}

export async function updateEventType(
  userId: string,
  eventTypeId: string,
  input: EventTypeInput,
): Promise<Result> {
  try {
    return await db.transaction(async (tx) => {
      if (!(await scheduleBelongsToUser(tx, userId, input.scheduleId))) return fail(notFoundError);
      const [updated] = await tx
        .update(eventTypes)
        .set(eventTypeValues(input))
        .where(and(eq(eventTypes.id, eventTypeId), eq(eventTypes.userId, userId)))
        .returning({ id: eventTypes.id });
      if (!updated) return fail(notFoundError);
      await syncQuestions(tx, eventTypeId, input.questions);
      return ok();
    });
  } catch (error) {
    if (isUniqueViolation(error)) return fail(slugTakenMessage, { slug: slugTakenMessage });
    throw error;
  }
}

async function uniqueCopySlug(executor: Executor, userId: string, slug: string): Promise<string> {
  const taken = new Set(
    (
      await executor
        .select({ slug: eventTypes.slug })
        .from(eventTypes)
        .where(and(eq(eventTypes.userId, userId), ilike(eventTypes.slug, `${escapeLike(slug)}%`)))
    ).map((row) => row.slug),
  );
  const base = `${slug.slice(0, 32)}-kopia`;
  if (!taken.has(base)) return base;
  for (let attempt = 2; attempt < 100; attempt += 1) {
    if (!taken.has(`${base}-${attempt}`)) return `${base}-${attempt}`;
  }
  return `${base}-${crypto.randomUUID().slice(0, 4)}`;
}

export async function duplicateEventType(
  userId: string,
  eventTypeId: string,
): Promise<Result<{ id: string }>> {
  return db.transaction(async (tx) => {
    const source = await getOwnedEventType(userId, eventTypeId, tx);
    if (!source) return fail(notFoundError);
    const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, questions, ...values } = source;
    const [last] = await tx
      .select({ position: max(eventTypes.position) })
      .from(eventTypes)
      .where(eq(eventTypes.userId, userId));
    const [created] = await tx
      .insert(eventTypes)
      .values({
        ...values,
        name: `${source.name} (kopia)`.slice(0, 80),
        slug: await uniqueCopySlug(tx, userId, source.slug),
        isActive: false,
        position: (last?.position ?? 0) + 1,
      })
      .returning({ id: eventTypes.id });
    if (!created) throw new Error("Event type insert returned no row");
    if (questions.length > 0) {
      await tx.insert(eventTypeQuestions).values(
        questions.map((question) => ({
          eventTypeId: created.id,
          label: question.label,
          kind: question.kind,
          required: question.required,
          options: question.options,
          position: question.position,
        })),
      );
    }
    return ok({ id: created.id });
  });
}

export async function setEventTypeActive(
  userId: string,
  eventTypeId: string,
  isActive: boolean,
): Promise<Result> {
  const [updated] = await db
    .update(eventTypes)
    .set({ isActive })
    .where(and(eq(eventTypes.id, eventTypeId), eq(eventTypes.userId, userId)))
    .returning({ id: eventTypes.id });
  return updated ? ok() : fail(notFoundError);
}

export async function deleteEventType(userId: string, eventTypeId: string): Promise<Result> {
  const [deleted] = await db
    .delete(eventTypes)
    .where(and(eq(eventTypes.id, eventTypeId), eq(eventTypes.userId, userId)))
    .returning({ id: eventTypes.id });
  return deleted ? ok() : fail(notFoundError);
}
