"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatTime, isoDateInZone } from "@/lib/format";
import { BookingDialog, type BookingDraft, type EventTypeOption } from "./booking-dialog";

export function emptyDraft(
  start: Date,
  timeZone: string,
  eventTypes: EventTypeOption[],
): BookingDraft {
  const first = eventTypes[0];
  return {
    id: null,
    title: "",
    eventTypeId: null,
    date: isoDateInZone(start, timeZone),
    time: formatTime(start, timeZone),
    durationMinutes: first?.durationMinutes ?? 30,
    inviteeName: "",
    inviteeEmail: "",
    locationKind: "google_meet",
    locationValue: "",
    hostNotes: "",
  };
}

export function nextFullHour(): Date {
  const date = new Date();
  date.setMinutes(0, 0, 0);
  date.setHours(date.getHours() + 1);
  return date;
}

export function NewBookingButton({
  eventTypes,
  timeZone,
  label = "Nowe spotkanie",
}: {
  eventTypes: EventTypeOption[];
  timeZone: string;
  label?: string;
}) {
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  return (
    <>
      <Button
        icon="plus"
        onClick={() => setDraft(emptyDraft(nextFullHour(), timeZone, eventTypes))}
      >
        {label}
      </Button>
      {draft && (
        <BookingDialog
          open
          onClose={() => setDraft(null)}
          initial={draft}
          eventTypes={eventTypes}
          timeZone={timeZone}
        />
      )}
    </>
  );
}
