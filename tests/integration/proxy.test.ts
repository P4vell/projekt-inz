import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";

describe("proxy", () => {
  it("exports a function Next.js can call", () => {
    expect(typeof proxy).toBe("function");
  });

  it("redirects anonymous visitors from protected pages to login", async () => {
    const response = await proxy(
      new NextRequest("http://localhost:3000/app/bookings?tab=upcoming"),
      { params: Promise.resolve({}) },
    );
    const location = new URL(response?.headers.get("location") ?? "");
    expect(response?.status).toBe(307);
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("callbackUrl")).toBe("/app/bookings?tab=upcoming");
  });

  it("lets anonymous visitors open guest pages", async () => {
    const response = await proxy(new NextRequest("http://localhost:3000/login"), {
      params: Promise.resolve({}),
    });
    expect(response?.headers.get("location")).toBeNull();
  });
});
