# Slotly

Slotly to aplikacja do umawiania spotkań z integracją z Google Calendar i inteligentnym
planowaniem. Organizator udostępnia publiczny link, uczestnicy rezerwują wolne terminy, a Slotly
pilnuje konfliktów, synchronizuje kalendarz i podpowiada, jak ułożyć tydzień z mniejszą liczbą
rozbitych okienek i większą ilością czasu na skupienie.

Najważniejsze funkcje:

- typy wydarzeń (czas trwania, bufory, limity, pytania, wymagane potwierdzenie) i harmonogramy
  dostępności z wyjątkami;
- publiczna strona rezerwacji z kalendarzem miesięcznym, strefą czasową uczestnika i sekcją
  „Polecane”;
- ochrona przed podwójną rezerwacją (ponowne sprawdzenie w transakcji + constraint wykluczenia
  w PostgreSQL);
- dwukierunkowa synchronizacja z Google Calendar (freebusy, wydarzenia z Google Meet, przyrostowy
  `syncToken`, cron);
- lista spotkań, szczegóły, ręczne tworzenie z wykrywaniem konfliktów na żywo oraz widok
  kalendarza dzień / tydzień / miesiąc;
- moduł inteligentnego planowania: ocena terminów, wynik tygodnia, mapa obciążenia i rekomendacje
  z przyciskami „Zastosuj” / „Odrzuć”;
- pliki `.ics`, zmiana terminu i anulowanie z jednorazowych linków, powiadomienia e-mail.

## Architektura

```mermaid
flowchart LR
  Browser[Organizator] --> AppPages
  Invitee[Uczestnik] --> PublicPages
  subgraph Next [Next.js App Router]
    PublicPages["Strony publiczne /[slug]"]
    AppPages["Panel /app (RSC)"]
    Actions[Server Actions]
    Routes["Route Handlers /api/*"]
  end
  PublicPages --> Actions
  AppPages --> Actions
  Actions --> Services["server/services"]
  Routes --> Services
  Services --> Domain["lib/scheduling (czysta logika)"]
  Services --> Db["server/db (Drizzle)"]
  Services --> Google["server/google (fetch)"]
  Services --> Email["server/email (Resend / konsola)"]
  Db --> Postgres[(PostgreSQL)]
  Google --> GoogleApi[Google Calendar API]
  Cron[Vercel Cron] --> Routes
```

Szczegóły modułów, przepływu danych, modelu danych i strategii synchronizacji opisuje
[docs/architecture.md](docs/architecture.md). Algorytmy wykrywania konfliktów, generowania terminów
i optymalizacji opisuje [docs/algorithms.md](docs/algorithms.md).

## Stos technologiczny

| Obszar           | Wybór                                                  | Dlaczego                                                                                                                     |
| ---------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Framework        | Next.js 16 (App Router), React 19                      | RSC i Server Actions dają walidowane mutacje bez osobnego API; natywne wsparcie Vercel i Cron.                               |
| Język            | TypeScript (strict, `noUncheckedIndexedAccess`)        | Bezpieczeństwo typów od bazy po UI.                                                                                          |
| Baza danych      | PostgreSQL + Drizzle ORM, sterownik `postgres`         | Constraint wykluczenia (`btree_gist`) chroni przed podwójną rezerwacją; Drizzle jest lekki i typowany.                       |
| Uwierzytelnianie | Auth.js v5 (Google + e-mail/hasło)                     | OAuth Google z `offline_access` dla kalendarza; sesje JWT powiązane z wierszem w bazie (możliwość wylogowania innych sesji). |
| Walidacja        | Zod                                                    | Jeden schemat dla formularza, akcji i zmiennych środowiskowych.                                                              |
| Daty             | date-fns + @date-fns/tz                                | Poprawne obliczenia w strefach czasowych i przy zmianie czasu (DST).                                                         |
| Style            | Tailwind CSS v4 (`@theme`)                             | Tokeny z projektu Figma w jednym miejscu, bez biblioteki komponentów.                                                        |
| Testy            | Vitest (unit + integracyjne na PostgreSQL), Playwright | Szybkie testy logiki i realna baza w testach usług; 3 scenariusze e2e.                                                       |
| Hosting          | Vercel + Vercel Cron                                   | Zero konfiguracji dla Next.js, cykliczna synchronizacja kalendarzy.                                                          |

