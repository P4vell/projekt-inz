"use client";

import { useActionState, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { describedBy, Field, Input } from "@/components/ui/field";
import { registerAction, type FormState } from "@/server/actions/auth";
import { PasswordStrengthMeter } from "./password-strength-meter";
import { SubmitButton } from "./submit-button";

export function RegisterForm() {
  const [state, action] = useActionState<FormState, FormData>(registerAction, null);
  const [password, setPassword] = useState("");
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const values = state && !state.ok ? state.values : undefined;

  return (
    <form action={action} noValidate>
      {state && !state.ok && !state.fieldErrors && (
        <Alert tone="error" title={state.error} className="mb-5" live />
      )}
      <Field id="name" label="Imię i nazwisko" error={errors?.name}>
        <Input
          id="name"
          name="name"
          autoComplete="name"
          placeholder="Anna Kowalska"
          defaultValue={values?.name}
          required
          invalid={Boolean(errors?.name)}
          aria-describedby={describedBy("name", errors?.name)}
        />
      </Field>
      <Field id="email" label="Adres e-mail" error={errors?.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="anna@firma.pl"
          defaultValue={values?.email}
          required
          invalid={Boolean(errors?.email)}
          aria-describedby={describedBy("email", errors?.email)}
        />
      </Field>
      <Field id="password" label="Hasło" error={errors?.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="Minimum 8 znaków"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          invalid={Boolean(errors?.password)}
          aria-describedby={errors?.password ? "password-error" : "password-strength"}
        />
        <PasswordStrengthMeter value={password} id="password-strength" />
      </Field>
      <SubmitButton className="mt-2 w-full">Utwórz konto</SubmitButton>
    </form>
  );
}
