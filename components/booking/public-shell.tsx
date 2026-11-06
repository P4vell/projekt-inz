import Link from "next/link";
import { type ReactNode } from "react";
import { Brand } from "@/components/ui/brand";
import { cn } from "@/lib/cn";

export function PublicShell({
  children,
  headerAction,
}: {
  children: ReactNode;
  headerAction?: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-page text-text">
      <header className="flex h-16 items-center justify-between border-b border-border bg-surface px-4 sm:h-18 sm:px-[max(24px,calc((100vw-1200px)/2))]">
        <Brand />
        {headerAction}
      </header>
      <main id="main" className="pb-6">
        {children}
      </main>
      <footer className="mx-auto flex max-w-275 justify-between gap-4 px-4 pb-8 text-2xs text-text-muted">
        <span>
          Obsługiwane przez <strong className="text-text-secondary">Slotly</strong>
        </span>
        <Link href="/privacy" className="hover:text-text-secondary hover:underline">
          Polityka prywatności
        </Link>
      </footer>
    </div>
  );
}

export function BookingCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "mx-auto mt-3 grid w-[calc(100%-24px)] overflow-hidden rounded-xl border border-border bg-surface shadow-md sm:mt-6 md:max-w-160 lg:mt-12 lg:min-h-155 lg:w-[min(1100px,calc(100%-32px))] lg:max-w-none lg:grid-cols-[38%_62%]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function StepLabel({ children }: { children: ReactNode }) {
  return (
    <span className="text-2xs font-bold tracking-[0.06em] text-primary-600 uppercase">
      {children}
    </span>
  );
}
