import { NextResponse } from "next/server";
import { auth } from "@/server/auth";

const protectedPrefixes = ["/app", "/onboarding"];
const guestOnlyPaths = ["/login", "/register", "/forgot-password"];

export const proxy = auth((request) => {
  const { pathname, search } = request.nextUrl;
  const signedIn = Boolean(request.auth?.user?.id);

  const isProtected = protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (isProtected && !signedIn) {
    const loginUrl = new URL("/login", request.nextUrl.origin);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (signedIn && guestOnlyPaths.includes(pathname)) {
    return NextResponse.redirect(new URL("/app", request.nextUrl.origin));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/app/:path*",
    "/onboarding/:path*",
    "/onboarding",
    "/login",
    "/register",
    "/forgot-password",
  ],
};
