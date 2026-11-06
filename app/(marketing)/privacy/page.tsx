import { type Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { currentUserId } from "@/server/auth/session";

export const metadata: Metadata = { title: "Polityka prywatności" };

export default async function PrivacyPage() {
  const signedIn = Boolean(await currentUserId());
  return (
    <LegalPage title="Polityka prywatności" updated="6 listopada 2026" signedIn={signedIn}>
      <section>
        <h2>Jakie dane przetwarzamy</h2>
        <ul>
          <li>Dane konta: imię i nazwisko, adres e-mail, zdjęcie profilowe, strefa czasowa.</li>
          <li>
            Dane rezerwacji: imię, e-mail i strefa czasowa uczestnika, odpowiedzi na pytania
            organizatora oraz termin spotkania.
          </li>
          <li>
            Dane z Google Calendar (po połączeniu): lista kalendarzy, zajętość oraz wydarzenia
            potrzebne do wykrywania konfliktów i tworzenia spotkań.
          </li>
          <li>Dane techniczne sesji: data logowania i typ przeglądarki.</li>
        </ul>
      </section>
      <section>
        <h2>W jakim celu</h2>
        <p>
          Dane wykorzystujemy wyłącznie do świadczenia usługi: udostępniania strony rezerwacji,
          zapobiegania podwójnym rezerwacjom, synchronizacji z kalendarzem, wysyłania powiadomień o
          spotkaniach i proponowania lepszych terminów. Nie sprzedajemy danych i nie używamy ich do
          reklam.
        </p>
      </section>
      <section>
        <h2>Bezpieczeństwo</h2>
        <p>
          Tokeny dostępu Google przechowujemy w postaci zaszyfrowanej, hasła jako skróty scrypt, a
          linki jednorazowe jako skróty kryptograficzne. Dane uczestników widzi wyłącznie
          organizator spotkania.
        </p>
      </section>
      <section>
        <h2>Twoje prawa</h2>
        <p>
          W ustawieniach konta możesz w każdej chwili poprawić swoje dane, odłączyć Google Calendar
          lub usunąć konto wraz ze wszystkimi danymi. Uczestnik może przełożyć lub anulować
          spotkanie z linku w wiadomości e-mail.
        </p>
      </section>
    </LegalPage>
  );
}
