"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { describedBy, Field, Textarea } from "@/components/ui/field";
import {
  cancelBookingAction,
  rescheduleBookingAction,
  type BookingFormState,
} from "@/server/actions/booking";
import { AlternativeSlots, ChosenSlot } from "./booking-form";
import { StepLabel } from "./public-shell";

export function RescheduleForm({
  token,
  start,
  timeZone,
  previousLabel,
  slotTitle,
  slotSubtitle,
  changeHref,
  basePath,
}: {
  token: string;
  start: string;
  timeZone: string;
  previousLabel: string;
  slotTitle: string;
  slotSubtitle: string;
  changeHref: string;
  basePath: string;
}) {
  const [state, action] = useActionState<BookingFormState, FormData>(rescheduleBookingAction, null);
  return (
    <form action={action}>
      <StepLabel>Przełożenie spotkania</StepLabel>
      <h2 className="mt-1 mb-6 text-xl font-bold">Potwierdź nowy termin</h2>
      <p className="mb-3 text-xs text-text-secondary">
        Obecny termin: <span className="line-through">{previousLabel}</span>
      </p>
      <ChosenSlot title={slotTitle} subtitle={slotSubtitle} changeHref={changeHref} />
      {state && !state.ok && state.alternatives && (
        <AlternativeSlots
          error={state.error}
          alternatives={state.alternatives}
          basePath={basePath}
          timeZone={timeZone}
          extraQuery={`&reschedule=${encodeURIComponent(token)}`}
        />
      )}
      {state && !state.ok && !state.alternatives && (
        <Alert tone="error" title={state.error} live className="mb-5" />
      )}
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="start" value={start} />
      <input type="hidden" name="timeZone" value={timeZone} />
      <SubmitButton className="w-full">Przełóż spotkanie</SubmitButton>
    </form>
  );
}

export function CancelForm({ token, backHref }: { token: string; backHref: string }) {
  const [state, action] = useActionState<BookingFormState, FormData>(cancelBookingAction, null);
  const error = state?.fieldErrors?.reason;
  return (
    <form action={action} className="text-left">
      {state && !state.ok && !error && (
        <Alert tone="error" title={state.error} live className="mb-5" />
      )}
      <input type="hidden" name="token" value={token} />
      <Field id="reason" label="Powód anulowania" optional error={error}>
        <Textarea
          id="reason"
          name="reason"
          rows={3}
          maxLength={500}
          placeholder="Np. zmiana planów"
          defaultValue={state?.values?.reason}
          invalid={Boolean(error)}
          aria-describedby={describedBy("reason", error)}
        />
      </Field>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <ButtonLink href={backHref} variant="secondary" size="l">
          Wróć
        </ButtonLink>
        <SubmitButton variant="danger">Anuluj spotkanie</SubmitButton>
      </div>
    </form>
  );
}
