import { z } from "zod";
import { getAvatar } from "@/server/services/profile";

const userIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[\w-]+$/);

export async function GET(
  request: Request,
  { params }: { params: Promise<{ userId: string }> },
): Promise<Response> {
  const parsed = userIdSchema.safeParse((await params).userId);
  if (!parsed.success) return new Response(null, { status: 404 });
  try {
    const avatar = await getAvatar(parsed.data);
    if (!avatar) return new Response(null, { status: 404 });
    const versioned = new URL(request.url).searchParams.has("v");
    return new Response(new Uint8Array(avatar.data), {
      headers: {
        "Content-Type": avatar.mimeType,
        "Content-Length": String(avatar.data.length),
        "Cache-Control": versioned
          ? "public, max-age=31536000, immutable"
          : "public, max-age=300, must-revalidate",
        "Last-Modified": avatar.updatedAt.toUTCString(),
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    console.error("[avatar] read failed:", error instanceof Error ? error.message : "unknown");
    return new Response(null, { status: 500 });
  }
}
