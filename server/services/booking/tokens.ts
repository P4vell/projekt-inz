import "server-only";
import { and, eq, gt, isNull } from "drizzle-orm";
import { generateToken, hashToken } from "@/server/crypto";
import { db, type Executor } from "@/server/db/client";
import { bookings, bookingTokens } from "@/server/db/schema";

export type BookingTokenPair = { reschedule: string; cancel: string };

export async function issueBookingTokens(
  executor: Executor,
  bookingId: string,
  expiresAt: Date,
): Promise<BookingTokenPair> {
  const reschedule = generateToken();
  const cancel = generateToken();
  await executor.insert(bookingTokens).values([
    { bookingId, purpose: "reschedule", tokenHash: hashToken(reschedule), expiresAt },
    { bookingId, purpose: "cancel", tokenHash: hashToken(cancel), expiresAt },
  ]);
  return { reschedule, cancel };
}

export async function issueRescheduleToken(
  executor: Executor,
  bookingId: string,
  expiresAt: Date,
): Promise<string> {
  const token = generateToken();
  await executor
    .insert(bookingTokens)
    .values({ bookingId, purpose: "reschedule", tokenHash: hashToken(token), expiresAt });
  return token;
}

export async function revokeBookingTokens(executor: Executor, bookingId: string): Promise<void> {
  await executor
    .update(bookingTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(bookingTokens.bookingId, bookingId), isNull(bookingTokens.usedAt)));
}

export type TokenBooking = {
  tokenId: string;
  purpose: "reschedule" | "cancel";
  booking: typeof bookings.$inferSelect;
};

export async function findBookingByToken(
  token: string,
  executor: Executor = db,
  options: { forUpdate?: boolean } = {},
): Promise<TokenBooking | null> {
  if (token.length < 20 || token.length > 200) return null;
  const query = executor
    .select({ tokenId: bookingTokens.id, purpose: bookingTokens.purpose, booking: bookings })
    .from(bookingTokens)
    .innerJoin(bookings, eq(bookings.id, bookingTokens.bookingId))
    .where(
      and(
        eq(bookingTokens.tokenHash, hashToken(token)),
        isNull(bookingTokens.usedAt),
        gt(bookingTokens.expiresAt, new Date()),
      ),
    )
    .limit(1);
  const [row] = options.forUpdate ? await query.for("update") : await query;
  return row ?? null;
}
