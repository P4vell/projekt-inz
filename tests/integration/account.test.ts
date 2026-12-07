import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { db } from "@/server/db/client";
import { bookings, passwordCredentials, profiles, sessions, users } from "@/server/db/schema";
import {
  changePassword,
  deleteAccount,
  getAccountOverview,
  signOutOtherSessions,
  updateProfileSettings,
} from "@/server/services/account";
import { createTestUser, resetDatabase } from "../support/db";

const now = new Date("2030-03-03T12:00:00Z");
const future = new Date("2030-03-03T09:00:00Z").getTime() + 365 * 24 * 60 * 60_000;

async function addSession(userId: string, token: string, userAgent: string | null = null) {
  await db.insert(sessions).values({
    sessionToken: token,
    userId,
    userAgent,
    expires: new Date(future),
  });
}

beforeEach(async () => {
  await resetDatabase();
});

describe("account service", () => {
  it("updates profile settings and rejects taken slugs", async () => {
    const user = await createTestUser({ slug: "anna" });
    await createTestUser({ slug: "zajety" });
    const input = {
      name: "Anna Nowak",
      slug: "anna-nowak",
      bio: "Opis",
      timeZone: "Europe/London",
    };

    expect((await updateProfileSettings(user.id, input, undefined)).ok).toBe(true);
    const [profile] = await db.select().from(profiles).where(eq(profiles.userId, user.id));
    expect(profile).toMatchObject({ slug: "anna-nowak", bio: "Opis", timeZone: "Europe/London" });

    const taken = await updateProfileSettings(user.id, { ...input, slug: "zajety" }, undefined);
    expect(taken.ok).toBe(false);
    if (!taken.ok) expect(taken.fieldErrors?.slug).toBeDefined();
  });

  it("lists sessions and signs out the others", async () => {
    const user = await createTestUser();
    await addSession(user.id, "current", "Mozilla/5.0 (Macintosh; Intel Mac OS X) Chrome/131.0");
    await addSession(user.id, "other-1");
    await addSession(user.id, "other-2");

    const overview = await getAccountOverview(user.id, "current", now);
    expect(overview?.sessions).toHaveLength(3);
    expect(overview?.sessions[0]).toMatchObject({ current: true, device: "Chrome · macOS" });

    expect(await signOutOtherSessions(user.id, "current")).toBe(2);
    const remaining = await db.select().from(sessions).where(eq(sessions.userId, user.id));
    expect(remaining.map((row) => row.sessionToken)).toEqual(["current"]);
  });

  it("requires the current password and revokes other sessions on change", async () => {
    const user = await createTestUser();
    await db
      .insert(passwordCredentials)
      .values({ userId: user.id, passwordHash: await hashPassword("StareHaslo1") });
    await addSession(user.id, "current");
    await addSession(user.id, "other");

    const wrong = await changePassword(user.id, "current", {
      currentPassword: "zle",
      password: "NoweHaslo2",
    });
    expect(wrong.ok).toBe(false);

    const changed = await changePassword(user.id, "current", {
      currentPassword: "StareHaslo1",
      password: "NoweHaslo2",
    });
    expect(changed.ok).toBe(true);
    const [credential] = await db
      .select()
      .from(passwordCredentials)
      .where(eq(passwordCredentials.userId, user.id));
    expect(await verifyPassword("NoweHaslo2", credential?.passwordHash ?? "")).toBe(true);
    const remaining = await db.select().from(sessions).where(eq(sessions.userId, user.id));
    expect(remaining).toHaveLength(1);
  });

  it("lets Google-only users set a first password", async () => {
    const user = await createTestUser();
    const result = await changePassword(user.id, "none", {
      currentPassword: "",
      password: "PierwszeHaslo3",
    });
    expect(result.ok).toBe(true);
    expect((await getAccountOverview(user.id, "none", now))?.hasPassword).toBe(true);
  });

  it("deletes the account after email confirmation and notifies upcoming invitees", async () => {
    const user = await createTestUser({ email: "anna@example.com" });
    const other = await createTestUser();
    const base = {
      title: "Konsultacja",
      status: "confirmed" as const,
      inviteeName: "Piotr Nowak",
      inviteeEmail: "piotr@example.com",
      inviteeTimeZone: "Europe/Warsaw",
      locationKind: "google_meet" as const,
      createdBy: "invitee" as const,
    };
    await db.insert(bookings).values([
      {
        ...base,
        hostId: user.id,
        startAt: new Date(future),
        endAt: new Date(future + 30 * 60_000),
      },
      {
        ...base,
        hostId: other.id,
        startAt: new Date(future),
        endAt: new Date(future + 30 * 60_000),
      },
    ]);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const mismatch = await deleteAccount(
      user.id,
      { confirmEmail: "inny@example.com", removeGoogleEvents: false },
      now,
    );
    expect(mismatch.ok).toBe(false);

    const deleted = await deleteAccount(
      user.id,
      { confirmEmail: "anna@example.com", removeGoogleEvents: true },
      now,
    );
    expect(deleted.ok).toBe(true);
    expect(await db.select().from(users).where(eq(users.id, user.id))).toHaveLength(0);
    expect(await db.select().from(bookings).where(eq(bookings.hostId, user.id))).toHaveLength(0);
    expect(await db.select().from(bookings).where(eq(bookings.hostId, other.id))).toHaveLength(1);
    expect(warn.mock.calls.some(([line]) => String(line).includes("anulowano"))).toBe(true);
    warn.mockRestore();
  });
});
