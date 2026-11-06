import { z } from "zod";
import { emailSchema, nameSchema } from "./auth";
import { timeZoneSchema } from "./availability";
import { passwordSchema } from "./password";
import { profileSlugSchema } from "./slug";

export const settingsTabs = ["profile", "account", "security", "danger"] as const;
export type SettingsTab = (typeof settingsTabs)[number];

export const profileSettingsSchema = z.object({
  name: nameSchema,
  slug: profileSlugSchema,
  bio: z
    .string()
    .trim()
    .max(300, "Opis może mieć maksymalnie 300 znaków")
    .transform((value) => (value.length === 0 ? null : value)),
  timeZone: timeZoneSchema,
});

export type ProfileSettingsInput = z.infer<typeof profileSettingsSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().max(128),
    password: passwordSchema,
    confirmPassword: z.string().max(128),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Hasła nie są takie same",
  });

export const deleteAccountSchema = z.object({
  confirmEmail: emailSchema,
  removeGoogleEvents: z.boolean(),
});
