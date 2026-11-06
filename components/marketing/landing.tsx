import { ButtonLink } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/cn";

const shotDays = ["Pon.", "Wt.", "Śr.", "Czw.", "Pt."];

const features: Array<{ icon: IconName; title: string; text: string; smart?: boolean }> = [
  {
    icon: "google",
    title: "Integracja z Google Calendar",
    text: "Dwukierunkowa synchronizacja automatycznie blokuje zajęte terminy.",
  },
  {
    icon: "alert",
    title: "Brak konfliktów",
    text: "Slotly sprawdza wszystkie kalendarze, zanim potwierdzi rezerwację.",
  },
  {
    icon: "sparkles",
    title: "Inteligentne sugestie",
    text: "Algorytm wybiera terminy, które chronią Twój czas skupienia.",
    smart: true,
  },
];

const steps: Array<{ number: string; icon: IconName; title: string; text: string }> = [
  {
    number: "01",
    icon: "google",
    title: "Połącz kalendarz",
    text: "Bezpiecznie połącz konto Google i wybierz kalendarze.",
  },
  {
    number: "02",
    icon: "clock",
    title: "Ustaw dostępność",
    text: "Określ godziny pracy, bufory i preferencje spotkań.",
  },
  {
    number: "03",
    icon: "link",
    title: "Udostępnij link",
    text: "Klienci wybierają termin, a wydarzenie trafia do kalendarza.",
  },
];

const audiences = ["Freelancerzy", "Korepetytorzy", "Konsultanci", "Małe firmy", "Zespoły"];

const faq = [
  {
    question: "Czy Slotly działa z Google Calendar?",
    answer: "Tak. Synchronizacja jest dwukierunkowa i działa automatycznie w tle.",
  },
  {
    question: "Czy zaproszone osoby muszą mieć konto?",
    answer: "Nie. Rezerwacja odbywa się przez publiczny link, bez logowania.",
  },
  {
    question: "Jak działają inteligentne sugestie?",
    answer:
      "Analizujemy obciążenie, bufory i czas skupienia, aby wskazać termin, który najmniej zakłóci Twój dzień.",
  },
  {
    question: "Czy mogę usunąć konto w dowolnym momencie?",
    answer: "Tak. Konto i wszystkie dane usuniesz jednym kliknięciem w ustawieniach.",
  },
];

