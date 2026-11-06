"use client";

import { useActionState, useId, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, describedBy, Field, Input } from "@/components/ui/field";
import { deleteAccountAction, type SettingsState } from "@/server/actions/settings";

export function DeleteAccountButton({
  email,
  googleConnected,
  upcomingCount,
}: {
  email: string;
  googleConnected: boolean;
  upcomingCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<SettingsState, FormData>(
    deleteAccountAction,
    null,
  );
  const [typed, setTyped] = useState("");
  const formId = useId();
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  return (
    <>
      <Button variant="danger" size="s" icon="trash" onClick={() => setOpen(true)}>
        Usuń konto
      </Button>
      <Dialog
        open={open}
        onClose={() => {
          if (!pending) setOpen(false);
        }}
        title="Usunąć konto na zawsze?"
        eyebrow="Strefa zagrożenia"
        icon="alert"
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Anuluj
            </Button>
            <Button
              type="submit"
              form={formId}
              variant="danger"
              loading={pending}
              disabled={!matches}
            >
              Usuń konto
            </Button>
          </>
        }
      >
        <form id={formId} action={action} noValidate>
          {state && !state.ok && !state.fieldErrors && (
            <Alert tone="error" title={state.error} className="mb-4" live />
          )}
          <ul className="mb-5 grid list-disc gap-1.5 pl-5 text-sm text-text-secondary">
            <li>Usuniemy profil, typy wydarzeń, harmonogramy i historię spotkań.</li>
            <li>Twój publiczny link przestanie działać.</li>
            {upcomingCount > 0 && (
              <li>
                Uczestnicy {upcomingCount}{" "}
                {upcomingCount === 1 ? "nadchodzącego spotkania" : "nadchodzących spotkań"} dostaną
                e-mail o anulowaniu.
              </li>
            )}
            {googleConnected && <li>Odłączymy kalendarz Google i cofniemy dostęp Slotly.</li>}
          </ul>
          {googleConnected && (
            <label className="mb-5 flex items-start gap-2.5 text-sm">
              <Checkbox name="removeGoogleEvents" defaultChecked className="mt-0.5" />
              <span>
                Usuń także nadchodzące spotkania i bloki skupienia utworzone przez Slotly w Google
                Calendar
              </span>
            </label>
          )}
          <Field
            id="confirmEmail"
            label={
              <>
                Wpisz <strong className="font-semibold">{email}</strong>, aby potwierdzić
              </>
            }
            error={errors?.confirmEmail}
            className="mb-0"
          >
            <Input
              id="confirmEmail"
              name="confirmEmail"
              type="email"
              autoComplete="off"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              invalid={Boolean(errors?.confirmEmail)}
              aria-describedby={describedBy("confirmEmail", errors?.confirmEmail)}
            />
          </Field>
        </form>
      </Dialog>
    </>
  );
}
