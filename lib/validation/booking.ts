import { z } from "zod";
import { emailSchema, nameSchema } from "./auth";
import { timeZoneSchema } from "./availability";

export const bookingStartSchema = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value));

export const inviteeSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  timeZone: timeZoneSchema,
  start: bookingStartSchema,
  notes: z.string().trim().max(1000, "Maksymalnie 1000 znaków").optional().default(""),
});

export const cancelReasonSchema = z
  .string()
  .trim()
  .max(500, "Maksymalnie 500 znaków")
  .optional()
  .default("");

export type QuestionForValidation = {
  id: string;
  label: string;
  kind: "text" | "textarea" | "select";
  required: boolean;
  options: string[];
};

export function validateAnswers(
  questions: readonly QuestionForValidation[],
  raw: Record<string, unknown>,
):
  | { ok: true; answers: Array<{ question: QuestionForValidation; answer: string }> }
  | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const answers: Array<{ question: QuestionForValidation; answer: string }> = [];
  for (const question of questions) {
    const value = typeof raw[question.id] === "string" ? (raw[question.id] as string).trim() : "";
    const key = `answer.${question.id}`;
    const maxLength = question.kind === "textarea" ? 2000 : 300;
    if (!value) {
      if (question.required) errors[key] = "To pole jest wymagane";
      continue;
    }
    if (value.length > maxLength) {
      errors[key] = `Maksymalnie ${maxLength} znaków`;
      continue;
    }
    if (question.kind === "select" && !question.options.includes(value)) {
      errors[key] = "Wybierz jedną z opcji";
      continue;
    }
    answers.push({ question, answer: value });
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, answers };
}
