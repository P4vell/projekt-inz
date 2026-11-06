"use client";

import { StatusPage } from "@/components/system/status-page";
import { Button, ButtonLink } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <StatusPage
      code="500"
      icon="alert"
      title="Coś poszło nie tak"
      description={
        <>
          <p>Wystąpił nieoczekiwany błąd. Spróbuj ponownie za chwilę.</p>
          {error.digest && (
            <p className="mt-2 text-xs text-text-muted">Identyfikator błędu: {error.digest}</p>
          )}
        </>
      }
      actions={
        <>
          <ButtonLink href="/" variant="secondary">
            Przejdź do Slotly
          </ButtonLink>
          <Button icon="refresh" onClick={reset}>
            Spróbuj ponownie
          </Button>
        </>
      }
    />
  );
}
