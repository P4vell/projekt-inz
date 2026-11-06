import { cookies } from "next/headers";
import { type ReactNode } from "react";
import { AppShell } from "@/components/app-shell/app-shell";
import { sidebarCookie } from "@/components/app-shell/nav-items";
import { env } from "@/lib/env";
import { signOutAction } from "@/server/actions/auth";
import { avatarUrl, requireOnboardedUser } from "@/server/auth/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireOnboardedUser();
  const cookieStore = await cookies();

  return (
    <AppShell
      user={{ name: user.name, email: user.email, avatarUrl: avatarUrl(user) }}
      bookingPageUrl={`${env().APP_URL}/${user.profile.slug}`}
      initialCollapsed={cookieStore.get(sidebarCookie)?.value === "collapsed"}
      signOutAction={signOutAction}
    >
      {children}
    </AppShell>
  );
}
