"use client";

import { useActionState, useEffect, useState } from "react";
import { PasswordStrengthMeter } from "@/components/auth/password-strength-meter";
import { SubmitButton } from "@/components/auth/submit-button";
import { Alert } from "@/components/ui/alert";
import { describedBy, Field, Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { changePasswordAction, type SettingsState } from "@/server/actions/settings";

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [state, action] = useActionState<SettingsState, FormData>(async (previous, formData) => {
    const result = await changePasswordAction(previous, formData);
    if (result?.ok) setPassword("");
    return result;
  }, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  useEffect(() => {
    if (state?.ok) toast.success(state.data.message);
  }, [state, toast]);

  return (
    <form action={action} noValidate className="max-w-120">
      {state && !state.ok && !state.fieldErrors && (
        <Alert tone="error" title={state.error} className="mb-5" live />
      )}
      {hasPassword ? (
        <Field id="currentPassword" label="Obecne hasło" error={errors?.currentPassword}>
          <Input
            id="currentPassword"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            invalid={Boolean(errors?.currentPassword)}
            aria-describedby={describedBy("currentPassword", errors?.currentPassword)}
          />
        </Field>
      ) : (
        <p className="mb-5 text-sm text-text-secondary">
          Logujesz się przez Google. Ustaw hasło, aby móc zalogować się także adresem e-mail.
        </p>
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
      <Field id="confirmPassword" label="Powtórz nowe hasło" error={errors?.confirmPassword}>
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
      <SubmitButton size="m">{hasPassword ? "Zmień hasło" : "Ustaw hasło"}</SubmitButton>
    </form>
  );
}
