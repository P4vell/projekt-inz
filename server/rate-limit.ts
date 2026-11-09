import "server-only";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "@/server/db/client";
import { hashToken } from "@/server/crypto";

export type RateLimitPolicy = { limit: number; windowSeconds: number };

export const rateLimitPolicies = {
  login: { limit: 10, windowSeconds: 15 * 60 },
  register: { limit: 5, windowSeconds: 60 * 60 },
  passwordReset: { limit: 5, windowSeconds: 60 * 60 },
  publicBooking: { limit: 20, windowSeconds: 10 * 60 },
  publicRead: { limit: 120, windowSeconds: 60 },
  slugCheck: { limit: 60, windowSeconds: 60 },
  googleSync: { limit: 6, windowSeconds: 5 * 60 },
  smartApply: { limit: 20, windowSeconds: 5 * 60 },
  accountSecurity: { limit: 10, windowSeconds: 15 * 60 },
} satisfies Record<string, RateLimitPolicy>;

export async function clientFingerprint(): Promise<string> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || headerList.get("x-real-ip") || "unknown";
  return hashToken(ip).slice(0, 32);
}

export async function consumeRateLimit(key: string, policy: RateLimitPolicy): Promise<boolean> {
  const hashedKey = hashToken(key);
  try {
    const rows = await db.execute<{ count: number }>(sql`
      insert into rate_limits (key, window_start, count)
      values (${hashedKey}, now(), 1)
      on conflict (key) do update set
        count = case
          when rate_limits.window_start < now() - make_interval(secs => ${policy.windowSeconds})
            then 1
          else rate_limits.count + 1
        end,
        window_start = case
          when rate_limits.window_start < now() - make_interval(secs => ${policy.windowSeconds})
            then now()
          else rate_limits.window_start
        end
      returning count
    `);
    const count = Number(rows.rows[0]?.count ?? 0);
    return count <= policy.limit;
  } catch (error) {
    console.error("[rate-limit] check failed:", error instanceof Error ? error.message : "unknown");
    return true;
  }
}

export async function rateLimitByClient(
  scope: keyof typeof rateLimitPolicies,
  extra = "",
): Promise<boolean> {
  const fingerprint = await clientFingerprint();
  return consumeRateLimit(`${scope}:${fingerprint}:${extra}`, rateLimitPolicies[scope]);
}
