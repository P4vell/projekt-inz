"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { AvatarPicker } from "@/components/profile/avatar-picker";
import { SlugField } from "@/components/profile/slug-field";
import { Alert } from "@/components/ui/alert";
import { describedBy, Field, Input } from "@/components/ui/field";
import { useBrowserTimeZone } from "@/lib/hooks/use-browser-time-zone";
import { saveProfileStepAction, type OnboardingState } from "@/server/actions/onboarding";
import { OnboardingActions, OnboardingCard } from "./onboarding-card";

export function ProfileStep({
  defaultName,
  defaultSlug,
  currentSlug,
  avatarUrl,
  publicPrefix,
}: {
  defaultName: string;
  defaultSlug: string;
  currentSlug: string | null;
  avatarUrl: string | null;
  publicPrefix: string;
}) {
  const [state, action] = useActionState<OnboardingState, FormData>(saveProfileStepAction, null);
  const [name, setName] = useState(defaultName);
  const timeZone = useBrowserTimeZone();
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <OnboardingCard
      icon="users"
      title="Stwórz swój profil"
      description="Te informacje zobaczą osoby rezerwujące spotkanie."
    >
      <form action={action} noValidate>
        <input type="hidden" name="timeZone" value={timeZone ?? ""} />
        {state && !state.ok && !state.fieldErrors && (
          <Alert tone="error" title={state.error} className="mb-5" live />
        )}
        <AvatarPicker name={name} currentUrl={avatarUrl} error={errors?.avatar} />
        <Field id="name" label="Imię i nazwisko" error={errors?.name}>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            invalid={Boolean(errors?.name)}
            aria-describedby={describedBy("name", errors?.name)}
          />
        </Field>
        <SlugField
          defaultValue={state && !state.ok ? (state.values?.slug ?? defaultSlug) : defaultSlug}
          initialSlug={currentSlug}
          prefix={publicPrefix}
          serverError={errors?.slug}
        />
        <OnboardingActions>
          <SubmitButton size="m" icon="arrow" iconPosition="end">
            Dalej
          </SubmitButton>
        </OnboardingActions>
      </form>
    </OnboardingCard>
  );
}
