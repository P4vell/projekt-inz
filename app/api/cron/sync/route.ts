import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { runScheduledMaintenance } from "@/server/services/maintenance";

export const maxDuration = 300;

function authorized(request: Request): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = Buffer.from(`Bearer ${env().CRON_SECRET}`);
  const received = Buffer.from(header);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  try {
    const report = await runScheduledMaintenance();
    return Response.json({ ok: true, data: report });
  } catch (error) {
    console.error("[cron] maintenance failed:", error instanceof Error ? error.message : "unknown");
    return Response.json({ ok: false, error: "internal_error" }, { status: 500 });
  }
}
