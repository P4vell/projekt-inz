import "server-only";
import { z } from "zod";

const optionalString = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .optional();

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    APP_URL: z.url().transform((value) => value.replace(/\/$/, "")),
    AUTH_SECRET: z.string().min(32, "AUTH_SECRET musi mieć co najmniej 32 znaki"),
    AUTH_GOOGLE_ID: optionalString,
    AUTH_GOOGLE_SECRET: optionalString,
    TOKEN_ENCRYPTION_KEY: z
      .string()
      .refine(
        (value) => Buffer.from(value, "base64").length === 32,
        "TOKEN_ENCRYPTION_KEY musi być 32-bajtowym kluczem w base64",
      ),
    CRON_SECRET: z.string().min(16, "CRON_SECRET musi mieć co najmniej 16 znaków"),
    RESEND_API_KEY: optionalString,
    EMAIL_FROM: optionalString,
  })
  .refine(
    (value) => Boolean(value.AUTH_GOOGLE_ID) === Boolean(value.AUTH_GOOGLE_SECRET),
    "AUTH_GOOGLE_ID i AUTH_GOOGLE_SECRET muszą być ustawione razem",
  );

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

export function env(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("\n");
    throw new Error(`Nieprawidłowa konfiguracja środowiska:\n${issues}`);
  }
  cached = parsed.data;
  return cached;
}

export function isGoogleConfigured(): boolean {
  const { AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET } = env();
  return Boolean(AUTH_GOOGLE_ID && AUTH_GOOGLE_SECRET);
}