Zależności uruchomieniowe są ograniczone do minimum: `next`, `react`, `react-dom`, `next-auth`,
`@auth/drizzle-adapter`, `drizzle-orm`, `postgres`, `zod`, `date-fns`, `@date-fns/tz`,
`server-only`. Google Calendar API jest wywoływane zwykłym `fetch` (bez `googleapis`), a dialogi,
popovery i toasty są zbudowane na natywnych elementach przeglądarki.

## Uruchomienie lokalne

Wymagania: Node.js 24 (`.nvmrc`), npm, Docker.

1. Zainstaluj zależności (bez skryptów instalacyjnych):

   ```bash
   npm ci --ignore-scripts
   ```

2. Uruchom PostgreSQL. Kontener tworzy też bazę testową `slotly_test`:

   ```bash
   docker compose up -d
   ```

3. Skonfiguruj zmienne środowiskowe:

   ```bash
   cp .env.example .env
   ```

   Uzupełnij wartości:

   | Zmienna                                | Opis                                                                                     |
   | -------------------------------------- | ---------------------------------------------------------------------------------------- |
   | `DATABASE_URL`                         | Baza aplikacji.                                                                          |
   | `TEST_DATABASE_URL`                    | Osobna baza dla testów integracyjnych i e2e (jest czyszczona).                           |
   | `APP_URL`                              | Publiczny adres aplikacji, np. `http://localhost:3000`.                                  |
   | `AUTH_SECRET`                          | Min. 32 znaki: `openssl rand -base64 32`.                                                |
   | `TOKEN_ENCRYPTION_KEY`                 | 32 bajty w base64 (szyfrowanie tokenów OAuth): `openssl rand -base64 32`.                |
   | `CRON_SECRET`                          | Min. 16 znaków; nagłówek `Authorization: Bearer …` dla `/api/cron/sync`.                 |
   | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Opcjonalne. Bez nich działa logowanie e-mailem, ale bez kalendarza.                      |
   | `RESEND_API_KEY`, `EMAIL_FROM`         | Opcjonalne. Bez klucza e-maile są wypisywane w konsoli serwera (z zamaskowanym adresem). |

   Zmienne są walidowane przy starcie (`lib/env.ts`); błędna konfiguracja zatrzymuje aplikację.

4. Zastosuj migracje i (opcjonalnie) dane demonstracyjne:

   ```bash
   npm run db:migrate
   npm run db:migrate:test
   npm run db:seed
   ```

   Konto demo: `anna@slotly.dev` / `Slotly!2026demo`.

5. Uruchom aplikację:

   ```bash
   npm run dev
   ```

## Konfiguracja Google Cloud (OAuth)

