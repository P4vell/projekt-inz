import { z } from "zod";
import { nameSchema } from "./auth";
import { timeZoneSchema } from "./availability";
import { profileSlugSchema } from "./slug";

export const profileStepSchema = z.object({
  name: nameSchema,
  slug: profileSlugSchema,
});

const hourGroupSchema = z.object({
  enabled: z.boolean(),
  start: z.number().int().min(0).max(1439),
  end: z.number().int().min(1).max(1440),
});

export const hoursStepSchema = z
  .object({
    timeZone: timeZoneSchema,
    weekdays: hourGroupSchema,
    friday: hourGroupSchema,
    weekend: hourGroupSchema,
  })
  .superRefine((value, context) => {
    for (const key of ["weekdays", "friday", "weekend"] as const) {
      const group = value[key];
      if (group.enabled && group.end <= group.start) {
        context.addIssue({
          code: "custom",
          path: [key],
          message: "Koniec musi być później niż początek",
        });
      }
    }
  });

export const timeOfDaySchema = z.enum(["morning", "afternoon", "evening"]);

export const preferencesStepSchema = z.object({
  timesOfDay: z.array(timeOfDaySchema).min(1, "Wybierz co najmniej jedną porę dnia"),
  maxMeetingsPerDay: z.coerce.number().int().min(1).max(12),
  minBufferMinutes: z.coerce
    .number()
    .int()
    .refine((value) => [0, 5, 10, 15, 30].includes(value)),
  protectFocusBlocks: z.enum(["on", "off"]).transform((value) => value === "on"),
});
