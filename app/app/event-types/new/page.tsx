import { type Metadata } from "next";
import { EventTypeEditor } from "@/components/event-types/event-type-editor";
import { PageHeading } from "@/components/ui/card";
import { env } from "@/lib/env";
import { requireOnboardedUser } from "@/server/auth/session";
import { listSchedules } from "@/server/services/availability";

export const metadata: Metadata = { title: "Nowy typ wydarzenia" };

export default async function NewEventTypePage() {
  const user = await requireOnboardedUser();
  const schedules = await listSchedules(user.id);
  return (
    <div className="mx-auto max-w-200">
      <PageHeading
        eyebrow="Typy wydarzeń"
        title="Nowy typ wydarzenia"
        description="Określ, jak inni mogą rezerwować u Ciebie spotkania."
      />
      <EventTypeEditor
        eventTypeId={null}
        publicPrefix={`${new URL(env().APP_URL).host}/${user.profile.slug}/`}
        schedules={schedules.map(({ id, name, isDefault }) => ({ id, name, isDefault }))}
        initial={{
          name: "",
          slug: "",
          description: "",
          durationMinutes: 30,
          color: "primary",
          locationKind: "google_meet",
          locationValue: "",
          scheduleId: null,
          minimumNoticeMinutes: 240,
          bookingWindowDays: 60,
          bufferBeforeMinutes: 0,
          bufferAfterMinutes: 0,
          maxBookingsPerDay: null,
          slotIntervalMinutes: null,
          requiresConfirmation: false,
          isActive: true,
          questions: [],
        }}
      />
    </div>
  );
}
