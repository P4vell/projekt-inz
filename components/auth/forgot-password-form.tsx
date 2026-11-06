"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { describedBy, Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { requestPasswordResetAction, type FormState } from "@/server/actions/auth";
import { AuthHeading } from "./auth-heading";
import { SubmitButton } from "./submit-button";

export function ForgotPasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordResetAction, null);

  if (state?.ok) {
    return (
      <div className="text-center" role="status">
        <div className="mx-auto mb-5 grid size-14 place-items-center rounded-full bg-success-bg text-success">
          <Icon name="check" size={28} />
        </div>
        <h1 className="mb-2 text-2xl font-bold">Sprawdź skrzynkę</h1>
        <p className="text-sm text-text-secondary">
          Jeśli konto dla adresu <strong>{state.data.email}</strong> istnieje, wysłaliśmy na nie
          link do ustawienia nowego hasła. Link jest ważny przez 1 godzinę.
        </p>
        <ButtonLink href="/login" size="l" className="mt-6 w-full">
          Wróć do logowania
        </ButtonLink>
      </div>
    );
  }

  const errors = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <>
      <AuthHeading
        title="Zresetuj hasło"
        description="Podaj adres e-mail, a wyślemy Ci bezpieczny link."
      />
      <form action={action} noValidate>
        {state && !state.ok && !state.fieldErrors && (
          <Alert tone="error" title={state.error} className="mb-5" live />
        )}
        <Field id="email" label="Adres e-mail" error={errors?.email}>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="anna@firma.pl"
            defaultValue={state && !state.ok ? state.values?.email : undefined}
            required
            invalid={Boolean(errors?.email)}
            aria-describedby={describedBy("email", errors?.email)}
          />
        </Field>
        <SubmitButton className="w-full">Wyślij link</SubmitButton>
      </form>
    </>
  );
}
