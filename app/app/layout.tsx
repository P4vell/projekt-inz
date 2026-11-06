import { cookies } from "next/headers";
import Link from "next/link";
import { type ReactNode } from "react";
import { AppShell } from "@/components/app-shell/app-shell";
import { sidebarCookie } from "@/components/app-shell/nav-items";
import { Alert } from "@/components/ui/alert";
import { env } from "@/lib/env";
import { signOutAction } from "@/server/actions/auth";
import { avatarUrl, requireOnboardedUser } from "@/server/auth/session";
import { findGoogleConnection } from "@/server/google/connection";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireOnboardedUser();
  const [cookieStore, connection] = await Promise.all([cookies(), findGoogleConnection(user.id)]);
  const needsReconnect = connection !== null && connection.status !== "connected";

  return (
    <AppShell
      user={{ name: user.name, email: user.email, avatarUrl: avatarUrl(user) }}
      bookingPageUrl={`${env().APP_URL}/${user.profile.slug}`}
      initialCollapsed={cookieStore.get(sidebarCookie)?.value === "collapsed"}
      signOutAction={signOutAction}
      banner={
        needsReconnect ? (
          <Alert
            tone="warning"
            title="Połączenie z Google Calendar wymaga uwagi"
            action={
              <Link
                href="/app/integrations"
                className="inline-flex min-h-8 shrink-0 items-center rounded-md px-2 text-xs font-semibold text-warning underline hover:no-underline"
              >
                Połącz ponownie
              </Link>
            }
          >
            Slotly nie sprawdza teraz konfliktów w Twoim kalendarzu Google.
          </Alert>
        ) : undefined
      }
    >
      {children}
    </AppShell>
  );
}
