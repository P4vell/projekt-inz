"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Avatar, toneForName } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Textarea } from "@/components/ui/field";
import { Icon, type IconName } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import {
  approveBookingAction,
  cancelHostBookingAction,
  declineBookingAction,
} from "@/server/actions/bookings";
import { BookingDialog, type BookingDraft, type EventTypeOption } from "./booking-dialog";

export type BookingStatus = "confirmed" | "pending" | "cancelled" | "declined";

export type BookingDetailsView = {
  id: string;
  title: string;
  status: BookingStatus;
  whenLabel: string;
  timeLabel: string;
  inviteeName: string;
  inviteeEmail: string;
  inviteeTimeZone: string;
  locationLabel: string;
  locationIcon: IconName;
  meetUrl: string | null;
  eventTypeName: string | null;
  hostNotes: string | null;
  answers: Array<{ label: string; answer: string }>;
  cancelReason: string | null;
  googleSync: "not_applicable" | "pending" | "synced" | "failed";
  createdByHost: boolean;
  isPast: boolean;
  draft: BookingDraft;
};

export const statusMeta: Record<BookingStatus, { label: string; tone: BadgeTone }> = {
  confirmed: { label: "Potwierdzone", tone: "success" },
  pending: { label: "Oczekujące", tone: "pending" },
  cancelled: { label: "Anulowane", tone: "muted" },
  declined: { label: "Odrzucone", tone: "error" },
};

