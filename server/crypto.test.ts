import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, generateToken, hashToken } from "./crypto";

const key = randomBytes(32);

describe("secret encryption", () => {
  it("round-trips with a fresh IV each time", () => {
    const first = encryptSecret("refresh-token", key);
    const second = encryptSecret("refresh-token", key);
    expect(first).not.toBe(second);
    expect(first.startsWith("v1:")).toBe(true);
    expect(decryptSecret(first, key)).toBe("refresh-token");
  });

  it("rejects tampered ciphertext and wrong keys", () => {
    const payload = encryptSecret("secret", key);
    const parts = payload.split(":");
    const ciphertext = Buffer.from(parts[3] ?? "", "base64url");
    ciphertext[0] = (ciphertext[0] ?? 0) ^ 1;
    const tampered = [parts[0], parts[1], parts[2], ciphertext.toString("base64url")].join(":");
    expect(() => decryptSecret(tampered, key)).toThrow();
    expect(() => decryptSecret(payload, randomBytes(32))).toThrow();
    expect(() => decryptSecret("v0:a:b:c", key)).toThrow("Unsupported");
  });
});

describe("tokens", () => {
  it("generates url-safe random tokens and stable hashes", () => {
    const token = generateToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generateToken()).not.toBe(token);
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
  });
});
