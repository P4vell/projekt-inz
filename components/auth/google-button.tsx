"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { googleSignInAction } from "@/server/actions/auth";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant="secondary"
      size="l"
      icon="google"
      loading={pending}
      className="w-full"
    >
      {label}
    </Button>
  );
}

export function GoogleButton({
  callbackUrl,
  label = "Kontynuuj przez Google",
  available,
}: {
  callbackUrl: string;
  label?: string;
  available: boolean;
}) {
  if (!available) {
    return (
      <p className="rounded-md border border-border bg-subtle p-3 text-center text-2xs text-text-secondary">
        Logowanie przez Google nie jest skonfigurowane w tej instalacji.
      </p>
    );
  }
  return (
    <form action={googleSignInAction}>
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      <Submit label={label} />
    </form>
  );
}
