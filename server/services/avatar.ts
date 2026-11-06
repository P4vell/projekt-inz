import "server-only";
import { fail, ok, type Result } from "@/lib/result";

export const maxAvatarBytes = 256 * 1024;

const signatures: Array<{ mimeType: string; matches: (bytes: Buffer) => boolean }> = [
  {
    mimeType: "image/jpeg",
    matches: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  {
    mimeType: "image/png",
    matches: (bytes) =>
      bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    mimeType: "image/webp",
    matches: (bytes) =>
      bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
      bytes.subarray(8, 12).toString("ascii") === "WEBP",
  },
];

export async function readAvatar(
  entry: FormDataEntryValue | null,
): Promise<Result<{ data: Buffer; mimeType: string } | null>> {
  if (!entry || typeof entry === "string" || entry.size === 0) return ok(null);
  if (entry.size > maxAvatarBytes) return fail("Zdjęcie może mieć maksymalnie 256 KB.");
  const data = Buffer.from(await entry.arrayBuffer());
  const signature = signatures.find((candidate) => candidate.matches(data));
  if (!signature) return fail("Obsługujemy zdjęcia JPG, PNG i WebP.");
  return ok({ data, mimeType: signature.mimeType });
}
