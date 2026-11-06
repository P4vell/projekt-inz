import Link from "next/link";
import { Brand } from "@/components/ui/brand";
import { ButtonLink } from "@/components/ui/button";

const sections = [
  { href: "/#funkcje", label: "Funkcje" },
  { href: "/#jak-to-dziala", label: "Jak to działa" },
  { href: "/#dla-kogo", label: "Dla kogo" },
  { href: "/#faq", label: "FAQ" },
];

export function PublicHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="mx-auto flex h-16 max-w-300 items-center justify-between px-4 sm:h-18 sm:px-6">
      <Brand />
      <nav aria-label="Sekcje strony" className="hidden items-center gap-2 md:flex">
        {sections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="inline-flex min-h-10 items-center px-3 text-sm text-text-secondary hover:text-text"
          >
            {section.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-2">
        {signedIn ? (
          <ButtonLink href="/app" size="m">
            Przejdź do aplikacji
          </ButtonLink>
        ) : (
          <>
            <ButtonLink href="/login" variant="ghost" className="hidden sm:inline-flex">
              Zaloguj się
            </ButtonLink>
            <ButtonLink href="/register" className="min-h-9 text-2xs sm:min-h-10 sm:text-base">
              Wypróbuj bezpłatnie
            </ButtonLink>
          </>
        )}
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex min-h-30 max-w-300 flex-col items-center justify-between gap-4 px-4 py-8 text-center text-2xs text-text-muted sm:flex-row sm:px-6 sm:py-6 sm:text-left">
        <Brand />
        <span>© {new Date().getFullYear()} Slotly. Wszystkie prawa zastrzeżone.</span>
        <nav aria-label="Informacje prawne" className="flex flex-wrap justify-center">
          <Link href="/privacy" className="inline-flex min-h-10 items-center px-3 hover:text-text">
            Polityka prywatności
          </Link>
          <Link href="/terms" className="inline-flex min-h-10 items-center px-3 hover:text-text">
            Regulamin
          </Link>
        </nav>
      </div>
    </footer>
  );
}
