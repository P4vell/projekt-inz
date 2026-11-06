"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { GoogleButton } from "@/components/auth/google-button";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";
import { buttonClasses } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { saveCalendarStepAction, type OnboardingState } from "@/server/actions/onboarding";
import { OnboardingActions, OnboardingCard } from "./onboarding-card";

export type CalendarOption = {
  id: string;
  summary: string;
  color: string | null;
  isPrimary: boolean;
  writable: boolean;
  checkConflicts: boolean;
  isWriteTarget: boolean;
};

const permissions = [
  "Sprawdzanie zajętości w wybranych kalendarzach",
  "Dodawanie zarezerwowanych spotkań wraz z linkiem Google Meet",
  "Aktualizacja i usuwanie wydarzeń utworzonych przez Slotly",
];

export function CalendarList({ calendars }: { calendars: CalendarOption[] }) {
  const [writeTarget, setWriteTarget] = useState(
    calendars.find((calendar) => calendar.isWriteTarget)?.id ?? "",
  );
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-xs font-semibold">
        Które kalendarze sprawdzać pod kątem konfliktów?
      </legend>
      {calendars.map((calendar) => (
        <div
          key={calendar.id}
          className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3"
        >
          <label className="flex min-w-0 flex-1 items-center gap-2.5 text-xs">
            <Checkbox
              name="conflict"
              value={calendar.id}
              defaultChecked={calendar.checkConflicts}
            />
            <span
              aria-hidden="true"
              className="size-3 shrink-0 rounded-full bg-primary-500"
              style={calendar.color ? { backgroundColor: calendar.color } : undefined}
            />
            <span className="truncate font-semibold">{calendar.summary}</span>
            {calendar.isPrimary && <span className="text-2xs text-text-muted">(główny)</span>}
          </label>
          {calendar.writable && (
            <label className="flex items-center gap-1.5 text-2xs text-text-secondary">
              <input
                type="radio"
                name="writeTarget"
                value={calendar.id}
                checked={writeTarget === calendar.id}
                onChange={() => setWriteTarget(calendar.id)}
                className="accent-primary-600"
              />
              Zapisuj tu nowe spotkania
            </label>
          )}
        </div>
      ))}
    </fieldset>
  );
}

export function CalendarStep({
  googleAvailable,
  connection,
  calendars,
}: {
  googleAvailable: boolean;
  connection: { email: string | null; status: "connected" | "disconnected" | "error" } | null;
  calendars: CalendarOption[];
}) {
  const [state, action] = useActionState<OnboardingState, FormData>(saveCalendarStepAction, null);
  const connected = connection?.status === "connected";

  return (
    <OnboardingCard
      icon="calendar"
      title="Połącz kalendarz Google"
      description="Slotly sprawdzi Twoją zajętość i nie zaproponuje terminów, które kolidują z innymi wydarzeniami."
    >
      {state && !state.ok && <Alert tone="error" title={state.error} className="mb-5" live />}
      {connection && !connected && (
        <Alert tone="warning" title="Nie udało się w pełni połączyć kalendarza" className="mb-5">
          Zaznacz wszystkie uprawnienia do kalendarza podczas logowania w Google i spróbuj ponownie.
        </Alert>
      )}

      {connected ? (
        <div className="mb-4 flex items-center gap-3 rounded-md border border-success/25 bg-success-bg p-3">
          <Icon name="check" className="text-success" />
          <div className="grid text-xs">
            <strong>Kalendarz połączony</strong>
            {connection.email && <span className="text-text-secondary">{connection.email}</span>}
          </div>
        </div>
      ) : (
        <>
          <ul className="mb-6 grid gap-2.5">
            {permissions.map((permission) => (
              <li key={permission} className="flex items-start gap-2.5 text-xs text-text-secondary">
                <Icon name="check" size={18} className="shrink-0 text-success" />
                {permission}
              </li>
            ))}
          </ul>
          <p className="mb-5 flex items-start gap-2 rounded-md bg-subtle p-3 text-2xs text-text-secondary">
            <Icon name="lock" size={16} className="mt-px shrink-0" />
            Nie odczytujemy treści Twoich wydarzeń poza godzinami zajętości. Dostęp możesz cofnąć w
            każdej chwili w ustawieniach integracji.
          </p>
          <GoogleButton
            callbackUrl="/onboarding?step=2"
            label="Połącz z Google Calendar"
            available={googleAvailable}
          />
        </>
      )}

      <form action={action}>
        {connected && calendars.length > 0 && <CalendarList calendars={calendars} />}
        <OnboardingActions>
          <Link href="/onboarding?step=1" className={buttonClasses({ variant: "ghost" })}>
            Wstecz
          </Link>
          <SubmitButton
            size="m"
            variant={connected ? "primary" : "secondary"}
            icon="arrow"
            iconPosition="end"
          >
            {connected ? "Dalej" : "Pomiń ten krok"}
          </SubmitButton>
        </OnboardingActions>
      </form>
    </OnboardingCard>
  );
}
