import "server-only";
import { and, eq } from "drizzle-orm";
import { env } from "@/lib/env";
import { decryptSecret, encryptSecret } from "@/server/crypto";
import { db } from "@/server/db/client";
import { calendarConnections } from "@/server/db/schema";
import { GoogleApiError, GoogleAuthRevokedError, googleFetch } from "./http";
import { hasCalendarScopes } from "./scopes";

export type CalendarConnection = typeof calendarConnections.$inferSelect;

const refreshMarginMs = 60_000;

export async function findGoogleConnection(userId: string): Promise<CalendarConnection | null> {
  const [connection] = await db
    .select()
    .from(calendarConnections)
    .where(and(eq(calendarConnections.userId, userId), eq(calendarConnections.provider, "google")))
    .limit(1);
  return connection ?? null;
}

export async function findActiveGoogleConnection(
  userId: string,
): Promise<CalendarConnection | null> {
  const connection = await findGoogleConnection(userId);
  return connection?.status === "connected" ? connection : null;
}

export async function storeGoogleTokens(input: {
  userId: string;
  providerAccountId: string;
  accountEmail: string;
  accessToken: string | undefined;
  refreshToken: string | undefined;
  expiresAtSeconds: number | undefined;
  scope: string | undefined;
}): Promise<CalendarConnection> {
  const existing = await findGoogleConnection(input.userId);
  const refreshTokenEncrypted = input.refreshToken
    ? encryptSecret(input.refreshToken)
    : existing?.providerAccountId === input.providerAccountId
      ? (existing.refreshTokenEncrypted ?? null)
      : null;
  const scopesOk = hasCalendarScopes(input.scope);
  const values = {
    userId: input.userId,
    provider: "google",
    providerAccountId: input.providerAccountId,
    accountEmail: input.accountEmail,
    accessTokenEncrypted: input.accessToken ? encryptSecret(input.accessToken) : null,
    accessTokenExpiresAt: input.expiresAtSeconds ? new Date(input.expiresAtSeconds * 1000) : null,
    refreshTokenEncrypted,
    scope: input.scope ?? null,
    status: scopesOk && refreshTokenEncrypted ? ("connected" as const) : ("error" as const),
    lastError: scopesOk
      ? refreshTokenEncrypted
        ? null
        : "missing_refresh_token"
      : "missing_scopes",
  };

  const [connection] = await db
    .insert(calendarConnections)
    .values(values)
    .onConflictDoUpdate({
      target: [calendarConnections.userId, calendarConnections.provider],
      set: values,
    })
    .returning();
  if (!connection) throw new Error("Failed to store Google connection");
  return connection;
}

export async function markConnectionDisconnected(
  connectionId: string,
  reason: string,
): Promise<void> {
  await db
    .update(calendarConnections)
    .set({
      status: "disconnected",
      lastError: reason,
      accessTokenEncrypted: null,
      accessTokenExpiresAt: null,
    })
    .where(eq(calendarConnections.id, connectionId));
}

type TokenResponse = { access_token: string; expires_in: number; scope?: string };

async function refreshAccessToken(connection: CalendarConnection): Promise<string> {
  const { AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET } = env();
  if (!connection.refreshTokenEncrypted || !AUTH_GOOGLE_ID || !AUTH_GOOGLE_SECRET) {
    await markConnectionDisconnected(connection.id, "missing_refresh_token");
    throw new GoogleAuthRevokedError();
  }

  const response = await googleFetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: AUTH_GOOGLE_ID,
      client_secret: AUTH_GOOGLE_SECRET,
      grant_type: "refresh_token",
      refresh_token: decryptSecret(connection.refreshTokenEncrypted),
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (response.status === 400 || response.status === 401) {
      await markConnectionDisconnected(connection.id, body.error ?? "invalid_grant");
      throw new GoogleAuthRevokedError();
    }
    throw new GoogleApiError(response.status, body.error, "Token refresh failed");
  }

  const tokens = (await response.json()) as TokenResponse;
  await db
    .update(calendarConnections)
    .set({
      accessTokenEncrypted: encryptSecret(tokens.access_token),
      accessTokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      status: "connected",
      lastError: null,
    })
    .where(eq(calendarConnections.id, connection.id));
  return tokens.access_token;
}

async function validAccessToken(
  connection: CalendarConnection,
  forceRefresh: boolean,
): Promise<string> {
  const stillValid =
    connection.accessTokenEncrypted &&
    connection.accessTokenExpiresAt &&
    connection.accessTokenExpiresAt.getTime() - refreshMarginMs > Date.now();
  if (!forceRefresh && stillValid && connection.accessTokenEncrypted) {
    return decryptSecret(connection.accessTokenEncrypted);
  }
  return refreshAccessToken(connection);
}

export async function withGoogleAccess<T>(
  connection: CalendarConnection,
  operation: (accessToken: string) => Promise<T>,
): Promise<T> {
  if (connection.status === "disconnected") throw new GoogleAuthRevokedError();
  const accessToken = await validAccessToken(connection, false);
  try {
    return await operation(accessToken);
  } catch (error) {
    if (!(error instanceof GoogleApiError) || error.status !== 401) throw error;
    const refreshed = await validAccessToken(connection, true);
    return operation(refreshed);
  }
}

export async function revokeGoogleAccess(connection: CalendarConnection): Promise<void> {
  const token = connection.refreshTokenEncrypted ?? connection.accessTokenEncrypted;
  if (!token) return;
  try {
    await googleFetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: decryptSecret(token) }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    console.warn("[google] revoke failed:", error instanceof Error ? error.message : "unknown");
  }
}
