"use server";

import { AuthError, CredentialsSignin } from "next-auth";
import { redirect, unstable_rethrow } from "next/navigation";
import { isGoogleConfigured } from "@/lib/env";
import {
  fail,
  genericError,
  rateLimitedError,
  type Result,
  validationError,
  withValues,
  zodFieldErrors,
} from "@/lib/result";
import {
  loginSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
  registerSchema,
  safeCallbackUrl,
} from "@/lib/validation/auth";
import { signIn, signOut } from "@/server/auth";
import { rateLimitByClient } from "@/server/rate-limit";
import { requestPasswordReset, resetPassword } from "@/server/services/auth/password-reset";
import { registerWithPassword } from "@/server/services/auth/registration";

export type FormState = Result<{ email?: string }> | null;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "unknown";
}

export async function loginAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = { email: formData.get("email") };
  const parsed = loginSchema.safeParse({ ...values, password: formData.get("password") });
  if (!parsed.success) {
    return withValues(fail(validationError, zodFieldErrors(parsed.error.issues)), values);
  }

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: safeCallbackUrl(formData.get("callbackUrl")),
    });
    return null;
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof CredentialsSignin && error.code === "rate_limited") {
      return withValues(fail(rateLimitedError), values);
    }
    if (error instanceof AuthError) {
      return withValues(fail("Nieprawidłowy adres e-mail lub hasło."), values);
    }
    console.error("[auth] login failed:", errorMessage(error));
    return withValues(fail(genericError), values);
  }
}

export async function registerAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const values = { name: formData.get("name"), email: formData.get("email") };
  const parsed = registerSchema.safeParse({
    ...values,
    password: formData.get("password"),
    terms: formData.get("terms") ?? undefined,
  });
  if (!parsed.success) {
    return withValues(fail(validationError, zodFieldErrors(parsed.error.issues)), values);
  }
  if (!(await rateLimitByClient("register"))) return withValues(fail(rateLimitedError), values);

  try {
    const created = await registerWithPassword(parsed.data);
    if (!created.ok) return withValues(created, values);
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: "/onboarding",
    });
    return null;
  } catch (error) {
    unstable_rethrow(error);
    console.error("[auth] registration failed:", errorMessage(error));
    return withValues(fail(genericError), values);
  }
}

export async function googleSignInAction(formData: FormData): Promise<void> {
  if (!isGoogleConfigured()) redirect("/login?error=GoogleUnavailable");
  await signIn("google", { redirectTo: safeCallbackUrl(formData.get("callbackUrl")) });
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}

export async function requestPasswordResetAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = { email: formData.get("email") };
  const parsed = passwordResetRequestSchema.safeParse(values);
  if (!parsed.success) {
    return withValues(fail(validationError, zodFieldErrors(parsed.error.issues)), values);
  }
  if (!(await rateLimitByClient("passwordReset")))
    return withValues(fail(rateLimitedError), values);
  try {
    await requestPasswordReset(parsed.data.email);
  } catch (error) {
    console.error("[auth] reset request failed:", errorMessage(error));
    return withValues(fail(genericError), values);
  }
  return { ok: true, data: { email: parsed.data.email } };
}

export async function resetPasswordAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = passwordResetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));
  if (!(await rateLimitByClient("passwordReset", "set"))) return fail(rateLimitedError);
  const result = await resetPassword(parsed.data.token, parsed.data.password);
  if (!result.ok) return result;
  redirect("/login?reset=success");
}
