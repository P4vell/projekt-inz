import { z } from "zod";
import { timeOfDayWindows, type TimeOfDay } from "@/lib/scheduling/time-of-day";

export const windowWeights = [0, 0.5, 1] as const;
export const bufferOptions = [0, 5, 10, 15, 30, 45, 60] as const;
export const focusLengthOptions = [60, 90, 120, 180, 240] as const;

const timesOfDay = Object.keys(timeOfDayWindows) as [TimeOfDay, ...TimeOfDay[]];

export const smartPreferencesSchema = z
  .object({
    windows: z.record(z.enum(timesOfDay), z.union([z.literal(0), z.literal(0.5), z.literal(1)])),
    maxMeetingsPerDay: z.number().int().min(1, "Minimum 1").max(12, "Maksymalnie 12"),
    minBufferMinutes: z
      .number()
      .int()
      .refine((value) => (bufferOptions as readonly number[]).includes(value), "Wybierz przerwę"),
    groupMeetings: z.boolean(),
    protectFocusBlocks: z.boolean(),
    focusMinMinutes: z
      .number()
      .int()
      .refine(
        (value) => (focusLengthOptions as readonly number[]).includes(value),
        "Wybierz długość",
      ),
    focusPreferredStartMinute: z.number().int().min(0).max(1439),
    focusPreferredEndMinute: z.number().int().min(1).max(1440),
    avoidWeekdays: z
      .array(z.number().int().min(1).max(7))
      .max(6, "Zostaw przynajmniej jeden dzień")
      .transform((days) => [...new Set(days)].sort()),
  })
  .superRefine((value, context) => {
    if (value.focusPreferredEndMinute <= value.focusPreferredStartMinute) {
      context.addIssue({
        code: "custom",
        path: ["focusPreferredEndMinute"],
        message: "Koniec musi być po początku",
      });
    }
    if (Object.values(value.windows).every((weight) => weight === 0)) {
      context.addIssue({
        code: "custom",
        path: ["windows"],
        message: "Wybierz przynajmniej jedną porę dnia",
      });
    }
  })
  .transform(({ windows, ...rest }) => ({
    ...rest,
    preferredWindows: timesOfDay
      .filter((time) => (windows[time] ?? 0) > 0)
      .map((time) => ({ ...timeOfDayWindows[time], weight: windows[time] ?? 0 })),
  }));

export type SmartPreferencesInput = z.input<typeof smartPreferencesSchema>;

export const recommendationPayloadSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("focus_block"),
    date: z.string(),
    start: z.iso.datetime(),
    end: z.iso.datetime(),
  }),
  z.object({
    type: z.literal("add_buffer"),
    eventTypeIds: z.array(z.uuid()).min(1),
    bufferMinutes: z.number().int().min(0).max(240),
  }),
  z.object({
    type: z.literal("limit_day"),
    eventTypeIds: z.array(z.uuid()).min(1),
    maxPerDay: z.number().int().min(1).max(50),
    date: z.string(),
  }),
  z.object({
    type: z.literal("reschedule_meeting"),
    bookingId: z.uuid(),
    from: z.iso.datetime(),
    to: z.iso.datetime(),
    createdBy: z.enum(["host", "invitee"]),
  }),
]);
