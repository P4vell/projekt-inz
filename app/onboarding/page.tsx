import { type Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/components/ui/brand";
import { CalendarStep } from "@/components/onboarding/calendar-step";
import { HoursStep, type HourGroups } from "@/components/onboarding/hours-step";
import { PreferencesStep } from "@/components/onboarding/preferences-step";
import { ProfileStep } from "@/components/onboarding/profile-step";
import { SkipOnboardingButton } from "@/components/onboarding/skip-button";
import { env, isGoogleConfigured } from "@/lib/env";
import { timesOfDayFromWindows } from "@/lib/scheduling/time-of-day";
import { timeZoneOptions } from "@/lib/time-zones";
import { avatarUrl, requireCurrentUser } from "@/server/auth/session";
import { listConnectedCalendars, writableRoles } from "@/server/google/calendars";
import { findGoogleConnection } from "@/server/google/connection";
import { getDefaultSchedule, type Rule } from "@/server/services/availability";
import { getPreferences } from "@/server/services/preferences";
import { suggestAvailableSlug } from "@/server/services/profile";

export const metadata: Metadata = { title: "Konfiguracja konta" };

const stepLabels = ["Twój profil", "Połącz kalendarz", "Dostępność", "Preferencje"] as const;

function groupFromRules(rules: Rule[], weekdays: number[], fallback: HourGroups["weekdays"]) {
  const rule = rules.find((candidate) => weekdays.includes(candidate.weekday));
  return rule ? { enabled: true, start: rule.startMinute, end: rule.endMinute } : fallback;
}

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ step?: string }>;
}) {
  const user = await requireCurrentUser();
  if (user.profile?.onboardingCompleted) redirect("/app");

  const maxStep = Math.min(4, user.profile ? Math.max(1, user.profile.onboardingStep) : 1);
  const requested = Number((await searchParams).step ?? maxStep);
  const step =
    Number.isInteger(requested) && requested >= 1 && requested <= maxStep ? requested : maxStep;
  const publicPrefix = `${new URL(env().APP_URL).host}/`;

  let content: React.ReactNode;
  if (step === 1) {
    content = (
      <ProfileStep
        defaultName={user.name}
        defaultSlug={
          user.profile?.slug ??
          (await suggestAvailableSlug(user.name || user.email.split("@")[0] || "", user.id))
        }
        currentSlug={user.profile?.slug ?? null}
        avatarUrl={avatarUrl(user)}
        publicPrefix={publicPrefix}
      />
    );
  } else if (step === 2) {
    const connection = await findGoogleConnection(user.id);
    const calendars = connection ? await listConnectedCalendars(connection.id) : [];
    content = (
      <CalendarStep
        googleAvailable={isGoogleConfigured()}
        connection={
          connection ? { email: connection.accountEmail, status: connection.status } : null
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
    );
  } else if (step === 3) {
    const schedule = await getDefaultSchedule(user.id);
    const rules = schedule?.rules ?? [];
    const hasRules = rules.length > 0;
    const off = { enabled: false, start: 9 * 60, end: 17 * 60 };
    content = (
      <HoursStep
        defaultTimeZone={schedule?.timeZone ?? null}
        timeZones={timeZoneOptions()}
        defaultGroups={{
          weekdays: groupFromRules(rules, [1, 2, 3, 4], hasRules ? off : { ...off, enabled: true }),
          friday: groupFromRules(
            rules,
            [5],
            hasRules ? off : { enabled: true, start: 540, end: 900 },
          ),
          weekend: groupFromRules(rules, [6, 7], off),
        }}
      />
    );
  } else {
    const preferences = await getPreferences(user.id);
    const timesOfDay = timesOfDayFromWindows(preferences.preferredWindows);
    content = (
      <PreferencesStep
        defaults={{
          timesOfDay: timesOfDay.length > 0 ? timesOfDay : ["morning", "afternoon"],
          maxMeetingsPerDay: preferences.maxMeetingsPerDay,
          minBufferMinutes: preferences.minBufferMinutes,
          protectFocusBlocks: preferences.protectFocusBlocks,
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-page pb-12 text-text">
      <header className="flex h-(--height-topbar) items-center justify-between border-b border-border bg-surface px-4 sm:px-8">
        <Brand />
        <SkipOnboardingButton />
      </header>
      <div className="mx-auto mt-8 mb-6 w-[calc(100%-2rem)] max-w-170">
        <div className="mb-2 flex justify-between text-2xs text-text-secondary">
          <span>Krok {step} z 4</span>
          <span>{stepLabels[step - 1]}</span>
        </div>
        <div
          role="progressbar"
          aria-label="Postęp konfiguracji"
          aria-valuemin={1}
          aria-valuemax={4}
          aria-valuenow={step}
          aria-valuetext={`Krok ${step} z 4: ${stepLabels[step - 1]}`}
          className="h-1 overflow-hidden rounded-full bg-border"
        >
          <i
            className="block h-full bg-primary-600 transition-[width]"
            style={{ width: `${step * 25}%` }}
          />
        </div>
      </div>
      <main id="main-content">{content}</main>
    </div>
  );
}
