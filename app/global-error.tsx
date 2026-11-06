"use client";

import "./globals.css";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="pl">
      <body className="font-sans">
        <main className="flex min-h-screen flex-col items-center justify-center bg-page px-4 text-center text-text">
          <p className="mb-2 text-xs font-semibold tracking-[0.06em] text-primary-600 uppercase">
            Błąd 500
          </p>
          <h1 className="mb-3 text-2xl font-semibold">Slotly jest chwilowo niedostępne</h1>
          <p className="mb-8 max-w-120 text-base text-text-secondary">
            Wystąpił nieoczekiwany błąd. Odśwież stronę lub spróbuj ponownie za kilka minut.
          </p>
          {error.digest && (
            <p className="mb-6 text-xs text-text-muted">Identyfikator błędu: {error.digest}</p>
          )}
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-10 items-center rounded-md bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-700"
          >
            Spróbuj ponownie
          </button>
        </main>
      </body>
    </html>
  );
}
