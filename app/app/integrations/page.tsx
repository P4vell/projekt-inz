import { type Metadata } from "next";
import { GoogleIntegration } from "@/components/integrations/google-integration";
import { Badge } from "@/components/ui/badge";
import { PageHeading } from "@/components/ui/card";
import { FlashToast } from "@/components/ui/flash-toast";
import { Icon, type IconName } from "@/components/ui/icon";
import { isGoogleConfigured } from "@/lib/env";
import { formatTimeAgo } from "@/lib/format";
import { requireOnboardedUser } from "@/server/auth/session";
import { listConnectedCalendars, writableRoles } from "@/server/google/calendars";
import { findGoogleConnection } from "@/server/google/connection";

export const metadata: Metadata = { title: "Integracje" };

const upcoming: Array<{ name: string; icon: IconName }> = [
  { name: "Outlook", icon: "calendar" },
  { name: "Apple Calendar", icon: "calendar" },
  { name: "Zoom", icon: "video" },
  { name: "Microsoft Teams", icon: "video" },
  { name: "Slack", icon: "mail" },
];

export default async function IntegrationsPage() {
  const user = await requireOnboardedUser();
  const connection = await findGoogleConnection(user.id);
  const calendars = connection ? await listConnectedCalendars(connection.id) : [];

  return (
    <>
      <FlashToast param="connected" messages={{ "1": "Kalendarz Google połączony." }} />
      <PageHeading
        eyebrow="Połączenia"
        title="Integracje"
        description="Połącz narzędzia, których używasz każdego dnia."
      />
      <GoogleIntegration
        googleAvailable={isGoogleConfigured()}
        connection={
          connection
            ? {
                email: connection.accountEmail,
                status: connection.status,
                lastSyncedLabel: connection.lastSyncedAt
                  ? formatTimeAgo(connection.lastSyncedAt, user.profile.timeZone)
                  : null,
                lastError: connection.lastError,
              }
            : null
        }
        calendars={calendars.map((calendar) => ({
          id: calendar.id,
          summary: calendar.summary,
          color: calendar.backgroundColor,
          isPrimary: calendar.isPrimary,
          writable: writableRoles.has(calendar.accessRole),
          checkConflicts: calendar.checkConflicts,
          isWriteTarget: calendar.isWriteTarget,
        }))}
      />
      <h2 className="mt-7 mb-3 text-md font-semibold">Pozostałe integracje</h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {upcoming.map((item) => (
          <li
            key={item.name}
            className="flex items-center gap-2.5 rounded-lg border border-border bg-surface p-4"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-border text-primary-600">
              <Icon name={item.icon} />
            </span>
            <span className="grid min-w-0 flex-1">
              <strong className="text-xs">{item.name}</strong>
              <span className="text-2xs text-text-muted">Rozszerz możliwości Slotly</span>
            </span>
            <Badge tone="muted">Wkrótce</Badge>
          </li>
        ))}
      </ul>
    </>
  );
}
