const weakSslModes = new Set(["prefer", "require", "verify-ca"]);

// pg 8 already treats these modes as verify-full and warns; pg 9 will weaken them to libpq semantics.
export function withVerifiedTls(databaseUrl: string): string {
  const url = new URL(databaseUrl);
  const sslMode = url.searchParams.get("sslmode");
  if (sslMode && weakSslModes.has(sslMode) && !url.searchParams.has("uselibpqcompat")) {
    url.searchParams.set("sslmode", "verify-full");
  }
  return url.toString();
}
