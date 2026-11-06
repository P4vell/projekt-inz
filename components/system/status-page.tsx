import Link from "next/link";
import { type ReactNode } from "react";
import { Brand } from "@/components/ui/brand";
import { Icon, type IconName } from "@/components/ui/icon";

export function StatusPage({
  code,
  icon,
  title,
  description,
  actions,
}: {
  code?: string;
  icon: IconName;
  title: string;
  description: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center bg-page px-4 py-8 text-text sm:py-12">
      <Link href="/" aria-label="Slotly — strona główna" className="mb-auto">
        <Brand />
      </Link>
      <main className="my-12 flex max-w-130 flex-col items-center text-center">
        <div className="mb-6 grid size-16 place-items-center rounded-xl bg-primary-50 text-primary-600">
          <Icon name={icon} size={28} />
        </div>
        {code && (
          <p className="mb-2 text-xs font-semibold tracking-[0.06em] text-primary-600 uppercase">
            Błąd {code}
          </p>
        )}
        <h1 className="mb-3 text-2xl font-semibold tracking-[-0.015em] sm:text-3xl">{title}</h1>
        <div className="mb-8 text-base leading-6 text-text-secondary">{description}</div>
        <div className="flex flex-wrap justify-center gap-3">{actions}</div>
      </main>
      <small className="mt-auto text-2xs text-text-muted">© Slotly</small>
    </div>
  );
}
