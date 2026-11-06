import { z } from "zod";

export const reservedSlugs = new Set([
  "app",
  "api",
  "login",
  "register",
  "logout",
  "onboarding",
  "booking",
  "forgot-password",
  "reset-password",
  "privacy",
  "terms",
  "settings",
  "admin",
  "help",
  "support",
  "static",
  "assets",
  "public",
  "slotly",
  "icon",
  "favicon",
  "robots",
  "sitemap",
  "_next",
]);

const polishMap: Record<string, string> = {
  ą: "a",
  ć: "c",
  ę: "e",
  ł: "l",
  ń: "n",
  ó: "o",
  ś: "s",
  ź: "z",
  ż: "z",
};

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (char) => polishMap[char] ?? char)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

const slugPattern = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Adres musi mieć co najmniej 3 znaki")
  .max(40, "Adres może mieć maksymalnie 40 znaków")
  .regex(slugPattern, "Użyj małych liter, cyfr i myślników (bez myślnika na początku i końcu)")
  .refine((value) => !value.includes("--"), "Adres nie może zawierać podwójnych myślników");

export const profileSlugSchema = slugSchema.refine(
  (value) => !reservedSlugs.has(value),
  "Ten adres jest zarezerwowany",
);
