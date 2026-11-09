import { type Metadata } from "next";
import { GoogleIntegration } from "@/components/integrations/google-integration";
import { PageHeading } from "@/components/ui/card";
import { FlashToast } from "@/components/ui/flash-toast";
import { isGoogleConfigured } from "@/lib/env";
import { formatTimeAgo } from "@/lib/format";
import { requireOnboardedUser } from "@/server/auth/session";
import { listConnectedCalendars, writableRoles } from "@/server/google/calendars";
import { findGoogleConnection } from "@/server/google/connection";

export const metadata: Metadata = { title: "Integracje" };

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
        description="Połącz Kalendarz Google, aby Slotly uwzględniał Twoje zajęte terminy i dodawał do niego spotkania."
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
    </>
  );
}
