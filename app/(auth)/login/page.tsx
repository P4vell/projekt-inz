import type { Metadata } from "next";
import Link from "next/link";
import { AuthDivider, AuthHeading } from "@/components/auth/auth-heading";
import { GoogleButton } from "@/components/auth/google-button";
import { LoginForm } from "@/components/auth/login-form";
import { Alert } from "@/components/ui/alert";
import { isGoogleConfigured } from "@/lib/env";
import { safeCallbackUrl } from "@/lib/validation/auth";

export const metadata: Metadata = { title: "Logowanie" };

const errorMessages: Record<string, string> = {
  OAuthAccountNotLinked:
    "Konto z tym adresem e-mail już istnieje. Zaloguj się hasłem, a następnie połącz Google w ustawieniach.",
  AccessDenied: "Odmówiono dostępu. Spróbuj ponownie.",
  GoogleUnavailable: "Logowanie przez Google jest chwilowo niedostępne.",
  OAuthCallbackError: "Nie udało się zalogować przez Google. Spróbuj ponownie.",
  Configuration: "Logowanie jest chwilowo niedostępne. Spróbuj ponownie później.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const callbackUrl = safeCallbackUrl(params.callbackUrl);
  const error = typeof params.error === "string" ? params.error : undefined;

  return (
    <>
      <AuthHeading
        title="Witaj ponownie"
        description="Zaloguj się, aby zarządzać swoim kalendarzem."
      />
      {params.account === "deleted" && (
        <Alert tone="success" title="Twoje konto zostało usunięte" className="mb-5" live>
          Usunęliśmy Twoje dane z Slotly. Dziękujemy za korzystanie z aplikacji.
        </Alert>
      )}
      {params.reset === "success" && (
        <Alert tone="success" title="Hasło zostało zmienione" className="mb-5" live>
          Zaloguj się nowym hasłem. Wylogowaliśmy Cię ze wszystkich urządzeń.
        </Alert>
      )}
      {error && (
        <Alert
          tone="error"
          title={errorMessages[error] ?? "Nie udało się zalogować. Spróbuj ponownie."}
          className="mb-5"
          live
        />
      )}
      <GoogleButton callbackUrl={callbackUrl} available={isGoogleConfigured()} />
      <AuthDivider label="lub użyj adresu e-mail" />
      <LoginForm callbackUrl={callbackUrl} />
      <p className="mt-5 text-center text-sm text-text-secondary">
        Nie masz konta?{" "}
        <Link href="/register" className="font-semibold text-primary-600 hover:underline">
          Zarejestruj się
        </Link>
      </p>
    </>
  );
}
