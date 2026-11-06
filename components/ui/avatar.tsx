import { cn } from "@/lib/cn";

const sizeClasses = {
  xs: "size-6 text-2xs",
  s: "size-8 text-2xs",
  m: "size-9 text-xs",
  l: "size-16 text-lg",
} as const;

const toneClasses = {
  primary: "bg-primary-100 text-primary-700",
  peach: "bg-warning-bg text-warning",
  success: "bg-success-bg text-success",
  muted: "bg-subtle text-text-secondary",
} as const;

export type AvatarTone = keyof typeof toneClasses;

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}

export function toneForName(name: string): AvatarTone {
  const tones: AvatarTone[] = ["primary", "peach", "success", "muted"];
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return tones[hash % tones.length] ?? "primary";
}

export function Avatar({
  name,
  src,
  size = "m",
  tone = "primary",
  ring,
  className,
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof sizeClasses;
  tone?: AvatarTone;
  ring?: boolean;
  className?: string;
}) {
  const classes = cn(
    "grid shrink-0 place-items-center overflow-hidden rounded-full font-bold",
    sizeClasses[size],
    toneClasses[tone],
    ring && "shadow-[0_0_0_4px_var(--color-surface),0_0_0_5px_var(--color-primary-200)]",
    className,
  );
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" className={cn(classes, "object-cover")} />
    );
  }
  return (
    <span className={classes} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
