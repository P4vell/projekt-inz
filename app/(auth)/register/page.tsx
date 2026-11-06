import type { Metadata } from "next";
import Link from "next/link";
import { AuthDivider, AuthHeading } from "@/components/auth/auth-heading";
import { GoogleButton } from "@/components/auth/google-button";
import { RegisterForm } from "@/components/auth/register-form";
import { isGoogleConfigured } from "@/lib/env";

export const metadata: Metadata = { title: "Rejestracja" };

export default function RegisterPage() {
  return (
    <>
      <AuthHeading title="Utwórz konto" description="Zacznij planować spokojniej — bezpłatnie." />
      <GoogleButton callbackUrl="/onboarding" available={isGoogleConfigured()} />
      <AuthDivider label="lub użyj adresu e-mail" />
      <RegisterForm />
      <p className="mt-5 text-center text-sm text-text-secondary">
        Masz już konto?{" "}
        <Link href="/login" className="font-semibold text-primary-600 hover:underline">
          Zaloguj się
        </Link>
      </p>
    </>
  );
}
