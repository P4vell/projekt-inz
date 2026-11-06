"use client";

import { useActionState, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { describedBy, Field, Input } from "@/components/ui/field";
import { resetPasswordAction, type FormState } from "@/server/actions/auth";
import { PasswordStrengthMeter } from "./password-strength-meter";
import { SubmitButton } from "./submit-button";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState<FormState, FormData>(resetPasswordAction, null);
  const [password, setPassword] = useState("");
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <form action={action} noValidate>
      <input type="hidden" name="token" value={token} />
      {state && !state.ok && !state.fieldErrors && (
        <Alert tone="error" title={state.error} className="mb-5" live />
      )}
      <Field id="password" label="Nowe hasło" error={errors?.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          invalid={Boolean(errors?.password)}
          aria-describedby={errors?.password ? "password-error" : "password-strength"}
        />
        <PasswordStrengthMeter value={password} id="password-strength" />
      </Field>
      <Field id="confirmPassword" label="Powtórz hasło" error={errors?.confirmPassword}>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          invalid={Boolean(errors?.confirmPassword)}
          aria-describedby={describedBy("confirmPassword", errors?.confirmPassword)}
        />
      </Field>
      <SubmitButton className="w-full">Ustaw nowe hasło</SubmitButton>
    </form>
  );
}
