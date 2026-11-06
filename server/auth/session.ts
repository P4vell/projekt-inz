import "server-only";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/server/db/client";
import { profiles, users } from "@/server/db/schema";
import { auth } from "./index";

export const getSession = cache(async () => {
  try {
    return await auth();
  } catch {
    return null;
  }
});

export async function currentUserId(): Promise<string | null> {
  const session = await getSession();
  return session?.user?.id ?? null;
}

export async function requireUserId(): Promise<string> {
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  return userId;
}

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  sessionId: string;
  profile: typeof profiles.$inferSelect | null;
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!session || !userId) return null;
  const [row] = await db
    .select({ user: users, profile: profiles })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) return null;
  return {
    id: row.user.id,
    name: row.user.name ?? row.user.email,
    email: row.user.email,
    image: row.user.image,
    sessionId: session.sessionId,
    profile: row.profile,
  };
});

export async function requireCurrentUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireOnboardedUser(): Promise<
  CurrentUser & { profile: NonNullable<CurrentUser["profile"]> }
> {
  const user = await requireCurrentUser();
  if (!user.profile?.onboardingCompleted) redirect("/onboarding");
  return user as CurrentUser & { profile: NonNullable<CurrentUser["profile"]> };
}

export function avatarUrl(user: Pick<CurrentUser, "id" | "image" | "profile">): string | null {
  if (user.profile?.avatarUpdatedAt) {
    return `/api/avatar/${user.id}?v=${user.profile.avatarUpdatedAt.getTime()}`;
  }
  return user.image;
}
