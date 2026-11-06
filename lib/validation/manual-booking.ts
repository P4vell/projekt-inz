import { z } from "zod";
import { locationKinds } from "@/lib/event-types";
import { isIsoDate } from "@/lib/format";
import { timeToMinutes } from "@/lib/time";
import { emailSchema, nameSchema } from "./auth";
import { locationIssue } from "./event-type";

export const isoDateSchema = z.string().refine(isIsoDate, "Podaj poprawną datę");

export const timeOfDaySchema = z.string().transform((value, context) => {
  const minutes = timeToMinutes(value);
  if (minutes === null || minutes >= 24 * 60) {
    context.addIssue({ code: "custom", message: "Podaj godzinę w formacie GG:MM" });
    return z.NEVER;
  }
  return minutes;
});

export const durationSchema = z
  .number()
  .int()
  .min(5, "Minimalny czas to 5 minut")
  .max(12 * 60, "Maksymalny czas to 12 godzin");

export const manualBookingSchema = z
  .object({
    id: z.uuid().nullable(),
    title: z.string().trim().min(2, "Podaj tytuł (min. 2 znaki)").max(120),
    eventTypeId: z.uuid().nullable(),
    date: isoDateSchema,
    time: timeOfDaySchema,
    durationMinutes: durationSchema,
    inviteeName: nameSchema,
    inviteeEmail: emailSchema,
    locationKind: z.enum(locationKinds),
    locationValue: z.string().trim().max(300),
    hostNotes: z.string().trim().max(2000, "Maksymalnie 2000 znaków"),
    notifyInvitee: z.boolean(),
    acknowledgeConflicts: z.boolean(),
  })
  .superRefine((value, context) => {
    const message = locationIssue(value.locationKind, value.locationValue);
    if (message) context.addIssue({ code: "custom", path: ["locationValue"], message });
  })
  .transform((value) => ({
    ...value,
    locationValue: value.locationKind === "google_meet" ? null : value.locationValue,
    hostNotes: value.hostNotes || null,
  }));

export type ManualBookingInput = z.output<typeof manualBookingSchema>;

export const conflictCheckSchema = z.object({
  date: isoDateSchema,
  time: timeOfDaySchema,
  durationMinutes: durationSchema,
  bookingId: z.uuid().nullable(),
  eventTypeId: z.uuid().nullable(),
});

export type ConflictView = {
  kind: "overlap" | "buffer";
  source: "booking" | "google" | "focus";
  title: string | null;
  start: string;
  end: string;
};

export const bookingTabs = ["upcoming", "pending", "past", "cancelled"] as const;
export type BookingTab = (typeof bookingTabs)[number];

export const bookingListQuerySchema = z.object({
  tab: z.enum(bookingTabs).catch("upcoming"),
  q: z
    .string()
    .trim()
    .max(80)
    .catch("")
    .transform((value) => value || null),
  eventType: z.uuid().nullable().catch(null),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});
