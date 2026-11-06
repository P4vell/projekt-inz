import "server-only";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { addDays } from "date-fns";
import { and, eq, gt } from "drizzle-orm";
import NextAuth, { CredentialsSignin, type NextAuthConfig } from "next-auth";
import { headers } from "next/headers";
import { after } from "next/server";
import { type Adapter } from "next-auth/adapters";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { env } from "@/lib/env";
import { loginSchema } from "@/lib/validation/auth";
import { generateToken } from "@/server/crypto";
import { db, getDatabase } from "@/server/db/client";
import {
  accounts,
  passwordCredentials,
  sessions,
  users,
  verificationTokens,
} from "@/server/db/schema";
import { syncCalendarList } from "@/server/google/calendars";
import { storeGoogleTokens } from "@/server/google/connection";
import { googleScopes } from "@/server/google/scopes";
import { syncGoogleConnection } from "@/server/google/sync";
import { consumeRateLimit, rateLimitPolicies } from "@/server/rate-limit";
import { hashToken } from "@/server/crypto";
import { verifyAgainstDummy, verifyPassword } from "./password";

const sessionMaxAgeDays = 30;

export class RateLimitedSignin extends CredentialsSignin {
  override code = "rate_limited";
}

function buildAdapter(): Adapter {
  const base = DrizzleAdapter(getDatabase(), {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  });
  return {
    ...base,
    linkAccount: (account) =>
      base.linkAccount?.({
        ...account,
        access_token: undefined,
        refresh_token: undefined,
        id_token: undefined,
      }),
  };
}

async function requestUserAgent(): Promise<string | null> {
  try {
    return (await headers()).get("user-agent")?.slice(0, 300) ?? null;
  } catch {
    return null;
  }
}

function requestFingerprint(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return hashToken(forwarded || request.headers.get("x-real-ip") || "unknown").slice(0, 32);
}

async function authorizeCredentials(raw: unknown, request: Request) {
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { email, password } = parsed.data;

  const allowed = await consumeRateLimit(
    `login:${requestFingerprint(request)}:${email}`,
    rateLimitPolicies.login,
  );
  if (!allowed) throw new RateLimitedSignin();

  const [row] = await db
    .select({ user: users, passwordHash: passwordCredentials.passwordHash })
    .from(users)
    .innerJoin(passwordCredentials, eq(passwordCredentials.userId, users.id))
    .where(eq(users.email, email))
    .limit(1);

  if (!row) return verifyAgainstDummy(password).then(() => null);
  const valid = await verifyPassword(password, row.passwordHash);
  if (!valid) return null;
  return { id: row.user.id, name: row.user.name, email: row.user.email, image: row.user.image };
}

function config(): NextAuthConfig {
  const { AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET } = env();
  const providers: NextAuthConfig["providers"] = [
    Credentials({
      id: "credentials",
      credentials: { email: {}, password: {} },
      authorize: authorizeCredentials,
    }),
  ];
  if (AUTH_GOOGLE_ID && AUTH_GOOGLE_SECRET) {
    providers.push(
      Google({
        clientId: AUTH_GOOGLE_ID,
        clientSecret: AUTH_GOOGLE_SECRET,
        authorization: {
          params: {
            scope: googleScopes.join(" "),
            access_type: "offline",
            prompt: "consent",
            include_granted_scopes: "true",
          },
        },
      }),
    );
  }

  return {
    secret: AUTH_SECRET,
    trustHost: true,
    adapter: buildAdapter(),
    session: { strategy: "jwt", maxAge: sessionMaxAgeDays * 24 * 60 * 60 },
    pages: { signIn: "/login", error: "/login" },
    providers,
    callbacks: {
      async jwt({ token, user }) {
        if (user?.id) {
          const sessionToken = generateToken();
          await db.insert(sessions).values({
            sessionToken,
            userId: user.id,
            userAgent: await requestUserAgent(),
            expires: addDays(new Date(), sessionMaxAgeDays),
          });
          token.sub = user.id;
          token.sid = sessionToken;
          return token;
        }
        if (!token.sub || typeof token.sid !== "string") return null;
        const [active] = await db
          .select({ token: sessions.sessionToken })
          .from(sessions)
          .where(
            and(
              eq(sessions.sessionToken, token.sid),
              eq(sessions.userId, token.sub),
              gt(sessions.expires, new Date()),
            ),
          )
          .limit(1);
        return active ? token : null;
      },
      session({ session, token }) {
        if (token.sub) session.user.id = token.sub;
        session.sessionId = typeof token.sid === "string" ? token.sid : "";
        return session;
      },
    },
    events: {
      async signIn({ user, account, profile }) {
        if (account?.provider !== "google" || !user.id) return;
        try {
          const connection = await storeGoogleTokens({
            userId: user.id,
            providerAccountId: account.providerAccountId,
            accountEmail: profile?.email ?? user.email ?? "",
            accessToken: account.access_token,
            refreshToken: account.refresh_token,
            expiresAtSeconds: account.expires_at,
            scope: account.scope,
          });
          if (connection.status === "connected") {
            await syncCalendarList(connection);
            after(async () => {
              await syncGoogleConnection(connection);
            });
          }
        } catch (error) {
          console.error(
            "[auth] storing Google connection failed:",
            error instanceof Error ? error.message : "unknown",
          );
        }
      },
      async signOut(message) {
        const sid = "token" in message ? message.token?.sid : undefined;
        if (typeof sid === "string") {
          await db.delete(sessions).where(eq(sessions.sessionToken, sid));
        }
      },
    },
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => config());
