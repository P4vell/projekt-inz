import "server-only";
import { and, asc, count, eq, gt, inArray, ne } from "drizzle-orm";
import { fail, ok, type Result } from "@/lib/result";
import { describeUserAgent } from "@/lib/user-agent";
import { type ProfileSettingsInput } from "@/lib/validation/settings";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { db } from "@/server/db/client";
import { isUniqueViolation } from "@/server/db/errors";
import {
  bookings,
  calendarConnections,
  passwordCredentials,
  profiles,
  sessions,
  users,
} from "@/server/db/schema";
import { removeUpcomingSlotlyEvents } from "@/server/google/cleanup";
import { findGoogleConnection, revokeGoogleAccess } from "@/server/google/connection";
import { notifyBookingCancelled } from "./booking/notify";
import { hostForNotifications } from "./bookings";
import { isSlugAvailable } from "./profile";

export type SessionView = { device: string; createdAt: Date; current: boolean };

export type AccountOverview = {
  email: string;
  createdAt: Date;
  hasPassword: boolean;
  google: { email: string; status: "connected" | "disconnected" | "error" } | null;
  sessions: SessionView[];
  upcomingBookings: number;
};

const slugTaken = "Ten adres jest już zajęty";
export const accountDeletedReason = "Organizator usunął konto w Slotly.";

export async function getAccountOverview(
  userId: string,
  currentSessionId: string,
  now: Date = new Date(),
): Promise<AccountOverview | null> {
  const [row] = await db
    .select({
      email: users.email,
      createdAt: users.createdAt,
      passwordHash: passwordCredentials.passwordHash,
    })
    .from(users)
    .leftJoin(passwordCredentials, eq(passwordCredentials.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) return null;
  const [connection, active, [upcoming]] = await Promise.all([
    findGoogleConnection(userId),
    db
      .select({
        token: sessions.sessionToken,
        userAgent: sessions.userAgent,
        createdAt: sessions.createdAt,
      })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), gt(sessions.expires, now)))
      .orderBy(asc(sessions.createdAt)),
    db
      .select({ value: count() })
      .from(bookings)
      .where(
        and(
          eq(bookings.hostId, userId),
          gt(bookings.startAt, now),
          inArray(bookings.status, ["confirmed", "pending"]),
        ),
      ),
  ]);
  return {
    email: row.email,
    createdAt: row.createdAt,
    hasPassword: Boolean(row.passwordHash),
    google: connection ? { email: connection.accountEmail, status: connection.status } : null,
    sessions: active
      .map((session) => ({
        device: describeUserAgent(session.userAgent),
        createdAt: session.createdAt,
        current: session.token === currentSessionId,
      }))
      .sort((a, b) => Number(b.current) - Number(a.current)),
    upcomingBookings: upcoming?.value ?? 0,
  };
}

export async function updateProfileSettings(
  userId: string,
  input: ProfileSettingsInput,
  avatar: { data: Buffer; mimeType: string } | null | undefined,
): Promise<Result> {
  if (!(await isSlugAvailable(input.slug, userId))) return fail(slugTaken, { slug: slugTaken });
  const avatarChange =
    avatar === undefined
      ? {}
      : avatar
        ? { avatar: avatar.data, avatarMimeType: avatar.mimeType, avatarUpdatedAt: new Date() }
        : { avatar: null, avatarMimeType: null, avatarUpdatedAt: null };
  try {
    await db.transaction(async (tx) => {
      await tx.update(users).set({ name: input.name }).where(eq(users.id, userId));
      await tx
        .update(profiles)
        .set({ slug: input.slug, bio: input.bio, timeZone: input.timeZone, ...avatarChange })
        .where(eq(profiles.userId, userId));
    });
    return ok();
  } catch (error) {
    if (isUniqueViolation(error)) return fail(slugTaken, { slug: slugTaken });
    throw error;
  }
}

export async function changePassword(
  userId: string,
  currentSessionId: string,
  input: { currentPassword: string; password: string },
): Promise<Result> {
  const [existing] = await db
    .select({ hash: passwordCredentials.passwordHash })
    .from(passwordCredentials)
    .where(eq(passwordCredentials.userId, userId))
    .limit(1);
  if (existing) {
    const valid =
      input.currentPassword.length > 0 &&
      (await verifyPassword(input.currentPassword, existing.hash));
    if (!valid) {
      const message = "Obecne hasło jest nieprawidłowe";
      return fail(message, { currentPassword: message });
    }
  }
  const passwordHash = await hashPassword(input.password);
  await db.transaction(async (tx) => {
    await tx
      .insert(passwordCredentials)
      .values({ userId, passwordHash })
      .onConflictDoUpdate({ target: passwordCredentials.userId, set: { passwordHash } });
    await tx
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), ne(sessions.sessionToken, currentSessionId)));
  });
  return ok();
}

export async function signOutOtherSessions(
  userId: string,
  currentSessionId: string,
): Promise<number> {
  const removed = await db
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), ne(sessions.sessionToken, currentSessionId)))
    .returning({ token: sessions.sessionToken });
  return removed.length;
}

export async function deleteAccount(
  userId: string,
  input: { confirmEmail: string; removeGoogleEvents: boolean },
  now: Date = new Date(),
): Promise<Result> {
  const host = await hostForNotifications(userId);
  if (!host) return fail("Nie znaleziono konta.");
  if (host.email.toLowerCase() !== input.confirmEmail) {
    const message = "Wpisz adres e-mail swojego konta, aby potwierdzić";
    return fail(message, { confirmEmail: message });
  }

  const upcoming = await db
    .select()
    .from(bookings)
    .where(
      and(
        eq(bookings.hostId, userId),
        gt(bookings.startAt, now),
        inArray(bookings.status, ["confirmed", "pending"]),
      ),
    );

  if (input.removeGoogleEvents) await removeUpcomingSlotlyEvents(userId, now);
  const connection = await findGoogleConnection(userId);
  if (connection) await revokeGoogleAccess(connection);

  await db.transaction(async (tx) => {
    await tx.delete(calendarConnections).where(eq(calendarConnections.userId, userId));
    await tx.delete(users).where(eq(users.id, userId));
  });

  await Promise.all(
    upcoming.map((booking) =>
      notifyBookingCancelled({ ...booking, cancelReason: accountDeletedReason }, host, {
        notifyHost: false,
        notifyInvitee: true,
      }),
    ),
  );
  return ok();
}
