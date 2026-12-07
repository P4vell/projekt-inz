import type { BadgeTone } from "@/components/ui/badge";

export type BookingStatus = "confirmed" | "pending" | "cancelled" | "declined";

export const statusMeta: Record<BookingStatus, { label: string; tone: BadgeTone }> = {
  confirmed: { label: "Potwierdzone", tone: "success" },
  pending: { label: "Oczekujące", tone: "pending" },
  cancelled: { label: "Anulowane", tone: "muted" },
  declined: { label: "Odrzucone", tone: "error" },
};
