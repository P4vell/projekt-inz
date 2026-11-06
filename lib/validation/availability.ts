import { z } from "zod";
import { isValidTimeZone } from "@/lib/time-zones";

export const timeZoneSchema = z
  .string()
  .trim()
  .min(1, "Wybierz strefę czasową")
  .refine(isValidTimeZone, "Nieznana strefa czasowa");

export const minuteRangeSchema = z
  .object({
    start: z.number().int().min(0).max(1439),
    end: z.number().int().min(1).max(1440),
  })
  .refine((range) => range.end > range.start, "Koniec musi być później niż początek");

export const weeklyRuleSchema = z
  .object({ weekday: z.number().int().min(1).max(7) })
  .and(minuteRangeSchema);

function rangesOverlap(ranges: Array<{ start: number; end: number }>): boolean {
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  return sorted.some((range, index) => index > 0 && range.start < (sorted[index - 1]?.end ?? 0));
}

export const weeklyRulesSchema = z
  .array(weeklyRuleSchema)
  .max(70)
  .superRefine((rules, context) => {
    for (let weekday = 1; weekday <= 7; weekday += 1) {
      if (rangesOverlap(rules.filter((rule) => rule.weekday === weekday))) {
        context.addIssue({
          code: "custom",
          message: "Przedziały godzin w jednym dniu nakładają się",
        });
        return;
      }
    }
  });

export const scheduleNameSchema = z
  .string()
  .trim()
  .min(2, "Nazwa musi mieć co najmniej 2 znaki")
  .max(60, "Maksymalnie 60 znaków");

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Nieprawidłowa data");

export const overrideSchema = z
  .object({
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    isUnavailable: z.boolean(),
    ranges: z.array(minuteRangeSchema).max(10),
    label: z.string().trim().max(80).optional(),
  })
  .refine((value) => value.endDate >= value.startDate, {
    path: ["endDate"],
    message: "Data końcowa nie może być wcześniejsza niż początkowa",
  })
  .refine((value) => value.isUnavailable || value.ranges.length > 0, {
    path: ["ranges"],
    message: "Dodaj co najmniej jeden przedział godzin",
  })
  .refine((value) => !rangesOverlap(value.ranges), {
    path: ["ranges"],
    message: "Przedziały godzin nakładają się",
  });

export function parseJsonField(value: FormDataEntryValue | null): unknown {
  if (typeof value !== "string") return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}
