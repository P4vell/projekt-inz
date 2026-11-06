import "server-only";

export class GoogleApiError extends Error {
  constructor(
    readonly status: number,
    readonly reason: string | undefined,
    message: string,
  ) {
    super(message);
    this.name = "GoogleApiError";
  }
}

export class GoogleAuthRevokedError extends Error {
  constructor() {
    super("Google authorization was revoked or expired");
    this.name = "GoogleAuthRevokedError";
  }
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

let fetchImpl: FetchLike = (input, init) => fetch(input, init);
let sleepImpl = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function setGoogleTransport(options: {
  fetch?: FetchLike;
  sleep?: (ms: number) => Promise<void>;
}): void {
  if (options.fetch) fetchImpl = options.fetch;
  if (options.sleep) sleepImpl = options.sleep;
}

export function googleFetch(input: string, init?: RequestInit): Promise<Response> {
  return fetchImpl(input, init);
}

const maxAttempts = 4;
const baseDelayMs = 300;
const rateLimitReasons = new Set(["rateLimitExceeded", "userRateLimitExceeded"]);

async function readError(response: Response): Promise<{ reason?: string; message: string }> {
  try {
    const body = (await response.json()) as {
      error?: { message?: string; errors?: Array<{ reason?: string }> } | string;
    };
    if (typeof body.error === "string") return { reason: body.error, message: body.error };
    return {
      reason: body.error?.errors?.[0]?.reason,
      message: body.error?.message ?? `HTTP ${response.status}`,
    };
  } catch {
    return { message: `HTTP ${response.status}` };
  }
}

function isRetryable(status: number, reason: string | undefined): boolean {
  if (status === 429 || status >= 500) return true;
  return status === 403 && reason !== undefined && rateLimitReasons.has(reason);
}

function retryDelay(attempt: number, response: Response): number {
  const retryAfter = Number(response.headers.get("retry-after"));
  if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter * 1000, 10_000);
  return baseDelayMs * 2 ** attempt + Math.floor(Math.random() * baseDelayMs);
}

export async function googleRequest<T>(
  accessToken: string,
  url: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<{ data: T; status: number }> {
  for (let attempt = 0; ; attempt += 1) {
    const response = await googleFetch(url, {
      method: init.method ?? "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });

    if (response.ok) {
      if (response.status === 204) return { data: undefined as T, status: 204 };
      const text = await response.text();
      return { data: (text ? JSON.parse(text) : undefined) as T, status: response.status };
    }

    const { reason, message } = await readError(response);
    if (attempt < maxAttempts - 1 && isRetryable(response.status, reason)) {
      await sleepImpl(retryDelay(attempt, response));
      continue;
    }
    throw new GoogleApiError(response.status, reason, message);
  }
}
