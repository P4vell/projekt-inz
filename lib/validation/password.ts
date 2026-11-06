import { z } from "zod";

export const passwordRules = [
  { id: "length", label: "Co najmniej 8 znaków", test: (value: string) => value.length >= 8 },
  { id: "lower", label: "Mała litera", test: (value: string) => /\p{Ll}/u.test(value) },
  { id: "upper", label: "Wielka litera", test: (value: string) => /\p{Lu}/u.test(value) },
  { id: "digit", label: "Cyfra", test: (value: string) => /\d/.test(value) },
] as const;

export type PasswordStrength = { score: 0 | 1 | 2 | 3 | 4; label: string; satisfied: string[] };

export function passwordStrength(value: string): PasswordStrength {
  const satisfied = passwordRules.filter((rule) => rule.test(value)).map((rule) => rule.id);
  const bonus = value.length >= 12 || /[^\p{L}\d]/u.test(value) ? 1 : 0;
  const raw = satisfied.length === passwordRules.length ? 3 + bonus : Math.min(satisfied.length, 2);
  const score = (value.length === 0 ? 0 : Math.max(1, raw)) as PasswordStrength["score"];
  const labels = ["", "Słabe hasło", "Przeciętne hasło", "Dobre hasło", "Silne hasło"];
  return { score, label: labels[score] ?? "", satisfied };
}

export const passwordSchema = z
  .string()
  .max(128, "Hasło może mieć maksymalnie 128 znaków")
  .superRefine((value, context) => {
    const missing = passwordRules.filter((rule) => !rule.test(value));
    if (missing.length > 0) {
      context.addIssue({
        code: "custom",
        message: `Hasło musi zawierać: ${missing.map((rule) => rule.label.toLowerCase()).join(", ")}`,
      });
    }
  });
