import "server-only";
import { eq } from "drizzle-orm";
import { fail, ok, type Result } from "@/lib/result";
import { hashPassword } from "@/server/auth/password";
import { db } from "@/server/db/client";
import { passwordCredentials, users } from "@/server/db/schema";
import { isUniqueViolation } from "@/server/db/errors";

const emailTaken = "Konto z tym adresem e-mail już istnieje. Zaloguj się lub zresetuj hasło.";

export async function registerWithPassword(input: {
  name: string;
  email: string;
  password: string;
}): Promise<Result<{ userId: string }>> {
  const passwordHash = await hashPassword(input.password);
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, input.email))
        .limit(1);
      if (existing) return fail(emailTaken, { email: emailTaken });

      const [user] = await tx
        .insert(users)
        .values({ name: input.name, email: input.email })
        .returning({ id: users.id });
      if (!user) throw new Error("User insert returned no row");
      await tx.insert(passwordCredentials).values({ userId: user.id, passwordHash });
      return ok({ userId: user.id });
    });
  } catch (error) {
    if (isUniqueViolation(error)) return fail(emailTaken, { email: emailTaken });
    throw error;
  }
}
