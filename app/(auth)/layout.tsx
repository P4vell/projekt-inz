import Link from "next/link";
import { type ReactNode } from "react";
import { Brand } from "@/components/ui/brand";
import { Icon } from "@/components/ui/icon";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-start bg-page px-4 py-6 text-text sm:justify-center sm:py-12">
      <Link
        href="/"
        className="mb-6 inline-flex min-h-10 items-center gap-1.5 self-start text-xs text-text-secondary hover:text-text sm:absolute sm:top-6 sm:left-8 sm:mb-0"
      >
        <Icon name="arrow-left" size={16} /> Wróć na stronę główną
      </Link>
      <Brand className="mb-6" />
      <main className="w-full max-w-110 rounded-xl border border-border bg-surface p-6 shadow-xs sm:p-8">
        {children}
      </main>
      <small className="mt-5 text-2xs text-text-muted">Chronimy Twoje dane zgodnie z RODO.</small>
    </div>
  );
}
