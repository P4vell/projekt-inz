import { type ReactNode } from "react";
import { Brand } from "@/components/ui/brand";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-start bg-page px-4 py-6 text-text sm:justify-center sm:py-12">
      <Brand className="mb-6" />
      <main className="w-full max-w-110 rounded-xl border border-border bg-surface p-6 shadow-xs sm:p-8">
        {children}
      </main>
      <small className="mt-5 text-2xs text-text-muted">Chronimy Twoje dane zgodnie z RODO.</small>
    </div>
  );
}
