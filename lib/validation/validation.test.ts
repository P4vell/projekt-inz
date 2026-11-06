import { describe, expect, it } from "vitest";
import { registerSchema, safeCallbackUrl } from "./auth";
import { passwordStrength } from "./password";
import { profileSlugSchema, slugify } from "./slug";

describe("slugify", () => {
  it("transliterates Polish characters and collapses separators", () => {
    expect(slugify("Łukasz Żółć-Ślęzak")).toBe("lukasz-zolc-slezak");
    expect(slugify("  --Anna   Kowalska!! ")).toBe("anna-kowalska");
  });

  it("limits length without a trailing dash", () => {
    const slug = slugify(`${"a".repeat(39)} b`);
    expect(slug.length).toBeLessThanOrEqual(40);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("profileSlugSchema", () => {
  it("accepts valid slugs and rejects reserved or malformed ones", () => {
    expect(profileSlugSchema.safeParse("anna-kowalska").success).toBe(true);
    expect(profileSlugSchema.safeParse("app").success).toBe(false);
    expect(profileSlugSchema.safeParse("-anna").success).toBe(false);
    expect(profileSlugSchema.safeParse("an--na").success).toBe(false);
    expect(profileSlugSchema.safeParse("ab").success).toBe(false);
  });
});

describe("safeCallbackUrl", () => {
  it("only allows same-origin relative paths", () => {
    expect(safeCallbackUrl("/app/bookings")).toBe("/app/bookings");
    expect(safeCallbackUrl("//evil.example")).toBe("/app");
    expect(safeCallbackUrl("/\\evil.example")).toBe("/app");
    expect(safeCallbackUrl("https://evil.example")).toBe("/app");
    expect(safeCallbackUrl(null)).toBe("/app");
  });
});

describe("registration validation", () => {
  it("requires terms acceptance and a strong password", () => {
    const base = { name: "Anna", email: "anna@example.com", password: "Silne1haslo" };
    expect(registerSchema.safeParse({ ...base, terms: "on" }).success).toBe(true);
    expect(registerSchema.safeParse(base).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "slabe", terms: "on" }).success).toBe(
      false,
    );
  });

  it("scores password strength monotonically", () => {
    expect(passwordStrength("").score).toBe(0);
    expect(passwordStrength("abcdefgh").score).toBeLessThan(passwordStrength("Abcdefg1").score);
    expect(passwordStrength("Abcdefg1").score).toBeLessThan(passwordStrength("Abcdefg1!xyz").score);
  });
});
