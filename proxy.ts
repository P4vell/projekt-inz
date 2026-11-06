import { NextResponse } from "next/server";
import { auth } from "@/server/auth";

const protectedPrefixes = ["/app", "/onboarding"];
const guestOnlyPaths = ["/login", "/register", "/forgot-password"];

const authProxy = auth((request) => {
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

// With lazy NextAuth config, auth(handler) resolves to the handler asynchronously despite its type.
export async function proxy(...args: Parameters<typeof authProxy>) {
  const handler: typeof authProxy = await authProxy;
  return handler(...args);
}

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
