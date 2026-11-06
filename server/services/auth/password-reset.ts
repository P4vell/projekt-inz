import "server-only";
import { addHours } from "date-fns";
import { and, eq, gt, isNull } from "drizzle-orm";
import { env } from "@/lib/env";
import { fail, ok, type Result } from "@/lib/result";
import { hashPassword } from "@/server/auth/password";
import { generateToken, hashToken } from "@/server/crypto";
import { db } from "@/server/db/client";
import { passwordCredentials, passwordResetTokens, sessions, users } from "@/server/db/schema";
import { sendEmailSafely } from "@/server/email/sender";
import { passwordResetEmail } from "@/server/email/templates";

export const resetTokenInvalid = "Link wygasł lub został już użyty. Poproś o nowy.";

export async function requestPasswordReset(email: string): Promise<void> {
  const [user] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (!user) return;

  const token = generateToken();
  await db.transaction(async (tx) => {
    await tx
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(and(eq(passwordResetTokens.userId, user.id), isNull(passwordResetTokens.usedAt)));
    await tx.insert(passwordResetTokens).values({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: addHours(new Date(), 1),
    });
  });

  await sendEmailSafely(passwordResetEmail(user.email, `${env().APP_URL}/reset-password/${token}`));
}

export async function isResetTokenValid(token: string): Promise<boolean> {
  const [row] = await db
    .select({ id: passwordResetTokens.id })
    .from(passwordResetTokens)
    .where(
      and(
        eq(passwordResetTokens.tokenHash, hashToken(token)),
        isNull(passwordResetTokens.usedAt),
        gt(passwordResetTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export async function resetPassword(token: string, password: string): Promise<Result> {
  const passwordHash = await hashPassword(password);
  return db.transaction(async (tx) => {
    const [claimed] = await tx
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(
        and(
          eq(passwordResetTokens.tokenHash, hashToken(token)),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, new Date()),
        ),
      )
      .returning({ userId: passwordResetTokens.userId });
    if (!claimed) return fail(resetTokenInvalid);

    await tx
      .insert(passwordCredentials)
      .values({ userId: claimed.userId, passwordHash })
      .onConflictDoUpdate({ target: passwordCredentials.userId, set: { passwordHash } });
    await tx.delete(sessions).where(eq(sessions.userId, claimed.userId));
    return ok();
  });
}
