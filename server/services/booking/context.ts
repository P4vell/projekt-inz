import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db, type Executor } from "@/server/db/client";
import { eventTypeQuestions, eventTypes, profiles, users } from "@/server/db/schema";
import { scheduleForEventType, type ScheduleWithDetails } from "@/server/services/availability";
import { type EventTypeWithQuestions } from "@/server/services/event-types";

export type PublicHost = {
  id: string;
  name: string;
  email: string;
  slug: string;
  bio: string | null;
  timeZone: string;
  avatarUrl: string | null;
};

export type BookingContext = {
  host: PublicHost;
  eventType: EventTypeWithQuestions;
  schedule: ScheduleWithDetails | null;
};

export async function getPublicHost(
  slug: string,
  executor: Executor = db,
): Promise<PublicHost | null> {
  const [row] = await executor
    .select({ user: users, profile: profiles })
    .from(profiles)
    .innerJoin(users, eq(users.id, profiles.userId))
    .where(and(eq(profiles.slug, slug), eq(profiles.onboardingCompleted, true)))
    .limit(1);
  if (!row) return null;
  return {
    id: row.user.id,
    name: row.user.name ?? row.profile.slug,
    email: row.user.email,
    slug: row.profile.slug,
    bio: row.profile.bio,
    timeZone: row.profile.timeZone,
    avatarUrl: row.profile.avatarUpdatedAt
      ? `/api/avatar/${row.user.id}?v=${row.profile.avatarUpdatedAt.getTime()}`
      : row.user.image,
  };
}

export async function listPublicEventTypes(hostId: string) {
  return db
    .select()
    .from(eventTypes)
    .where(and(eq(eventTypes.userId, hostId), eq(eventTypes.isActive, true)))
    .orderBy(asc(eventTypes.position), asc(eventTypes.createdAt));
}

async function contextFor(
  host: PublicHost,
  where: ReturnType<typeof eq>,
  executor: Executor,
  activeOnly: boolean,
): Promise<BookingContext | null> {
  const [eventType] = await executor
    .select()
    .from(eventTypes)
    .where(
      activeOnly
        ? and(eq(eventTypes.userId, host.id), where, eq(eventTypes.isActive, true))
        : and(eq(eventTypes.userId, host.id), where),
    )
    .limit(1);
  if (!eventType) return null;
  const [questions, schedule] = await Promise.all([
    executor
      .select()
      .from(eventTypeQuestions)
      .where(eq(eventTypeQuestions.eventTypeId, eventType.id))
      .orderBy(asc(eventTypeQuestions.position)),
    scheduleForEventType(host.id, eventType.scheduleId, executor),
  ]);
  return { host, eventType: { ...eventType, questions }, schedule };
}

export async function getBookingContext(
  profileSlug: string,
  eventSlug: string,
  executor: Executor = db,
): Promise<BookingContext | null> {
  const host = await getPublicHost(profileSlug, executor);
  if (!host) return null;
  return contextFor(host, eq(eventTypes.slug, eventSlug), executor, true);
}

export async function getBookingContextById(
  hostId: string,
  eventTypeId: string,
  executor: Executor = db,
): Promise<BookingContext | null> {
  const [row] = await executor
    .select({ slug: profiles.slug })
    .from(profiles)
    .where(eq(profiles.userId, hostId))
    .limit(1);
  if (!row) return null;
  const host = await getPublicHost(row.slug, executor);
  if (!host) return null;
  return contextFor(host, eq(eventTypes.id, eventTypeId), executor, false);
}
