import { type Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { EventTypeEditor } from "@/components/event-types/event-type-editor";
import { ButtonLink } from "@/components/ui/button";
import { PageHeading } from "@/components/ui/card";
import { env } from "@/lib/env";
import { publicEventUrl, toEventTypeColor, type LocationKind } from "@/lib/event-types";
import { requireOnboardedUser } from "@/server/auth/session";
import { listSchedules } from "@/server/services/availability";
import { getOwnedEventType } from "@/server/services/event-types";

export const metadata: Metadata = { title: "Edycja typu wydarzenia" };

export default async function EditEventTypePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOnboardedUser();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [eventType, schedules] = await Promise.all([
    getOwnedEventType(user.id, id),
    listSchedules(user.id),
  ]);
  if (!eventType) notFound();
  const appUrl = env().APP_URL;

  return (
    <div className="mx-auto max-w-200">
      <PageHeading
        eyebrow="Typy wydarzeń"
        title={eventType.name}
        description="Zmiany obowiązują dla nowych rezerwacji."
        actions={
          <ButtonLink
            href={publicEventUrl(appUrl, user.profile.slug, eventType.slug)}
            variant="secondary"
            size="s"
            icon="external"
            target="_blank"
          >
            Podgląd
          </ButtonLink>
        }
      />
      <EventTypeEditor
        eventTypeId={eventType.id}
        publicPrefix={`${new URL(appUrl).host}/${user.profile.slug}/`}
        schedules={schedules.map(({ id: scheduleId, name, isDefault }) => ({
          id: scheduleId,
          name,
          isDefault,
        }))}
        initial={{
          name: eventType.name,
          slug: eventType.slug,
          description: eventType.description ?? "",
          durationMinutes: eventType.durationMinutes,
          color: toEventTypeColor(eventType.color),
          locationKind: eventType.locationKind as LocationKind,
          locationValue: eventType.locationValue ?? "",
          scheduleId: eventType.scheduleId,
          minimumNoticeMinutes: eventType.minimumNoticeMinutes,
          bookingWindowDays: eventType.bookingWindowDays,
          bufferBeforeMinutes: eventType.bufferBeforeMinutes,
          bufferAfterMinutes: eventType.bufferAfterMinutes,
          maxBookingsPerDay: eventType.maxBookingsPerDay,
          slotIntervalMinutes: eventType.slotIntervalMinutes,
          requiresConfirmation: eventType.requiresConfirmation,
          isActive: eventType.isActive,
          questions: eventType.questions.map((question) => ({
            key: question.id,
            id: question.id,
            label: question.label,
            kind: question.kind,
            required: question.required,
            options: question.options,
          })),
        }}
      />
    </div>
  );
}
