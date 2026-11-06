import { type ReactNode } from "react";
import { PublicFooter, PublicHeader } from "./public-header";

export function LegalPage({
  title,
  updated,
  signedIn,
  children,
}: {
  title: string;
  updated: string;
  signedIn: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-surface text-text">
      <PublicHeader signedIn={signedIn} />
      <main className="mx-auto max-w-180 px-5 py-12 sm:py-16">
        <h1 className="mb-2 text-3xl font-semibold tracking-[-0.015em]">{title}</h1>
        <p className="mb-10 text-xs text-text-muted">Ostatnia aktualizacja: {updated}</p>
        <div className="grid gap-8 text-base leading-7 text-text-secondary [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-text [&_li]:ml-5 [&_li]:list-disc [&_ul]:grid [&_ul]:gap-1">
          {children}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