function ProductShot() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto w-full max-w-155 rounded-xl border border-border bg-surface shadow-lg md:transform-[perspective(1000px)_rotateY(-3deg)_rotateX(2deg)]"
    >
      <div className="flex h-12 items-center gap-1.5 border-b border-border px-3.5">
        <span className="size-2 rounded-full bg-slate-300" />
        <span className="size-2 rounded-full bg-slate-300" />
        <span className="size-2 rounded-full bg-slate-300" />
        <strong className="ml-3.5 text-2xs">Twój tydzień</strong>
      </div>
      <div className="relative grid min-h-70 grid-cols-[64px_1fr] sm:min-h-97">
        <div className="grid content-start gap-3 border-r border-border px-3 py-4.5">
          {[1, 2, 3, 4].map((item) => (
            <i key={item} className="h-5.5 rounded-sm bg-subtle" />
          ))}
        </div>
        <div className="grid grid-cols-5 px-3 py-6">
          {shotDays.map((day, index) => (
            <div key={day} className="flex flex-col gap-11 border-l border-border px-1.5">
              <strong className="text-center text-2xs text-text-muted">{day}</strong>
              <span
                className={cn(
                  "min-h-13 rounded-sm p-1.5 text-2xs",
                  index === 1 && "border border-dashed border-teal-500 bg-teal-50 text-teal-700",
                  index === 3 && "busy-stripes text-text-secondary",
                )}
              >
                {index === 1 ? "Polecane 13:30" : index === 3 ? "Discovery call" : ""}
              </span>
              <span
                className={cn(
                  "min-h-13 rounded-sm p-1.5 text-2xs",
                  index === 0 && "border-l-3 border-primary-600 bg-primary-100 text-primary-700",
                )}
              >
                {index === 0 ? "Konsultacja" : ""}
              </span>
            </div>
          ))}
        </div>
        <div className="absolute right-2 bottom-3 flex items-center gap-2.5 rounded-lg border border-teal-100 bg-surface p-3.5 text-teal-700 shadow-md sm:-right-6 sm:bottom-8">
          <Icon name="sparkles" />
          <div className="grid">
            <strong className="text-sm">94/100</strong>
            <span className="text-2xs text-text-secondary">Optymalny termin</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Landing() {
  return (
    <main className="overflow-hidden">
      <section className="mx-auto grid max-w-300 items-center gap-12 px-4 pt-12 pb-16 sm:px-6 sm:pt-14 md:min-h-172 md:grid-cols-[0.9fr_1.1fr] md:gap-16 md:pt-20 md:pb-24">
        <div className="text-center md:text-left">
          <span className="inline-flex items-center gap-2 rounded-full border border-teal-100 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700">
            <Icon name="sparkles" size={15} /> Inteligentniejsze planowanie spotkań
          </span>
          <h1 className="mx-auto my-5 max-w-140 text-4xl leading-11 font-bold tracking-[-0.035em] sm:text-5xl md:mx-0">
            Umawiaj spotkania bez wymiany 10 maili
          </h1>
          <p className="mx-auto max-w-135 text-md text-text-secondary sm:text-lg sm:leading-7 md:mx-0">
            Udostępnij swój link, zsynchronizuj Google Calendar i pozwól Slotly znaleźć najlepszy
            czas — bez konfliktów i chaosu.
          </p>
          <div className="mt-8 mb-3.5 grid gap-3 sm:flex sm:justify-center md:justify-start">
            <ButtonLink href="/register" size="l" icon="arrow" iconPosition="end">
              Zacznij bezpłatnie
            </ButtonLink>
            <ButtonLink href="/#jak-to-dziala" size="l" variant="secondary">
              Zobacz, jak działa
            </ButtonLink>
          </div>
          <small className="text-2xs text-text-muted">
            Bez karty płatniczej · Konfiguracja w 3 minuty
          </small>
        </div>
        <ProductShot />
      </section>

      <section
        id="dla-kogo"
        className="border-y border-border bg-slate-25 px-6 py-8 text-center"
        aria-labelledby="dla-kogo-title"
      >
        <h2
          id="dla-kogo-title"
          className="text-2xs font-normal tracking-[0.06em] text-text-muted uppercase"
        >
          Stworzone dla tych, którzy cenią swój czas
        </h2>
        <ul className="mx-auto mt-5.5 grid max-w-230 grid-cols-2 gap-4 text-sm font-semibold text-slate-500 sm:flex sm:justify-between">
          {audiences.map((audience) => (
            <li key={audience}>{audience}</li>
          ))}
        </ul>
      </section>

      <section id="funkcje" className="mx-auto max-w-300 px-4 py-16 sm:px-6 md:py-24">
        <div className="mx-auto mb-12 max-w-160 text-center">
          <span className="text-xs font-semibold tracking-[0.06em] text-primary-600 uppercase">
            Wszystko pod kontrolą
          </span>
          <h2 className="mt-2 mb-3 text-2xl font-bold tracking-[-0.02em] sm:text-4xl">
            Twój kalendarz pracuje za Ciebie
          </h2>
          <p className="leading-6 text-text-secondary">
            Mniej ręcznego planowania. Więcej czasu na pracę, która ma znaczenie.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {features.map((feature) => (
            <article
              key={feature.title}
              className={cn(
                "rounded-xl border p-7",
                feature.smart
                  ? "border-teal-100 bg-linear-145 from-teal-50 to-surface"
                  : "border-border bg-surface",
              )}
            >
              <div
                className={cn(
                  "mb-5 grid size-11 place-items-center rounded-lg",
                  feature.smart ? "bg-teal-100 text-teal-700" : "bg-primary-50 text-primary-600",
                )}
              >
                <Icon name={feature.icon} />
              </div>
              <h3 className="mb-2 text-md font-semibold">{feature.title}</h3>
              <p className="text-sm text-text-secondary">{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="jak-to-dziala" className="bg-page px-4 py-16 sm:px-6 md:py-24">
        <div className="mx-auto mb-12 max-w-160 text-center">
          <span className="text-xs font-semibold tracking-[0.06em] text-primary-600 uppercase">
            Proste od pierwszego kliku
          </span>
          <h2 className="mt-2 text-2xl font-bold tracking-[-0.02em] sm:text-4xl">
            Gotowe w trzy kroki
          </h2>
        </div>
        <ol className="mx-auto grid max-w-288 gap-6 md:grid-cols-3">
          {steps.map((step) => (
            <li key={step.number} className="relative rounded-xl bg-surface p-7">
              <span
                aria-hidden="true"
                className="absolute right-6 text-4xl font-bold text-slate-200"
              >
                {step.number}
              </span>
              <div className="mb-5 grid size-11 place-items-center rounded-lg bg-primary-50 text-primary-600">
                <Icon name={step.icon} />
              </div>
              <h3 className="mb-2 text-md font-semibold">{step.title}</h3>
              <p className="text-sm text-text-secondary">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        id="faq"
        className="mx-auto grid max-w-300 gap-8 px-4 py-16 sm:px-6 md:grid-cols-[0.7fr_1.3fr] md:gap-20 md:py-24"
      >
        <div>
          <span className="text-xs font-semibold tracking-[0.06em] text-primary-600 uppercase">
            FAQ
          </span>
          <h2 className="mt-2 mb-3 text-2xl font-bold tracking-[-0.02em] sm:text-4xl">
            Najczęstsze pytania
          </h2>
          <p className="leading-6 text-text-secondary">
            Wszystko, co warto wiedzieć przed pierwszą rezerwacją.
          </p>
        </div>
        <div>
          {faq.map((item, index) => (
            <details
              key={item.question}
              open={index === 0}
              className="group border-b border-border"
            >
              <summary className="flex min-h-16 list-none items-center justify-between gap-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
                {item.question}
                <Icon
                  name="plus"
                  size={18}
                  className="shrink-0 transition-transform group-open:rotate-45"
                />
              </summary>
              <p className="pr-8 pb-5 text-sm leading-5 text-text-secondary">{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mx-4 mb-16 rounded-xl bg-slate-900 px-5 py-10 text-center text-white sm:px-16 sm:py-16 md:mx-auto md:mb-24 md:max-w-288">
        <div className="mx-auto mb-4 grid size-10 place-items-center rounded-lg bg-teal-600">
          <Icon name="sparkles" />
        </div>
        <h2 className="mb-3 text-2xl font-bold tracking-[-0.02em] sm:text-4xl">
          Odzyskaj czas na ważną pracę
        </h2>
        <p className="mb-6 text-slate-300">
          Dołącz do profesjonalistów, którzy planują spotkania spokojniej.
        </p>
        <ButtonLink href="/register" size="l" icon="arrow" iconPosition="end">
          Utwórz bezpłatne konto
        </ButtonLink>
      </section>
    </main>
  );
}
