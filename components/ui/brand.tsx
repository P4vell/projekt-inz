import Link from "next/link";
import { cn } from "@/lib/cn";
import { Icon } from "./icon";

export function BrandMark({ size = "m" }: { size?: "s" | "m" }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center bg-primary-600 text-white shadow-[0_5px_12px_color-mix(in_srgb,var(--color-primary-600)_22%,transparent)]",
        size === "m" ? "size-8.5 rounded-lg" : "size-7.5 rounded-md",
      )}
    >
      <Icon name="calendar" size={size === "m" ? 20 : 18} />
    </span>
  );
}

export function Brand({
  href = "/",
  hideLabel,
  className,
}: {
  href?: string;
  hideLabel?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-3 text-lg font-bold tracking-[-0.02em] text-text",
        className,
      )}
      aria-label="Slotly — strona główna"
    >
      <BrandMark />
      {!hideLabel && <span>Slotly</span>}
    </Link>
  );
}
