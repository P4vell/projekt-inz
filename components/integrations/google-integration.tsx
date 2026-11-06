"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { GoogleButton } from "@/components/auth/google-button";
import { SubmitButton } from "@/components/auth/submit-button";
import { CalendarList, type CalendarOption } from "@/components/onboarding/calendar-step";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import {
  disconnectGoogleAction,
  saveCalendarSettingsAction,
  syncNowAction,
  type IntegrationState,
} from "@/server/actions/integrations";

export type GoogleIntegrationData = {
  googleAvailable: boolean;
  connection: {
    email: string;
    status: "connected" | "disconnected" | "error";
    lastSyncedLabel: string | null;
    lastError: string | null;
  } | null;
  calendars: CalendarOption[];
};

function CalendarSettingsForm({ calendars }: { calendars: CalendarOption[] }) {
  const toast = useToast();
  const [state, action] = useActionState<IntegrationState, FormData>(
    saveCalendarSettingsAction,
    null,
  );
  useEffect(() => {
    if (state?.ok) toast.success(state.data.message);
  }, [state, toast]);
  return (
    <form action={action} className="col-span-full mt-2">
      {state && !state.ok && <Alert tone="error" title={state.error} live className="mb-4" />}
      <CalendarList calendars={calendars} />
      <div className="mt-4 flex justify-end">
        <SubmitButton size="m" variant="secondary">
          Zapisz ustawienia kalendarzy
        </SubmitButton>
      </div>
    </form>
  );
}

export function GoogleIntegration({
  googleAvailable,
  connection,
  calendars,
}: GoogleIntegrationData) {
  const toast = useToast();
  const [syncing, startSync] = useTransition();
  const [disconnecting, startDisconnect] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const connected = connection?.status === "connected";

  function handle(result: IntegrationState) {
    if (!result) return;
    if (result.ok) toast.success(result.data.message);
    else toast.error(result.error);
  }

  return (
    <section
      aria-labelledby="google-calendar-heading"
      className="grid grid-cols-[44px_1fr] items-center gap-3 rounded-lg border border-border bg-surface p-4 shadow-xs sm:grid-cols-[48px_1fr_auto] sm:p-6"
    >
      <div className="grid size-11 place-items-center rounded-lg border border-border text-primary-600">
        <Icon name="google" size={28} />
      </div>
      <div className="min-w-0">
        <h2 id="google-calendar-heading" className="text-md font-semibold">
          Google Calendar
        </h2>
        <p className="truncate text-2xs text-text-muted">
          {connection?.email ?? "Sprawdzanie konfliktów, zapisywanie spotkań i linki Google Meet"}
        </p>
      </div>
      <div className="col-span-full sm:col-span-1">
        {connected ? (
          <Badge tone="success" icon="check">
            Połączono
          </Badge>
        ) : connection ? (
          <Badge tone="error" icon="alert">
            Wymaga ponownego połączenia
          </Badge>
        ) : (
          <Badge tone="muted">Niepołączono</Badge>
        )}
      </div>

      {connection && !connected && (
        <div className="col-span-full">
          <Alert tone="warning" title="Połączenie z Google wygasło lub brakuje uprawnień">
            Połącz kalendarz ponownie i zaznacz wszystkie uprawnienia do kalendarza. Do tego czasu
            Slotly nie sprawdza konfliktów w Google Calendar.
          </Alert>
        </div>
      )}

      {connected ? (
        <>
          <div className="col-span-full flex flex-wrap items-center justify-between gap-3 border-y border-border py-3 text-2xs text-text-muted">
            <span aria-live="polite">
              {connection.lastSyncedLabel
                ? `Zsynchronizowano ${connection.lastSyncedLabel}`
                : "Jeszcze nie zsynchronizowano"}
            </span>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="s"
                icon="refresh"
                loading={syncing}
                onClick={() => startSync(async () => handle(await syncNowAction()))}
              >
                Synchronizuj teraz
              </Button>
              <Button variant="ghost" size="s" onClick={() => setConfirmOpen(true)}>
                Odłącz
              </Button>
            </div>
          </div>
          {calendars.length > 0 ? (
            <CalendarSettingsForm calendars={calendars} />
          ) : (
            <p className="col-span-full text-xs text-text-secondary">
              Nie znaleziono kalendarzy. Kliknij „Synchronizuj teraz”, aby pobrać listę.
            </p>
          )}
        </>
      ) : (
        <div className="col-span-full max-w-90">
          <GoogleButton
            callbackUrl="/app/integrations?connected=1"
            label={connection ? "Połącz ponownie" : "Połącz z Google Calendar"}
            available={googleAvailable}
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Odłączyć Google Calendar?"
        confirmLabel="Odłącz"
        pending={disconnecting}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() =>
          startDisconnect(async () => {
            handle(await disconnectGoogleAction());
            setConfirmOpen(false);
          })
        }
      >
        Slotly przestanie sprawdzać konflikty i zapisywać nowe spotkania w Twoim kalendarzu.
        Istniejące wydarzenia w Google Calendar pozostaną bez zmian.
      </ConfirmDialog>
    </section>
  );
}
