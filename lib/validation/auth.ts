import { z } from "zod";
import { passwordSchema } from "./password";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Podaj poprawny adres e-mail").max(254));

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Podaj imię i nazwisko (min. 2 znaki)")
  .max(80, "Maksymalnie 80 znaków");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Podaj hasło").max(128),
});

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  terms: z.literal("on", { error: "Zaakceptuj Regulamin i Politykę prywatności" }),
});

export const passwordResetRequestSchema = z.object({ email: emailSchema });

export const passwordResetSchema = z
  .object({
    token: z.string().min(20).max(200),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Hasła nie są identyczne",
  });

export function safeCallbackUrl(value: unknown): string {
  if (typeof value !== "string" || !/^\/(?![/\\])/.test(value)) return "/app";
  return value;
}
