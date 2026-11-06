import { describe, expect, it } from "vitest";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "./password";

describe("password hashing", () => {
  it("verifies the original password and rejects others", async () => {
    const hash = await hashPassword("Bezpieczne!Haslo1");
    expect(hash.startsWith("scrypt$")).toBe(true);
    await expect(verifyPassword("Bezpieczne!Haslo1", hash)).resolves.toBe(true);
    await expect(verifyPassword("bezpieczne!haslo1", hash)).resolves.toBe(false);
  });

  it("produces unique salts for identical passwords", async () => {
    const [first, second] = await Promise.all([hashPassword("same"), hashPassword("same")]);
    expect(first).not.toBe(second);
  });

  it("rejects malformed hashes and always fails the dummy check", async () => {
    await expect(verifyPassword("x", "md5$abc")).resolves.toBe(false);
    await expect(verifyAgainstDummy("anything")).resolves.toBe(false);
  });
});
