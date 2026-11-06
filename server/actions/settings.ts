"use server";

import { revalidatePath } from "next/cache";
import {
  fail,
  genericError,
  ok,
  rateLimitedError,
  type Result,
  unauthorizedError,
  validationError,
  withValues,
  zodFieldErrors,
} from "@/lib/result";
import {
  changePasswordSchema,
  deleteAccountSchema,
  profileSettingsSchema,
} from "@/lib/validation/settings";
import { signOut } from "@/server/auth";
import { getSession } from "@/server/auth/session";
import { consumeRateLimit, rateLimitPolicies } from "@/server/rate-limit";
import {
  changePassword,
  deleteAccount,
  signOutOtherSessions,
  updateProfileSettings,
} from "@/server/services/account";
import { readAvatar } from "@/server/services/avatar";

export type SettingsState = Result<{ message: string }> | null;

function logError(scope: string, error: unknown): void {
  console.error(`[settings] ${scope}:`, error instanceof Error ? error.message : "unknown");
}

async function currentIdentity(): Promise<{ userId: string; sessionId: string } | null> {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId || !session.sessionId) return null;
  return { userId, sessionId: session.sessionId };
}

async function allowSecurityAction(userId: string): Promise<boolean> {
  return consumeRateLimit(`accountSecurity:${userId}`, rateLimitPolicies.accountSecurity);
}

export async function saveProfileSettingsAction(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const identity = await currentIdentity();
  if (!identity) return fail(unauthorizedError);
  const values = {
    name: formData.get("name"),
    slug: formData.get("slug"),
    bio: formData.get("bio") ?? "",
    timeZone: formData.get("timeZone"),
  };
  const parsed = profileSettingsSchema.safeParse(values);
  if (!parsed.success) {
    return withValues(fail(validationError, zodFieldErrors(parsed.error.issues)), values);
  }
  const avatar = await readAvatar(formData.get("avatar"));
  if (!avatar.ok) return withValues(fail(avatar.error, { avatar: avatar.error }), values);
  const avatarChange = avatar.data ?? (formData.get("removeAvatar") === "1" ? null : undefined);

  try {
    const saved = await updateProfileSettings(identity.userId, parsed.data, avatarChange);
    if (!saved.ok) return withValues(saved, values);
    revalidatePath("/", "layout");
    return ok({ message: "Zmiany w profilu zapisane" });
  } catch (error) {
    logError("profile", error);
    return withValues(fail(genericError), values);
  }
}

export async function changePasswordAction(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const identity = await currentIdentity();
  if (!identity) return fail(unauthorizedError);
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword") ?? "",
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));
  if (!(await allowSecurityAction(identity.userId))) return fail(rateLimitedError);
  try {
    const result = await changePassword(identity.userId, identity.sessionId, parsed.data);
    if (!result.ok) return result;
    revalidatePath("/app/settings", "layout");
    return ok({ message: "Hasło zostało zmienione. Inne sesje zostały wylogowane." });
  } catch (error) {
    logError("password", error);
    return fail(genericError);
  }
}

export async function signOutOtherSessionsAction(): Promise<SettingsState> {
  const identity = await currentIdentity();
  if (!identity) return fail(unauthorizedError);
  if (!(await allowSecurityAction(identity.userId))) return fail(rateLimitedError);
  try {
    const removed = await signOutOtherSessions(identity.userId, identity.sessionId);
    revalidatePath("/app/settings", "layout");
    return ok({
      message: removed === 0 ? "Brak innych aktywnych sesji" : "Wylogowano pozostałe sesje",
    });
  } catch (error) {
    logError("sessions", error);
    return fail(genericError);
  }
}

export async function deleteAccountAction(
  _previous: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
  const identity = await currentIdentity();
  if (!identity) return fail(unauthorizedError);
  const parsed = deleteAccountSchema.safeParse({
    confirmEmail: formData.get("confirmEmail"),
    removeGoogleEvents: formData.get("removeGoogleEvents") === "on",
  });
  if (!parsed.success) return fail(validationError, zodFieldErrors(parsed.error.issues));
  if (!(await allowSecurityAction(identity.userId))) return fail(rateLimitedError);
  try {
    const result = await deleteAccount(identity.userId, parsed.data);
    if (!result.ok) return result;
  } catch (error) {
    logError("delete", error);
    return fail(genericError);
  }
  await signOut({ redirectTo: "/login?account=deleted" });
  return ok({ message: "Konto zostało usunięte" });
}
