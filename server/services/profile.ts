import "server-only";
import { and, eq, ne } from "drizzle-orm";
import { fail, ok, type Result } from "@/lib/result";
import { reservedSlugs, slugify } from "@/lib/validation/slug";
import { db } from "@/server/db/client";
import { isUniqueViolation } from "@/server/db/errors";
import { profiles, users } from "@/server/db/schema";

export type Profile = typeof profiles.$inferSelect;

const slugTaken = "Ten adres jest już zajęty";

export async function isSlugAvailable(slug: string, userId: string): Promise<boolean> {
  if (reservedSlugs.has(slug)) return false;
  const [taken] = await db
    .select({ userId: profiles.userId })
    .from(profiles)
    .where(and(eq(profiles.slug, slug), ne(profiles.userId, userId)))
    .limit(1);
  return !taken;
}

export async function suggestAvailableSlug(base: string, userId: string): Promise<string> {
  const root = slugify(base).slice(0, 34) || "uzytkownik";
  const candidate = root.length >= 3 ? root : `${root}-slotly`;
  if (await isSlugAvailable(candidate, userId)) return candidate;
  for (let attempt = 2; attempt < 50; attempt += 1) {
    const next = `${candidate}-${attempt}`;
    if (await isSlugAvailable(next, userId)) return next;
  }
  return `${candidate}-${crypto.randomUUID().slice(0, 6)}`;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return profile ?? null;
}

export async function saveProfileBasics(
  userId: string,
  input: { name: string; slug: string; bio?: string | null; timeZone?: string },
): Promise<Result> {
  if (!(await isSlugAvailable(input.slug, userId))) return fail(slugTaken, { slug: slugTaken });
  try {
    await db.transaction(async (tx) => {
      await tx.update(users).set({ name: input.name }).where(eq(users.id, userId));
      await tx
        .insert(profiles)
        .values({
          userId,
          slug: input.slug,
          bio: input.bio ?? null,
          timeZone: input.timeZone ?? "Europe/Warsaw",
        })
        .onConflictDoUpdate({
          target: profiles.userId,
          set: {
            slug: input.slug,
            ...(input.bio !== undefined ? { bio: input.bio } : {}),
          },
        });
    });
    return ok();
  } catch (error) {
    if (isUniqueViolation(error)) return fail(slugTaken, { slug: slugTaken });
    throw error;
  }
}

export async function setOnboardingStep(userId: string, step: number): Promise<void> {
  await db.update(profiles).set({ onboardingStep: step }).where(eq(profiles.userId, userId));
}

export async function updateProfileTimeZone(userId: string, timeZone: string): Promise<void> {
  await db.update(profiles).set({ timeZone }).where(eq(profiles.userId, userId));
}

export async function completeOnboarding(userId: string): Promise<void> {
  await db
    .update(profiles)
    .set({ onboardingCompleted: true, onboardingStep: 4 })
    .where(eq(profiles.userId, userId));
}

export async function setAvatar(
  userId: string,
  avatar: { data: Buffer; mimeType: string } | null,
): Promise<void> {
  await db
    .update(profiles)
    .set(
      avatar
        ? { avatar: avatar.data, avatarMimeType: avatar.mimeType, avatarUpdatedAt: new Date() }
        : { avatar: null, avatarMimeType: null, avatarUpdatedAt: null },
    )
    .where(eq(profiles.userId, userId));
}

export async function getAvatar(
  userId: string,
): Promise<{ data: Buffer; mimeType: string; updatedAt: Date } | null> {
  const [row] = await db
    .select({
      data: profiles.avatar,
      mimeType: profiles.avatarMimeType,
      updatedAt: profiles.avatarUpdatedAt,
    })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);
  if (!row?.data || !row.mimeType || !row.updatedAt) return null;
  return { data: row.data, mimeType: row.mimeType, updatedAt: row.updatedAt };
}
