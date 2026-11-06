import { type Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { currentUserId } from "@/server/auth/session";

export const metadata: Metadata = { title: "Regulamin" };

export default async function TermsPage() {
  const signedIn = Boolean(await currentUserId());
  return (
    <LegalPage title="Regulamin" updated="6 listopada 2026" signedIn={signedIn}>
      <section>
        <h2>Usługa</h2>
        <p>
          Slotly umożliwia udostępnianie strony rezerwacji, przyjmowanie spotkań i synchronizację z
          Google Calendar. Korzystanie z usługi wymaga konta i akceptacji niniejszego regulaminu.
        </p>
      </section>
      <section>
        <h2>Konto</h2>
        <ul>
          <li>Odpowiadasz za poufność hasła i działania wykonywane na Twoim koncie.</li>
          <li>Publiczny adres strony rezerwacji musi być unikalny i nie może wprowadzać w błąd.</li>
          <li>Możesz usunąć konto w dowolnym momencie w ustawieniach.</li>
        </ul>
      </section>
      <section>
        <h2>Rezerwacje</h2>
        <p>
          Organizator odpowiada za treść typów wydarzeń i kontakt z uczestnikami. Slotly dokłada
          starań, aby zapobiegać konfliktom terminów, ale dostępność zależy od poprawności danych w
          połączonych kalendarzach.
        </p>
      </section>
      <section>
        <h2>Niedozwolone użycie</h2>
        <p>
          Zabronione jest wykorzystywanie Slotly do wysyłania spamu, zbierania danych osób trzecich
          bez podstawy prawnej oraz prób obejścia zabezpieczeń usługi.
        </p>
      </section>
    </LegalPage>
  );
}
