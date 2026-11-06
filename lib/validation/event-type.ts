import { z } from "zod";
import { eventTypeColors, locationKinds, type LocationKind } from "@/lib/event-types";
import { slugSchema } from "./slug";

export function locationIssue(kind: LocationKind, value: string): string | null {
  if (kind === "phone" && !/^\+?[\d\s()-]{6,20}$/.test(value)) {
    return "Podaj poprawny numer telefonu";
  }
  if (kind === "in_person" && value.length < 3) return "Podaj adres spotkania";
  if (kind === "custom_url" && !z.url({ protocol: /^https$/ }).safeParse(value).success) {
    return "Podaj adres zaczynający się od https://";
  }
  return null;
}

const optionalInt = (min: number, max: number, message: string) =>
  z.number().int().min(min, message).max(max, message).nullable();

export const questionSchema = z
  .object({
    id: z.uuid().optional(),
    label: z.string().trim().min(1, "Podaj treść pytania").max(120, "Maksymalnie 120 znaków"),
    kind: z.enum(["text", "textarea", "select"]),
    required: z.boolean(),
    options: z.array(z.string().trim().min(1).max(80)).max(20),
  })
  .refine((question) => question.kind !== "select" || question.options.length >= 2, {
    path: ["options"],
    message: "Lista wyboru musi mieć co najmniej 2 opcje",
  });

export const eventTypeSchema = z
  .object({
    name: z.string().trim().min(2, "Nazwa musi mieć co najmniej 2 znaki").max(80),
    slug: slugSchema,
    description: z.string().trim().max(1000, "Maksymalnie 1000 znaków"),
    durationMinutes: z
      .number()
      .int()
      .min(5, "Minimalny czas to 5 minut")
      .max(480, "Maksymalny czas to 8 godzin"),
    color: z.enum(eventTypeColors),
    locationKind: z.enum(locationKinds),
    locationValue: z.string().trim().max(300),
    scheduleId: z.uuid().nullable(),
    minimumNoticeMinutes: z
      .number()
      .int()
      .min(0)
      .max(30 * 24 * 60, "Maksymalnie 30 dni"),
    bookingWindowDays: z
      .number()
      .int()
      .min(1, "Co najmniej 1 dzień")
      .max(365, "Maksymalnie 365 dni"),
    bufferBeforeMinutes: z.number().int().min(0).max(120, "Maksymalnie 120 minut"),
    bufferAfterMinutes: z.number().int().min(0).max(120, "Maksymalnie 120 minut"),
    maxBookingsPerDay: optionalInt(1, 50, "Podaj liczbę od 1 do 50"),
    slotIntervalMinutes: optionalInt(5, 240, "Podaj wartość od 5 do 240 minut"),
    requiresConfirmation: z.boolean(),
    isActive: z.boolean(),
    questions: z.array(questionSchema).max(10, "Maksymalnie 10 pytań"),
  })
  .superRefine((value, context) => {
    const message = locationIssue(value.locationKind, value.locationValue);
    if (message) context.addIssue({ code: "custom", path: ["locationValue"], message });
  })
  .transform((value) => ({
    ...value,
    description: value.description || null,
    locationValue: value.locationKind === "google_meet" ? null : value.locationValue,
    questions: value.questions.map((question) => ({
      ...question,
      options: question.kind === "select" ? question.options : [],
    })),
  }));

export type EventTypeInput = z.output<typeof eventTypeSchema>;
