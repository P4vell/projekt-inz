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
      description="Link mógł wygasnąć, zostać zmieniony albo zawierać literówkę. Sprawdź adres lub przejdź do Slotly."
      actions={
        <ButtonLink href="/" icon="arrow" iconPosition="end">
          Przejdź do Slotly
        </ButtonLink>
      }
    />
  );
}
