import { describe, expect, it } from "vitest";
import { withVerifiedTls } from "./database-url";

describe("withVerifiedTls", () => {
  it("upgrades Neon-style sslmode=require and keeps other parameters", () => {
    const url = withVerifiedTls(
      "postgresql://user:secret@ep-x-pooler.eu-central-1.aws.neon.tech/slotly?sslmode=require&channel_binding=require",
    );
    expect(new URL(url).searchParams.get("sslmode")).toBe("verify-full");
    expect(new URL(url).searchParams.get("channel_binding")).toBe("require");
    expect(new URL(url).password).toBe("secret");
  });

  it("leaves local and explicitly configured URLs untouched", () => {
    expect(withVerifiedTls("postgres://slotly:slotly@localhost:5432/slotly")).toBe(
      "postgres://slotly:slotly@localhost:5432/slotly",
    );
    const compat = "postgres://u:p@host/db?uselibpqcompat=true&sslmode=require";
    expect(new URL(withVerifiedTls(compat)).searchParams.get("sslmode")).toBe("require");
    const disabled = "postgres://u:p@host/db?sslmode=disable";
    expect(new URL(withVerifiedTls(disabled)).searchParams.get("sslmode")).toBe("disable");
  });
});
