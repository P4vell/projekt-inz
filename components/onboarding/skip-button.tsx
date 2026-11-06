"use client";

import { useFormStatus } from "react-dom";
import { useBrowserTimeZone } from "@/lib/hooks/use-browser-time-zone";
import { skipOnboardingAction } from "@/server/actions/onboarding";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-10 rounded-md px-2 text-2xs text-text-muted hover:text-text disabled:opacity-50"
    >
      {pending ? "Zapisuję…" : "Pomiń konfigurację"}
    </button>
  );
}

export function SkipOnboardingButton() {
  const timeZone = useBrowserTimeZone();
  return (
    <form action={skipOnboardingAction}>
      <input type="hidden" name="timeZone" value={timeZone ?? ""} />
      <Submit />
    </form>
  );
}
