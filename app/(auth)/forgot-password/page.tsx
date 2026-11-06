import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Reset hasła" };

export default function ForgotPasswordPage() {
  return (
    <>
      <ForgotPasswordForm />
      <p className="mt-5 text-center text-sm text-text-secondary">
        Pamiętasz hasło?{" "}
        <Link href="/login" className="font-semibold text-primary-600 hover:underline">
          Zaloguj się
        </Link>
      </p>
    </>
  );
}
