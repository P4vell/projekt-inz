import Link from "next/link";
import { Brand } from "@/components/ui/brand";
import { ButtonLink } from "@/components/ui/button";

export function PublicHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="mx-auto flex h-16 max-w-300 items-center justify-between px-4 sm:h-18 sm:px-6">
      <Brand />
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
              Załóż konto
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