1. W [Google Cloud Console](https://console.cloud.google.com/) utwórz projekt i włącz
   **Google Calendar API**.
2. Skonfiguruj **ekran zgody OAuth**: typ „External”, nazwa aplikacji, adres e-mail wsparcia,
   domena aplikacji. W trybie testowym dodaj użytkowników testowych.
3. Dodaj zakresy:
   - `openid`, `email`, `profile`;
   - `https://www.googleapis.com/auth/calendar.events` (tworzenie i aktualizacja spotkań);
   - `https://www.googleapis.com/auth/calendar.readonly` (lista kalendarzy, zajętość,
     synchronizacja).
4. Utwórz **OAuth Client ID** typu „Web application”:
   - Authorized JavaScript origins: `http://localhost:3000` oraz adres produkcyjny;
   - Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google` oraz
     `https://<twoja-domena>/api/auth/callback/google`.
5. Wpisz Client ID i Client Secret do `AUTH_GOOGLE_ID` i `AUTH_GOOGLE_SECRET`.

Slotly prosi o `access_type=offline` i `prompt=consent`, aby otrzymać refresh token. Tokeny są
przechowywane zaszyfrowane (AES-256-GCM). Konto Google nie jest automatycznie łączone z istniejącym
kontem e-mail o tym samym adresie; połączenie odbywa się po zalogowaniu, na stronie Integracje.

## Wdrożenie na Vercel

1. Utwórz bazę PostgreSQL (np. Neon lub Azure Database for PostgreSQL) i ustaw `DATABASE_URL`.
2. Zaimportuj repozytorium w Vercel. Ustaw wszystkie zmienne z tabeli powyżej (bez
   `TEST_DATABASE_URL`), w tym `APP_URL` na adres produkcyjny.
3. Zastosuj migracje na bazie produkcyjnej przed pierwszym wdrożeniem i po każdej zmianie schematu:

   ```bash
   DATABASE_URL=<produkcyjny-url> npm run db:migrate
   ```

4. Dodaj produkcyjny redirect URI w Google Cloud.
5. **Cron.** `vercel.json` definiuje zadanie `/api/cron/sync` co 10 minut. Vercel wysyła nagłówek
   `Authorization: Bearer $CRON_SECRET`. Zadanie synchronizuje kalendarze, ponawia nieudane zapisy
   spotkań do Google i czyści wygasłe dane. Harmonogram co 10 minut wymaga planu Vercel Pro; na
   planie Hobby cron może działać raz dziennie (zmień `schedule`), a synchronizacja nadal odbywa się
   przy logowaniu, przy „Synchronizuj teraz” i przy każdej rezerwacji (świeże freebusy).

## Skrypty

| Skrypt                    | Opis                                                                                                                       |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`             | Serwer deweloperski.                                                                                                       |
| `npm run build` / `start` | Build produkcyjny i uruchomienie.                                                                                          |
| `npm run lint`            | ESLint (zero ostrzeżeń).                                                                                                   |
| `npm run format:check`    | Sprawdzenie formatowania Prettier (`format` naprawia).                                                                     |
| `npm run typecheck`       | `tsc --noEmit`.                                                                                                            |
| `npm test`                | Vitest: testy jednostkowe i integracyjne (wymaga `TEST_DATABASE_URL`).                                                     |
| `npm run test:e2e`        | Playwright: buduje aplikację, uruchamia ją na porcie 3100 z bazą testową. Pierwszy raz: `npx playwright install chromium`. |
| `npm run db:generate`     | Generowanie migracji z `server/db/schema.ts`.                                                                              |
| `npm run db:migrate`      | Migracje bazy aplikacji (`db:migrate:test` dla testowej).                                                                  |
| `npm run db:seed`         | Dane demonstracyjne.                                                                                                       |
| `npm run db:studio`       | Drizzle Studio.                                                                                                            |

## Testy

- **Jednostkowe** (`lib/**/*.test.ts`): przedziały, konflikty, generowanie terminów (DST w
  Europe/Warsaw, bufory, wyjątki, wyprzedzenie, limity, strefa uczestnika), ocena terminów
  i tygodnia, rekomendacje.
- **Integracyjne** (`tests/integration`): usługi na prawdziwym PostgreSQL, m.in. równoczesna
  rezerwacja tego samego terminu (dokładnie jedna się udaje), synchronizacja Google z API
  podmienionym na granicy HTTP, rekomendacje, ustawienia konta.
- **E2E** (`e2e`): rejestracja → onboarding → typ wydarzenia; rezerwacja uczestnika →
  potwierdzenie → anulowanie z linku; ręczne spotkanie z konfliktem → wybór polecanego terminu.

## Bezpieczeństwo

- Sekrety wyłącznie ze zmiennych środowiskowych, walidowane przy starcie, nigdy nie trafiają do
  klienta ani logów. Logi nie zawierają danych osobowych.
- Tokeny OAuth szyfrowane AES-256-GCM; hasła jako scrypt; tokeny resetu i linki uczestników jako
  skróty SHA-256, jednorazowe i z terminem ważności.
- Każda akcja i endpoint: walidacja Zod, sprawdzenie sesji i właściciela zasobu, typowany wynik bez
  wewnętrznych błędów. Limity prób w bazie (`rate_limits`).
- Nagłówki bezpieczeństwa (CSP, HSTS, `frame-ancestors 'none'`, `nosniff`, Referrer-Policy,
  Permissions-Policy) w `next.config.ts`. CSRF chronią Auth.js i Server Actions.
