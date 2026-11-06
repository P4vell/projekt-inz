import { type Metadata } from "next";
import Link from "next/link";
import { NewScheduleButton } from "@/components/availability/new-schedule-button";
import { OverridesSection } from "@/components/availability/overrides-section";
import { ScheduleEditor } from "@/components/availability/schedule-editor";
import { Card, Eyebrow, PageHeading } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FlashToast } from "@/components/ui/flash-toast";
import { cn } from "@/lib/cn";
import { todayInZone } from "@/lib/format";
import { timeZoneOptions } from "@/lib/time-zones";
import { requireOnboardedUser } from "@/server/auth/session";
import { getOwnedSchedule, listSchedules } from "@/server/services/availability";

export const metadata: Metadata = { title: "Dostępność" };

function eventTypeCountLabel(count: number): string {
  if (count === 1) return "1 typ spotkania";
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  const few = lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14);
  return `${count} ${few ? "typy spotkań" : "typów spotkań"}`;
}

export default async function AvailabilityPage({
  searchParams,
}: {
  searchParams: Promise<{ schedule?: string }>;
}) {
  const user = await requireOnboardedUser();
  const { schedule: requestedId } = await searchParams;
  const schedules = await listSchedules(user.id);
  const selectedId =
    schedules.find((schedule) => schedule.id === requestedId)?.id ??
    schedules.find((schedule) => schedule.isDefault)?.id ??
    schedules[0]?.id;
  const selected = selectedId ? await getOwnedSchedule(user.id, selectedId) : null;
  const timeZones = timeZoneOptions();
  const today = todayInZone(selected?.timeZone ?? user.profile.timeZone);

  return (
    <>
      <FlashToast param="saved" messages={{ created: "Harmonogram utworzony." }} />
      <PageHeading
        eyebrow="Harmonogramy"
        title="Dostępność"
        description="Ustal, kiedy można rezerwować spotkania."
        actions={
          <NewScheduleButton defaultTimeZone={user.profile.timeZone} timeZones={timeZones} />
        }
      />
      {!selected ? (
        <Card>
          <EmptyState
            icon="clock"
            title="Nie masz jeszcze harmonogramu"
            description="Harmonogram określa godziny, w których inni mogą rezerwować spotkania."
          />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
          <nav
            aria-label="Twoje harmonogramy"
            className="flex flex-col gap-2 self-start rounded-lg border border-border bg-surface p-4"
          >
            <Eyebrow tone="primary" className="p-2">
              Twoje harmonogramy
            </Eyebrow>
            {schedules.map((schedule) => (
              <Link
                key={schedule.id}
                href={`/app/availability?schedule=${schedule.id}`}
                aria-current={schedule.id === selected.id ? "page" : undefined}
                className={cn(
                  "grid rounded-md p-3 text-left hover:bg-subtle",
                  schedule.id === selected.id && "bg-primary-50 hover:bg-primary-50",
                )}
              >
                <strong className="text-xs">{schedule.name}</strong>
                <small className="mt-0.5 text-2xs text-text-muted">
                  {[
                    schedule.isDefault ? "Domyślny" : null,
                    eventTypeCountLabel(schedule.eventTypeCount),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </Link>
            ))}
          </nav>
          <Card className="p-4 sm:p-6">
            <ScheduleEditor
              key={`${selected.id}-${selected.updatedAt.getTime()}`}
              schedule={{
                id: selected.id,
                name: selected.name,
                timeZone: selected.timeZone,
                isDefault: selected.isDefault,
                rules: selected.rules.map((rule) => ({
                  weekday: rule.weekday,
                  start: rule.startMinute,
                  end: rule.endMinute,
                })),
              }}
              timeZones={timeZones}
              canDelete={!selected.isDefault}
            />
            <OverridesSection
              scheduleId={selected.id}
              today={today}
              overrides={selected.overrides.map((override) => ({
                id: override.id,
                startDate: override.startDate,
                endDate: override.endDate,
                isUnavailable: override.isUnavailable,
                ranges: override.ranges,
                label: override.label,
              }))}
            />
          </Card>
        </div>
      )}
    </>
  );
}
