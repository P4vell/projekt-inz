import { rateLimitByClient } from "@/server/rate-limit";
import { bookingIcs } from "@/server/services/booking/notify";
import { getBookingSummary, notificationHost } from "@/server/services/booking/public";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    if (!(await rateLimitByClient("publicRead"))) {
      return new Response("Zbyt wiele zapytań.", { status: 429 });
    }
    const { token } = await params;
    const summary = await getBookingSummary(token);
    if (!summary) return new Response("Nie znaleziono.", { status: 404 });
    const host = await notificationHost(summary.booking.hostId);
    if (!host) return new Response("Nie znaleziono.", { status: 404 });
    const cancelled = ["cancelled", "declined"].includes(summary.booking.status);
    const body = bookingIcs(summary.booking, host, { method: cancelled ? "CANCEL" : "PUBLISH" });
    return new Response(body, {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'attachment; filename="spotkanie.ics"',
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (error) {
    console.error("[booking] ics failed:", error instanceof Error ? error.message : "unknown");
    return new Response("Coś poszło nie tak.", { status: 500 });
  }
}
