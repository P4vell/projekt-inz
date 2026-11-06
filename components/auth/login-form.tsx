"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { describedBy, Field, Input } from "@/components/ui/field";
import { loginAction, type FormState } from "@/server/actions/auth";
import { SubmitButton } from "./submit-button";

export function LoginForm({ callbackUrl }: { callbackUrl: string }) {
  const [state, action] = useActionState<FormState, FormData>(loginAction, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <form action={action} noValidate>
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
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
      <Field id="password" label="Hasło" error={errors?.password} className="mb-2">
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          invalid={Boolean(errors?.password)}
          aria-describedby={describedBy("password", errors?.password)}
        />
      </Field>
      <div className="mb-5 flex justify-end">
        <Link
          href="/forgot-password"
          className="inline-flex min-h-8 items-center text-2xs font-semibold text-primary-600 hover:underline"
        >
          Nie pamiętasz hasła?
        </Link>
      </div>
      <SubmitButton className="w-full">Zaloguj się</SubmitButton>
    </form>
  );
}
