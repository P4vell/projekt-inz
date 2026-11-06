"use client";

import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card>
      <EmptyState
        icon="alert"
        title="Nie udało się wczytać tej strony"
        description={
          <>
            Wystąpił nieoczekiwany błąd. Twoje dane są bezpieczne — spróbuj ponownie za chwilę.
            {error.digest && (
              <span className="mt-2 block text-xs text-text-muted">
                Identyfikator błędu: {error.digest}
              </span>
            )}
          </>
        }
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href="/app" variant="secondary">
              Wróć na pulpit
            </ButtonLink>
            <Button icon="refresh" onClick={reset}>
              Spróbuj ponownie
            </Button>
          </div>
        }
      />
    </Card>
  );
}
