import type { Metadata } from "next";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { isResetTokenValid } from "@/server/services/auth/password-reset";

export const metadata: Metadata = { title: "Nowe hasło", robots: { index: false } };

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const valid = token.length <= 200 && (await isResetTokenValid(token));

  if (!valid) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-5 grid size-14 place-items-center rounded-full bg-error-bg text-error">
          <Icon name="alert" size={28} />
        </div>
        <h1 className="mb-2 text-2xl font-bold">Link jest nieaktywny</h1>
        <p className="text-sm text-text-secondary">
          Link do resetu hasła wygasł lub został już użyty. Poproś o nowy link.
        </p>
        <ButtonLink href="/forgot-password" size="l" className="mt-6 w-full">
          Wyślij nowy link
        </ButtonLink>
      </div>
    );
  }

  return (
    <>
      <AuthHeading
        title="Ustaw nowe hasło"
        description="Po zmianie hasła wylogujemy Cię ze wszystkich urządzeń."
      />
      <ResetPasswordForm token={token} />
    </>
  );
}