function DetailRow({ icon, children }: { icon: IconName; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-sm text-text-secondary">
      <Icon name={icon} size={18} className="mt-0.5 shrink-0 text-primary-600" />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

export function BookingDrawer({
  details,
  closeHref,
  eventTypes,
  timeZone,
}: {
  details: BookingDetailsView | null;
  closeHref: string;
  eventTypes: EventTypeOption[];
  timeZone: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<"cancel" | "decline" | null>(null);
  const [reason, setReason] = useState("");
  const [notify, setNotify] = useState(true);

  function close() {
    setMode(null);
    router.replace(closeHref, { scroll: false });
  }

  function run(task: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    startTransition(async () => {
      const result = await task();
      if (result.ok) {
        toast.success(success);
        setMode(null);
        setReason("");
      } else {
        toast.error(result.error ?? "Coś poszło nie tak.");
      }
    });
  }

  const active = details && (details.status === "confirmed" || details.status === "pending");
  const status = details ? statusMeta[details.status] : null;

  return (
    <>
      <Dialog
        open={Boolean(details) && !editing}
        onClose={close}
        title={details?.title ?? "Spotkanie"}
        eyebrow="Szczegóły spotkania"
        variant="drawer"
        footer={
          details && active && !mode ? (
            <>
              {details.status === "pending" && (
                <>
                  <Button variant="ghost" onClick={() => setMode("decline")} disabled={pending}>
                    Odrzuć
                  </Button>
                  <Button
                    icon="check"
                    loading={pending}
                    onClick={() =>
                      run(() => approveBookingAction(details.id), "Spotkanie potwierdzone.")
                    }
                  >
                    Zatwierdź
                  </Button>
                </>
              )}
              {details.status === "confirmed" && (
                <>
                  <Button variant="ghost" onClick={() => setMode("cancel")} disabled={pending}>
                    Anuluj spotkanie
                  </Button>
                  {!details.isPast && (
                    <Button variant="secondary" icon="edit" onClick={() => setEditing(true)}>
                      Edytuj / przełóż
                    </Button>
                  )}
                </>
              )}
            </>
          ) : undefined
        }
      >
        {details && status && (
          <div>
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <Badge tone={status.tone}>{status.label}</Badge>
              {details.eventTypeName && <Badge tone="primary">{details.eventTypeName}</Badge>}
              {details.googleSync === "synced" && (
                <Badge tone="muted" icon="google">
                  W Google Calendar
                </Badge>
              )}
              {details.googleSync === "failed" && (
                <Badge tone="error" icon="alert">
                  Błąd synchronizacji z Google
                </Badge>
              )}
            </div>
            <div className="mb-5 rounded-md border border-primary-200 bg-primary-50 p-3.5">
              <strong className="block text-sm first-letter:uppercase">{details.whenLabel}</strong>
              <span className="text-xs text-text-secondary">{details.timeLabel}</span>
            </div>
            <div className="mb-5 flex items-center gap-3">
              <Avatar name={details.inviteeName} tone={toneForName(details.inviteeName)} />
              <div className="grid min-w-0">
                <strong className="truncate text-sm">{details.inviteeName}</strong>
                <a
                  href={`mailto:${details.inviteeEmail}`}
                  className="truncate text-xs text-primary-600 hover:underline"
                >
                  {details.inviteeEmail}
                </a>
              </div>
            </div>
            <ul className="mb-5 grid gap-3">
              <DetailRow icon={details.locationIcon}>{details.locationLabel}</DetailRow>
              <DetailRow icon="globe">
                Strefa uczestnika: {details.inviteeTimeZone.replaceAll("_", " ")}
              </DetailRow>
              <DetailRow icon="info">
                {details.createdByHost ? "Dodane ręcznie" : "Zarezerwowane przez uczestnika"}
              </DetailRow>
            </ul>
            {details.meetUrl && active && (
              <ButtonLink
                href={details.meetUrl}
                target="_blank"
                rel="noopener noreferrer"
                icon="video"
                className="mb-5 w-full"
              >
                Dołącz do spotkania
              </ButtonLink>
            )}
            {details.answers.length > 0 && (
              <section className="mb-5">
                <h3 className="mb-2 text-xs font-semibold text-text-muted uppercase">Odpowiedzi</h3>
                <dl className="grid gap-3">
                  {details.answers.map((answer, index) => (
                    <div key={index}>
                      <dt className="text-xs font-semibold">{answer.label}</dt>
                      <dd className="text-sm whitespace-pre-line text-text-secondary">
                        {answer.answer}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}
            {details.hostNotes && (
              <section className="mb-5">
                <h3 className="mb-2 text-xs font-semibold text-text-muted uppercase">Notatki</h3>
                <p className="text-sm whitespace-pre-line text-text-secondary">
                  {details.hostNotes}
                </p>
              </section>
            )}
            {details.cancelReason && (
              <section className="mb-5">
                <h3 className="mb-2 text-xs font-semibold text-text-muted uppercase">Powód</h3>
                <p className="text-sm text-text-secondary">{details.cancelReason}</p>
              </section>
            )}
            {mode && (
              <section className="rounded-md border border-border p-4">
                <h3 className="mb-3 text-sm font-semibold">
                  {mode === "cancel" ? "Anulować to spotkanie?" : "Odrzucić rezerwację?"}
                </h3>
                <Field id="drawer-reason" label="Powód (zobaczy go uczestnik)" optional>
                  <Textarea
                    id="drawer-reason"
                    rows={2}
                    maxLength={500}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                  />
                </Field>
                {mode === "cancel" && (
                  <label className="mb-4 flex items-center gap-2 text-xs">
                    <Checkbox
                      checked={notify}
                      onChange={(event) => setNotify(event.target.checked)}
                    />
                    Powiadom uczestnika e-mailem
                  </label>
                )}
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setMode(null)} disabled={pending}>
                    Wróć
                  </Button>
                  <Button
                    variant="danger"
                    loading={pending}
                    onClick={() =>
                      mode === "cancel"
                        ? run(
                            () => cancelHostBookingAction({ id: details.id, reason, notify }),
                            "Spotkanie anulowane.",
                          )
                        : run(
                            () => declineBookingAction({ id: details.id, reason }),
                            "Rezerwacja odrzucona.",
                          )
                    }
                  >
                    {mode === "cancel" ? "Anuluj spotkanie" : "Odrzuć rezerwację"}
                  </Button>
                </div>
              </section>
            )}
          </div>
        )}
      </Dialog>
      {details && (
        <BookingDialog
          open={editing}
          onClose={() => setEditing(false)}
          initial={details.draft}
          eventTypes={eventTypes}
          timeZone={timeZone}
        />
      )}
    </>
  );
}
