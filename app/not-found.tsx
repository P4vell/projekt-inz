import { type Metadata } from "next";
import { StatusPage } from "@/components/system/status-page";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Nie znaleziono strony" };

export default function NotFound() {
  return (
    <StatusPage
      code="404"
      icon="search"
      title="Nie znaleźliśmy tej strony"
      description="Link mógł wygasnąć, zostać zmieniony albo zawierać literówkę. Sprawdź adres lub wróć na stronę główną."
      actions={
        <>
          <ButtonLink href="/" variant="secondary">
            Strona główna
          </ButtonLink>
          <ButtonLink href="/app" icon="arrow" iconPosition="end">
            Przejdź do aplikacji
          </ButtonLink>
        </>
      }
    />
  );
}
