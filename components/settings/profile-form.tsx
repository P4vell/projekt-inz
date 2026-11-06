"use client";

import { useActionState, useEffect, useState } from "react";
import { SubmitButton } from "@/components/auth/submit-button";
import { AvatarPicker } from "@/components/profile/avatar-picker";
import { SlugField } from "@/components/profile/slug-field";
import { Alert } from "@/components/ui/alert";
import { describedBy, Field, Input, Select, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { saveProfileSettingsAction, type SettingsState } from "@/server/actions/settings";

export type ProfileFormValues = {
  name: string;
  slug: string;
  bio: string;
  timeZone: string;
  avatarUrl: string | null;
};

export function ProfileForm({
  initial,
  publicPrefix,
  timeZones,
}: {
  initial: ProfileFormValues;
  publicPrefix: string;
  timeZones: Array<{ value: string; label: string }>;
}) {
  const toast = useToast();
  const [state, action] = useActionState<SettingsState, FormData>(saveProfileSettingsAction, null);
  const [name, setName] = useState(initial.name);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const values = state && !state.ok ? state.values : undefined;

  useEffect(() => {
    if (state?.ok) toast.success(state.data.message);
  }, [state, toast]);

  return (
    <form action={action} noValidate className="max-w-160 p-4 sm:p-7">
      {state && !state.ok && !state.fieldErrors && (
        <Alert tone="error" title={state.error} className="mb-5" live />
      )}
      <AvatarPicker name={name} currentUrl={initial.avatarUrl} error={errors?.avatar} removable />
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
      <Field
        id="bio"
        label="Opis profilu"
        optional
        hint="Widoczny na Twojej publicznej stronie rezerwacji. Maksymalnie 300 znaków."
        error={errors?.bio}
      >
        <Textarea
          id="bio"
          name="bio"
          rows={3}
          maxLength={300}
          defaultValue={values?.bio ?? initial.bio}
          invalid={Boolean(errors?.bio)}
          aria-describedby={describedBy(
            "bio",
            errors?.bio,
            "Widoczny na Twojej publicznej stronie rezerwacji.",
          )}
        />
      </Field>
      <SlugField
        defaultValue={values?.slug ?? initial.slug}
        initialSlug={initial.slug}
        prefix={publicPrefix}
        serverError={errors?.slug}
        label="Publiczny link"
      />
      <Field
        id="timeZone"
        label="Strefa czasowa"
        hint="Używana w kalendarzu, na pulpicie i w powiadomieniach."
        error={errors?.timeZone}
      >
        <Select
          id="timeZone"
          name="timeZone"
          defaultValue={values?.timeZone ?? initial.timeZone}
          aria-describedby={describedBy(
            "timeZone",
            errors?.timeZone,
            "Używana w kalendarzu, na pulpicie i w powiadomieniach.",
          )}
        >
          {timeZones.map((zone) => (
            <option key={zone.value} value={zone.value}>
              {zone.label}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex justify-end border-t border-border pt-5">
        <SubmitButton size="m">Zapisz zmiany</SubmitButton>
      </div>
    </form>
  );
}
