# Slotly

**System zarządzania rezerwacją spotkań z integracją kalendarzy i mechanizmem optymalizacji
harmonogramu**

| Pozycja                 | Wartość                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------- |
| Uczelnia                | Uniwersytet WSB Merito w Gdańsku                                                       |
| Wydział                 | Wydział Informatyki i Nowych Technologii                                               |
| Kierunek                | Informatyka                                                                            |
| Rodzaj pracy            | Projekt wdrożeniowy                                                                    |
| Autor                   | Paweł Kownacki                                                                         |
| Nr albumu               | 80863                                                                                  |
| Rok akademicki          | 2026/2027                                                                              |
| Repozytorium            | <https://github.com/P4vell/projekt-inz>                                                |
| Figma                   | [Inteligentna aplikacja do rezerwacji][figma]                                          |
| Wersja produkcyjna      | <https://projekt-inz.vercel.app>                                                       |
| Dokumentacja techniczna | [docs/architecture.md](docs/architecture.md), [docs/algorithms.md](docs/algorithms.md) |

[figma]: https://www.figma.com/design/j9qpPA1Ymd4mhdb6r4aF75/Inteligentna-aplikacja-do-rezerwacji?node-id=0-1

## Spis treści

1. [Opis projektu](#1-opis-projektu)
2. [Wymagania](#2-wymagania)
3. [Realizacja rezultatów projektu](#3-realizacja-rezultatów-projektu)
4. [Architektura systemu](#4-architektura-systemu)
5. [Model danych](#5-model-danych)
6. [Algorytmy](#6-algorytmy)
7. [Integracja z Google Calendar](#7-integracja-z-google-calendar)
8. [Stos technologiczny](#8-stos-technologiczny)
9. [Struktura repozytorium](#9-struktura-repozytorium)
10. [Uruchomienie lokalne](#10-uruchomienie-lokalne)
11. [Konfiguracja Google Cloud (OAuth)](#11-konfiguracja-google-cloud-oauth)
12. [Wdrożenie na Vercel](#12-wdrożenie-na-vercel)
13. [Skrypty](#13-skrypty)
14. [Testy](#14-testy)
15. [Pomiar wydajności](#15-pomiar-wydajności)
16. [Bezpieczeństwo](#16-bezpieczeństwo)
17. [Ryzyka i sposób ich rozwiązania](#17-ryzyka-i-sposób-ich-rozwiązania)
18. [Ograniczenia](#18-ograniczenia)
19. [Kierunki rozwoju](#19-kierunki-rozwoju)
20. [Bibliografia](#20-bibliografia)

## 1. Opis projektu

### Cel

Celem projektu jest zaprojektowanie i wdrożenie aplikacji webowej do umawiania spotkań online.
Organizator definiuje swoją dostępność i udostępnia publiczny link, a uczestnicy rezerwują wolne
terminy bez zakładania konta. System jest zintegrowany z Google Calendar, co pozwala uwzględniać
istniejące wydarzenia i eliminować konflikty terminów. Dodatkowo moduł inteligentnego planowania
ocenia terminy, sugeruje najlepsze z nich i proponuje zmiany, które poprawiają układ tygodnia
organizatora (mniej rozbitych okienek, więcej czasu na skupioną pracę, bufory między spotkaniami).

### Problem

Ustalanie terminu spotkania zwykle wymaga kilku wiadomości między uczestnikami. Proces jest
czasochłonny i podatny na błędy, zwłaszcza przy wielu spotkaniach i kalendarzach. Istniejące
narzędzia automatyzują samą rezerwację, ale rzadko pomagają organizatorowi ułożyć harmonogram tak,
aby był wygodny i nie fragmentował dnia pracy. Slotly łączy rezerwację, synchronizację kalendarza
i optymalizację harmonogramu w jednej aplikacji.

### Beneficjenci

Freelancerzy, korepetytorzy, konsultanci, małe firmy usługowe oraz zespoły organizujące spotkania
online.

### Role użytkowników

| Rola        | Opis                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------ |
| Organizator | Ma konto. Definiuje typy wydarzeń i dostępność, łączy Google Calendar, zarządza spotkaniami i planem.  |
| Uczestnik   | Nie ma konta. Rezerwuje termin na stronie publicznej, zmienia go lub anuluje z jednorazowego linku.    |
| System      | Zadanie cykliczne (Vercel Cron): synchronizacja kalendarzy, ponawianie zapisów do Google, czyszczenie. |

## 2. Wymagania

### Wymagania funkcjonalne

| ID    | Wymaganie                                                                                                                                                              | Realizacja w kodzie                                                   |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| WF-01 | Rejestracja i logowanie (e-mail i hasło oraz Google), reset hasła, wylogowanie innych sesji, usunięcie konta                                                           | `server/auth`, `server/actions/auth.ts`, `server/actions/settings.ts` |
| WF-02 | Onboarding: profil i adres publiczny, połączenie kalendarza, godziny pracy, preferencje                                                                                | `app/onboarding`, `server/actions/onboarding.ts`                      |
| WF-03 | Typy wydarzeń: czas trwania, lokalizacja (w tym Google Meet), bufory, wyprzedzenie, okno rezerwacji, limit dzienny, pytania, wymagane potwierdzenie                    | `app/app/event-types`, `server/services/event-types.ts`               |
| WF-04 | Harmonogramy dostępności: reguły tygodniowe i wyjątki dla konkretnych dat                                                                                              | `app/app/availability`, `server/services/availability.ts`             |
| WF-05 | Publiczna strona rezerwacji: kalendarz miesięczny, strefa czasowa uczestnika, sekcja „Polecane”                                                                        | `app/[slug]`, `server/services/booking`                               |
| WF-06 | Zmiana terminu i anulowanie przez uczestnika z jednorazowych linków, plik `.ics`                                                                                       | `app/booking/[token]`, `server/services/booking/public.ts`            |
| WF-07 | Panel organizatora: lista spotkań z wyszukiwaniem i paginacją, szczegóły, ręczne tworzenie i edycja, anulowanie, zatwierdzanie i odrzucanie                            | `app/app/bookings`, `server/services/bookings.ts`                     |
| WF-08 | Wykrywanie konfliktów na żywo przy ręcznym spotkaniu i propozycje wolnych terminów                                                                                     | `server/actions/bookings.ts`, `lib/scheduling/conflicts.ts`           |
| WF-09 | Ochrona przed podwójną rezerwacją, także przy jednoczesnych żądaniach                                                                                                  | transakcja + constraint wykluczenia (`server/db/migrations/0001_*`)   |
| WF-10 | Widok kalendarza: dzień, tydzień, miesiąc                                                                                                                              | `app/app/calendar`, `lib/calendar-layout.ts`                          |
| WF-11 | Integracja z Google Calendar: wybór kalendarzy do sprawdzania konfliktów i do zapisu, synchronizacja ręczna i cykliczna                                                | `server/google`, `app/app/integrations`                               |
| WF-12 | Inteligentne planowanie: ocena terminów, wynik tygodnia, mapa obciążenia, rekomendacje z „Zastosuj” / „Odrzuć”, preferencje                                            | `app/app/smart-scheduling`, `lib/scheduling`, `server/services/smart` |
| WF-13 | Powiadomienia e-mail (potwierdzenie, zatwierdzenie, odrzucenie, zmiana terminu, anulowanie, reset hasła); w obecnej wersji zapisywane w logach serwera zamiast wysyłki | `server/email`, `server/services/booking/notify.ts`                   |

### Wymagania niefunkcjonalne

| ID     | Wymaganie                                                                | Realizacja                                                                                           |
| ------ | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| WNF-01 | Bezpieczeństwo danych i sekretów                                         | Szyfrowanie tokenów OAuth, skróty tokenów, walidacja Zod, nagłówki (sekcja 16)                       |
| WNF-02 | Poprawna obsługa stref czasowych i zmiany czasu (DST)                    | `date-fns` + `@date-fns/tz`, czas w UTC w bazie, testy DST dla Europe/Warsaw                         |
| WNF-03 | Spójność danych przy współbieżności                                      | Ponowne sprawdzenie w transakcji + `EXCLUDE USING gist` w PostgreSQL                                 |
| WNF-04 | Odporność na awarie Google API                                           | Ponawianie 429/5xx, status `failed` i ponawianie przez cron, fallback do zsynchronizowanych wydarzeń |
| WNF-05 | Wydajność: szybkie generowanie terminów i ograniczenie zapytań do Google | Cache freebusy (2 min), synchronizacja przyrostowa, paginacja (sekcja 15)                            |
| WNF-06 | Responsywny interfejs (komputer i telefon)                               | Tailwind CSS, nawigacja mobilna (`components/app-shell/mobile-nav.tsx`)                              |
| WNF-07 | Interfejs w języku polskim, format 24 h                                  | `lib/format.ts`, `<html lang="pl">`                                                                  |
| WNF-08 | Jakość kodu                                                              | TypeScript strict, ESLint bez ostrzeżeń, Prettier, testy Vitest                                      |

## 3. Realizacja rezultatów projektu

Zestawienie rezultatów z karty projektu z ich realizacją.

| Rezultat z karty projektu                                      | Stan         | Gdzie                                                  |
| -------------------------------------------------------------- | ------------ | ------------------------------------------------------ |
| Interfejs do tworzenia i zarządzania dostępnością              | zrealizowany | WF-03, WF-04                                           |
| Rezerwacja spotkań przez innych użytkowników                   | zrealizowany | WF-05, WF-06                                           |
| Synchronizacja wydarzeń z Google Calendar                      | zrealizowany | WF-11, sekcja 7                                        |
| Automatyczne uwzględnianie istniejących wydarzeń               | zrealizowany | freebusy i `external_events`, sekcja 7                 |
| Tworzenie, edycja i anulowanie spotkań                         | zrealizowany | WF-06, WF-07                                           |
| Zapobieganie konfliktom terminów                               | zrealizowany | WF-08, WF-09, sekcja 6                                 |
| Sugerowanie dostępnych terminów                                | zrealizowany | `rankSlots`, sekcja „Polecane”, sekcja 6               |
| Optymalizacja harmonogramu użytkownika                         | zrealizowany | WF-12, sekcja 6                                        |
| Logowanie i autoryzacja                                        | zrealizowany | WF-01                                                  |
| Dokumentacja techniczna (architektura, technologie, algorytmy) | zrealizowany | ten plik, `docs/architecture.md`, `docs/algorithms.md` |
| Testy funkcjonalne i integracyjne                              | zrealizowany | sekcja 14                                              |
| Wdrożenie w środowisku chmurowym                               | zrealizowany | <https://projekt-inz.vercel.app>, sekcja 12            |

Poza zakresem karty projektu zrealizowano również: szablony powiadomień e-mail, spotkania Google
Meet tworzone automatycznie, pliki `.ics` oraz widok kalendarza dzień / tydzień / miesiąc.

## 4. Architektura systemu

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
  Services --> Email["server/email (konsola)"]
  Db --> Postgres[(PostgreSQL)]
  Google --> GoogleApi[Google Calendar API]
  Cron[Vercel Cron] --> Routes
```

Aplikacja jest monolitem Next.js podzielonym na warstwy:

- **Prezentacja** (`app/`, `components/`): komponenty serwerowe React (RSC) czytają dane przez
  usługi; komponenty klienckie obsługują formularze i interakcje.
- **Akcje** (`server/actions/`): Server Actions walidują dane (Zod), sprawdzają sesję, właściciela
  zasobu i limit prób, wywołują usługę i zwracają typowany wynik
  `{ ok: true, data } | { ok: false, error }`. Efekty zewnętrzne (Google, e-mail) są wykonywane
  w `after()`, żeby nie blokować odpowiedzi.
- **Usługi** (`server/services/`): logika aplikacji, transakcje bazy danych.
- **Domena** (`lib/scheduling/`): czysta logika bez I/O (przedziały, konflikty, terminy, ocena,
  rekomendacje). Dzięki temu jest w pełni testowalna jednostkowo.
- **Infrastruktura** (`server/db`, `server/google`, `server/email`): baza, klient Google Calendar
  na `fetch`, szablony e-maili (w obecnej wersji wypisywane w logach serwera).

Szczegółowy opis modułów i przepływu rezerwacji (diagram sekwencji): [docs/architecture.md](docs/architecture.md).

## 5. Model danych

Baza PostgreSQL, schemat w `server/db/schema.ts`, migracje w `server/db/migrations`. Najważniejsze
tabele:

| Tabela                                                                             | Zawartość                                                                   |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `users`, `profiles`, `accounts`, `sessions`                                        | Konta, profil publiczny (adres, strefa czasowa), sesje Auth.js              |
| `password_credentials`, `password_reset_tokens`                                    | Hasła (scrypt) i tokeny resetu (skróty SHA-256)                             |
| `availability_schedules`, `availability_rules`, `availability_overrides`           | Harmonogramy, reguły tygodniowe, wyjątki dat                                |
| `event_types`, `event_type_questions`                                              | Typy wydarzeń i pytania formularza                                          |
| `bookings`, `booking_answers`, `booking_tokens`                                    | Rezerwacje, odpowiedzi uczestnika, jednorazowe linki                        |
| `calendar_connections`, `connected_calendars`, `external_events`, `freebusy_cache` | Połączenie Google, kalendarze, zsynchronizowane wydarzenia, cache zajętości |
| `scheduling_preferences`, `recommendations`                                        | Preferencje planowania i rekomendacje                                       |
| `rate_limits`                                                                      | Limity prób                                                                 |

Zasady: wszystkie znaczniki czasu to `timestamptz` w UTC; reguły dostępności są zapisane jako
minuty dnia w strefie harmonogramu; usunięcie użytkownika kaskadowo usuwa jego dane. Ochronę przed
podwójną rezerwacją na poziomie bazy zapewnia constraint:

```sql
EXCLUDE USING gist (host_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)
  WHERE (status IN ('confirmed', 'pending'))
```

Diagram ERD: [docs/architecture.md](docs/architecture.md#model-danych).

## 6. Algorytmy

Pełny opis z wzorami: [docs/algorithms.md](docs/algorithms.md).

- **Przedziały** (`lib/scheduling/intervals.ts`): półotwarte `[start, end)`, scalanie,
  odejmowanie i przecięcie w czasie liniowym na posortowanych listach.
- **Wykrywanie konfliktów** (`findConflicts`): rozróżnia nakładanie się (`overlap`) i naruszenie
  bufora (`buffer`). Ta sama funkcja działa przy generowaniu terminów, w podglądzie na żywo
  i w transakcji zapisu.
- **Generowanie terminów** (`generateSlots`): iteracja po dniach lokalnych w strefie harmonogramu
  (obsługa dób 23- i 25-godzinnych), okna dnia z reguł lub wyjątków, filtry wyprzedzenia, okna
  rezerwacji, konfliktów z buforami i dziennego limitu.
- **Ocena terminu** (`scoreSlot` / `rankSlots`): średnia ważona sześciu czynników (preferencje,
  bufor, grupowanie, obciążenie, czas skupienia, bliskość) w skali 0–100, z polskimi
  uzasadnieniami. Używana w sekcji „Polecane”, przy ręcznym spotkaniu i jako alternatywy przy
  konflikcie.
- **Ocena tygodnia** (`scoreSchedule`): skupienie, bufory, fragmentacja i przeciążenie dni;
  mapa obciążenia w kubełkach 2-godzinnych.
- **Rekomendacje** (`generateRecommendations`): blok skupienia, dodanie bufora, limit dzienny,
  przeniesienie spotkania. Każda ma wynik tygodnia „przed” i „po”, deterministyczny `fingerprint`
  (bez duplikatów) i jest ponownie walidowana przed zastosowaniem.

## 7. Integracja z Google Calendar

- **Slotly → Google.** Każde utworzenie, zmiana i anulowanie rezerwacji zapisuje wydarzenie
  w wybranym kalendarzu. Wydarzenie ma deterministyczne ID wyliczone z ID rezerwacji (ponowienie
  nie tworzy duplikatu), opcjonalnie konferencję Google Meet, a uczestnik dostaje zaproszenie.
- **Google → Slotly.** Pierwsza synchronizacja pobiera wydarzenia od 30 dni wstecz i zapisuje
  `nextSyncToken`; kolejne pobierają tylko zmiany. Odpowiedź `410 Gone` wymusza pełną
  synchronizację.
- **Świeże dane przy rezerwacji.** Generowanie terminów i transakcja rezerwacji pytają `freeBusy`;
  odpowiedź jest buforowana przez 2 minuty i unieważniana po zapisie.
- **Kiedy działa synchronizacja:** przy logowaniu przez Google, po zmianie ustawień, po kliknięciu
  „Synchronizuj teraz” i raz dziennie o 6:00 UTC przez Vercel Cron (do 20 połączeń na
  uruchomienie). Przy każdej rezerwacji zajętość jest dodatkowo pobierana na bieżąco (freebusy).
- **Tokeny i błędy.** Access token jest odświeżany przed wygaśnięciem i po `401`; błędy 429 i 5xx są
  ponawiane z wykładniczym opóźnieniem; cofnięty refresh token oznacza połączenie jako
  `disconnected` i pokazuje baner „Połącz ponownie”.

## 8. Stos technologiczny

| Obszar           | Wybór                                           | Uzasadnienie                                                                                                                 |
| ---------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Framework        | Next.js 16 (App Router), React 19               | RSC i Server Actions dają walidowane mutacje bez osobnego API; natywne wsparcie Vercel i Cron.                               |
| Język            | TypeScript (strict, `noUncheckedIndexedAccess`) | Bezpieczeństwo typów od bazy po UI.                                                                                          |
| Baza danych      | PostgreSQL w Neon + Drizzle ORM, sterownik `pg` | Constraint wykluczenia (`btree_gist`) chroni przed podwójną rezerwacją; pula TCP zalecana przez Neon dla Vercel Fluid.       |
| Uwierzytelnianie | Auth.js v5 (Google + e-mail/hasło)              | OAuth Google z `offline_access` dla kalendarza; sesje JWT powiązane z wierszem w bazie (możliwość wylogowania innych sesji). |
| Walidacja        | Zod                                             | Jeden schemat dla formularza, akcji i zmiennych środowiskowych.                                                              |
| Daty             | date-fns + @date-fns/tz                         | Poprawne obliczenia w strefach czasowych i przy zmianie czasu (DST).                                                         |
| Style            | Tailwind CSS v4 (`@theme`)                      | Tokeny z projektu Figma w jednym miejscu, bez biblioteki komponentów.                                                        |
| Testy            | Vitest (unit + integracyjne na PostgreSQL)      | Jedno narzędzie: szybkie testy logiki i testy usług na prawdziwej bazie (osobna gałąź Neon).                                 |
| Kontrola wersji  | Git + GitHub                                    | Historia zmian w konwencji Conventional Commits.                                                                             |
| Hosting          | Vercel + Vercel Cron                            | Zero konfiguracji dla Next.js, cykliczna synchronizacja kalendarzy.                                                          |

Zależności uruchomieniowe są ograniczone do minimum: `next`, `react`, `react-dom`, `next-auth`,
`@auth/drizzle-adapter`, `drizzle-orm`, `pg`, `@vercel/functions`, `zod`, `date-fns`,
`@date-fns/tz`, `server-only`. Google Calendar API jest wywoływane zwykłym `fetch` (bez
`googleapis`), a dialogi, popovery i toasty są zbudowane na natywnych elementach przeglądarki.

## 9. Struktura repozytorium

```text
app/                 trasy Next.js: logowanie, onboarding, panel /app, strony publiczne, /api
components/          UI: prymitywy (components/ui) i komponenty według obszaru
lib/scheduling/      czysta logika planowania (konflikty, terminy, ocena, rekomendacje)
lib/validation/      schematy Zod współdzielone przez formularze i akcje
server/actions/      Server Actions
server/services/     logika aplikacji
server/google/       klient Google Calendar (fetch, odświeżanie tokenów, synchronizacja)
server/auth/         Auth.js, hasła
server/db/           schemat Drizzle, migracje, klient, dane demo
server/email/        szablony e-maili (wypisywane w logach serwera)
tests/integration/   testy integracyjne na PostgreSQL
scripts/             pomiar wydajności
docs/                dokumentacja techniczna
proxy.ts             ochrona tras /app i /onboarding
```

## 10. Uruchomienie lokalne

Wymagania: Node.js 24 (`.nvmrc`), npm, konto w [Neon](https://neon.com/docs).

1. Zainstaluj zależności (bez skryptów instalacyjnych):

   ```bash
   npm ci --ignore-scripts
   ```

2. Przygotuj bazę w Neon: utwórz projekt (np. region `eu-central-1`) i w oknie **Connect** skopiuj
   adres do `DATABASE_URL`. W skopiowanym adresie zamień `sslmode=require` na
   `sslmode=verify-full`, inaczej sterownik `pg` wypisuje ostrzeżenie bezpieczeństwa.

   Do testów integracyjnych i pomiarów wydajności utwórz dodatkową gałąź `test` (Branches → New
   branch) i jej adres wpisz do `TEST_DATABASE_URL`. Testy czyszczą wszystkie tabele, więc
   `TEST_DATABASE_URL` nigdy nie może wskazywać bazy z prawdziwymi danymi.

3. Skonfiguruj zmienne środowiskowe:

   ```bash
   cp .env.example .env
   ```

   Uzupełnij wartości:

   | Zmienna                                | Opis                                                                                |
   | -------------------------------------- | ----------------------------------------------------------------------------------- |
   | `DATABASE_URL`                         | Baza aplikacji (gałąź główna w Neon).                                               |
   | `TEST_DATABASE_URL`                    | Opcjonalne. Gałąź `test` w Neon dla `test:integration` i `perf:sync` (czyszczona!). |
   | `APP_URL`                              | Publiczny adres aplikacji, np. `http://localhost:3000`.                             |
   | `AUTH_SECRET`                          | Min. 32 znaki: `openssl rand -base64 32`.                                           |
   | `TOKEN_ENCRYPTION_KEY`                 | 32 bajty w base64 (szyfrowanie tokenów OAuth): `openssl rand -base64 32`.           |
   | `CRON_SECRET`                          | Min. 16 znaków; nagłówek `Authorization: Bearer …` dla `/api/cron/sync`.            |
   | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Opcjonalne. Bez nich działa logowanie e-mailem, ale bez kalendarza.                 |

   Zmienne są walidowane przy starcie (`lib/env.ts`); błędna konfiguracja zatrzymuje aplikację.

4. Zastosuj migracje i (opcjonalnie) dane demonstracyjne:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   Konto demo: `anna@slotly.dev` / `Slotly!2026demo`.

5. Uruchom aplikację:

   ```bash
   npm run dev
   ```

## 11. Konfiguracja Google Cloud (OAuth)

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

> W trybie testowym ekranu zgody Google unieważnia refresh token po 7 dniach. Przed prezentacją
> połącz kalendarz ponownie albo przenieś aplikację do trybu produkcyjnego.

## 12. Wdrożenie na Vercel

1. Zaimportuj repozytorium w Vercel i ustaw zmienne z tabeli powyżej (bez `TEST_DATABASE_URL`),
   w tym `APP_URL` na adres produkcyjny.
2. Zastosuj migracje na bazie produkcyjnej przed pierwszym wdrożeniem i po każdej zmianie schematu:

   ```bash
   DATABASE_URL=<produkcyjny-url> npm run db:migrate
   ```

3. Dodaj produkcyjny redirect URI w Google Cloud.
4. **Cron.** `vercel.json` definiuje zadanie `/api/cron/sync` uruchamiane raz dziennie o 6:00 UTC
   (`0 6 * * *`), co mieści się w limitach planu Vercel Hobby. Vercel wysyła nagłówek
   `Authorization: Bearer $CRON_SECRET`. Zadanie synchronizuje kalendarze, ponawia nieudane zapisy
   spotkań do Google i czyści wygasłe dane. Między uruchomieniami synchronizacja odbywa się przy
   logowaniu, po kliknięciu „Synchronizuj teraz” i przy każdej rezerwacji (świeże freebusy). Na
   planie Vercel Pro można ustawić częstszy harmonogram, np. `*/10 * * * *`.
5. **E-mail.** Wysyłka e-maili nie jest skonfigurowana: treść powiadomień (z linkami) trafia do
   logów serwera (z zamaskowanym adresem odbiorcy).

## 13. Skrypty

| Skrypt                     | Opis                                                     |
| -------------------------- | -------------------------------------------------------- |
| `npm run dev`              | Serwer deweloperski.                                     |
| `npm run build` / `start`  | Build produkcyjny i uruchomienie.                        |
| `npm run lint`             | ESLint (zero ostrzeżeń).                                 |
| `npm run format:check`     | Sprawdzenie formatowania Prettier (`format` naprawia).   |
| `npm run typecheck`        | `tsc --noEmit`.                                          |
| `npm test`                 | Vitest: testy jednostkowe (bez bazy danych).             |
| `npm run test:integration` | Testy integracyjne na `TEST_DATABASE_URL`.               |
| `npm run test:all`         | Wszystkie testy.                                         |
| `npm run perf:sync`        | Pomiar wydajności synchronizacji i generowania terminów. |
| `npm run db:generate`      | Generowanie migracji z `server/db/schema.ts`.            |
| `npm run db:migrate`       | Migracje bazy aplikacji (`drizzle-kit migrate`).         |
| `npm run db:seed`          | Dane demonstracyjne.                                     |
| `npm run db:studio`        | Drizzle Studio.                                          |

## 14. Testy

| Rodzaj       | Liczba testów | Polecenie                  | Wymaga bazy               |
| ------------ | ------------- | -------------------------- | ------------------------- |
| Jednostkowe  | 73            | `npm test`                 | nie                       |
| Integracyjne | 47            | `npm run test:integration` | tak (`TEST_DATABASE_URL`) |

- **Jednostkowe** (`lib/**/*.test.ts`, `server/**/*.test.ts`): przedziały, konflikty,
  generowanie terminów (DST w Europe/Warsaw, bufory, wyjątki, wyprzedzenie, limity, strefa
  uczestnika), ocena terminów i tygodnia, rekomendacje, walidacja, układ kalendarza, `.ics`,
  szyfrowanie i hasła.
- **Integracyjne** (`tests/integration`): usługi na prawdziwym PostgreSQL z `TEST_DATABASE_URL`
  (migrowana automatycznie, czyszczona przed każdym testem):

  | Plik                      | Zakres                                                                                                                                 |
  | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
  | `booking.test.ts`         | rezerwacja uczestnika, równoczesne rezerwacje (dokładnie jedna się udaje), constraint wykluczenia, zmiana terminu i anulowanie z linku |
  | `manual-bookings.test.ts` | ręczne spotkania, konflikty, propozycje wolnych terminów                                                                               |
  | `google.test.ts`          | freebusy z cache, zapis wydarzeń i Meet, ponawianie, `syncToken` i resynchronizacja po 410 (API Google podmienione na granicy HTTP)    |
  | `smart.test.ts`           | ocena tygodnia, zapis, zastosowanie i odrzucenie rekomendacji                                                                          |
  | `onboarding.test.ts`      | rejestracja → onboarding → typ wydarzenia                                                                                              |
  | `configuration.test.ts`   | adresy profilu, typy wydarzeń i harmonogramy dostępności (z kontrolą właściciela)                                                      |
  | `account.test.ts`         | ustawienia konta, hasło, sesje, usunięcie konta                                                                                        |
  | `proxy.test.ts`           | ochrona tras                                                                                                                           |

- **Funkcjonalne** — scenariusze akceptacyjne wykonywane ręcznie w przeglądarce na danych demo:

  | Nr  | Scenariusz                                                   | Oczekiwany wynik                                                      |
  | --- | ------------------------------------------------------------ | --------------------------------------------------------------------- |
  | F1  | Rejestracja e-mailem i przejście onboardingu                 | Konto z profilem, godzinami pracy i adresem publicznym                |
  | F2  | Połączenie Google Calendar i „Synchronizuj teraz”            | Wydarzenia z Google widoczne w kalendarzu Slotly                      |
  | F3  | Utworzenie typu wydarzenia z buforem i pytaniem              | Typ widoczny na stronie publicznej                                    |
  | F4  | Rezerwacja przez uczestnika w innej strefie czasowej         | Poprawne godziny, plik `.ics` do pobrania, wydarzenie w Google z Meet |
  | F5  | Próba rezerwacji terminu zajętego w Google                   | Termin niedostępny                                                    |
  | F6  | Zmiana terminu i anulowanie z linku uczestnika               | Rezerwacja i wydarzenie w Google zaktualizowane / usunięte            |
  | F7  | Ręczne spotkanie nachodzące na inne                          | Ostrzeżenie o konflikcie i propozycje terminów                        |
  | F8  | Zastosowanie rekomendacji w module inteligentnego planowania | Zmiana zastosowana, wynik tygodnia wzrasta                            |
  | F9  | Korzystanie z panelu na telefonie (390 px)                   | Nawigacja mobilna, czytelne widoki                                    |

Interfejs nie ma automatycznych testów w przeglądarce.

## 15. Pomiar wydajności

`npm run perf:sync` (opcje: `-- --latency=80 --sizes=100,500,1000,2500 --runs=5 --changes=10`)
mierzy na bazie `TEST_DATABASE_URL` pełną i przyrostową synchronizację kalendarza, freebusy z cache
i bez oraz generowanie terminów na 30 dni. Google Calendar API jest symulowane z zadanym opóźnieniem
sieci na zapytanie, więc wyniki są powtarzalne. Skrypt wypisuje tabele w Markdown.

**Środowisko pomiaru:** baza PostgreSQL w Neon (gałąź `test`), aplikacja uruchomiona lokalnie
(Node.js 25), więc każde zapytanie SQL przechodzi przez internet do Neon. Symulowane opóźnienie
Google API: 80 ms na zapytanie. Wartości to mediany z 5 powtórzeń. Kalendarz testowy: 4 spotkania
dziennie, wydarzenia od 30 dni wstecz.

### Pełna synchronizacja kalendarza

| Wydarzeń w kalendarzu | Zapisanych w bazie | Zapytań do Google | Czas (mediana) | Na wydarzenie |
| --------------------: | -----------------: | ----------------: | -------------: | ------------: |
|                   100 |                100 |                 2 |         653 ms |        6,5 ms |
|                   500 |                500 |                 3 |         841 ms |        1,7 ms |
|                  1000 |               1000 |                 5 |        1144 ms |        1,1 ms |
|                  2500 |               2500 |                11 |        2095 ms |        0,8 ms |

### Synchronizacja przyrostowa (`syncToken`, 10 zmienionych wydarzeń)

| Wydarzeń w kalendarzu | Zapytań do Google | Czas (mediana) | Przyspieszenie względem pełnej |
| --------------------: | ----------------: | -------------: | -----------------------------: |
|                   100 |                 2 |         608 ms |                           1,1× |
|                   500 |                 2 |         601 ms |                           1,4× |
|                  1000 |                 2 |         606 ms |                           1,9× |
|                  2500 |                 2 |         610 ms |                           3,4× |

### Zajętość (freebusy)

| Wariant                        | Zapytań do Google | Czas (mediana) |
| ------------------------------ | ----------------: | -------------: |
| Bez cache (pierwsze zapytanie) |                 1 |         243 ms |
| Z cache (TTL 2 min)            |                 0 |         111 ms |

### Generowanie wolnych terminów (30 dni, 120 zajętych bloków, 108 wolnych terminów)

| Wariant                                                  | Czas (mediana) |
| -------------------------------------------------------- | -------------: |
| Sam algorytm `generateSlots` (CPU)                       |         7,3 ms |
| Pełna ścieżka `availableSlots` (baza + freebusy z cache) |         157 ms |

### Wnioski

- **Synchronizacja przyrostowa ma stały koszt** (ok. 0,6 s i 2 zapytania do Google) niezależnie od
  wielkości kalendarza, podczas gdy pełna synchronizacja rośnie liniowo z liczbą wydarzeń
  (strony po 250 pozycji). Przy 2500 wydarzeniach jest 3,4× szybsza, a różnica rośnie wraz
  z kalendarzem.
- **Koszt jednostkowy pełnej synchronizacji maleje** z 6,5 ms do 0,8 ms na wydarzenie, bo stałe
  narzuty (lista kalendarzy, połączenie z bazą) rozkładają się na więcej wydarzeń, a zapis odbywa
  się paczkami.
- **Cache freebusy** eliminuje zapytanie do Google i skraca odczyt zajętości o ok. 54%. Pozostały
  czas to odczyt z bazy.
- **Algorytm generowania terminów nie jest wąskim gardłem:** 7 ms na 30 dni. Ponad 95% czasu
  pełnej ścieżki to opóźnienie sieci do bazy danych.
- W tym pomiarze dominuje opóźnienie sieci między lokalnym komputerem a Neon. Na Vercel funkcje
  działają w tym samym regionie co baza, więc czasy operacji bazodanowych w produkcji będą
  niższe. Dla porównania ten sam pomiar na lokalnej bazie w pamięci dał 1045 ms dla pełnej
  synchronizacji 2500 wydarzeń, 185 ms dla przyrostowej i 15 ms dla pełnej ścieżki generowania
  terminów.

## 16. Bezpieczeństwo

- Sekrety wyłącznie ze zmiennych środowiskowych, walidowane przy starcie, nigdy nie trafiają do
  klienta ani logów. Logi nie zawierają danych osobowych.
- Tokeny OAuth szyfrowane AES-256-GCM; hasła jako scrypt; tokeny resetu i linki uczestników jako
  skróty SHA-256, jednorazowe i z terminem ważności.
- Każda akcja i endpoint: walidacja Zod, sprawdzenie sesji i właściciela zasobu, typowany wynik bez
  wewnętrznych błędów. Limity prób w bazie (`rate_limits`).
- Nagłówki bezpieczeństwa (CSP, HSTS, `frame-ancestors 'none'`, `nosniff`, Referrer-Policy,
  Permissions-Policy) w `next.config.ts`. CSRF chronią Auth.js i Server Actions.
- Moduły serwerowe importują `server-only`, więc nie mogą trafić do paczki klienta.

## 17. Ryzyka i sposób ich rozwiązania

| Ryzyko / problem                                 | Rozwiązanie                                                                                                       |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Podwójna rezerwacja przy jednoczesnych żądaniach | Ponowne sprawdzenie w transakcji + constraint wykluczenia; błąd `23P01` zamieniany na komunikat z 3 alternatywami |
| Zmiany i limity Google Calendar API (429, 5xx)   | Klient na oficjalnym REST API, ponawianie z wykładniczym opóźnieniem, testy z API podmienionym na granicy HTTP    |
| Wygaśnięcie lub cofnięcie autoryzacji OAuth      | Odświeżanie tokenu przed wygaśnięciem i po `401`; przy `invalid_grant` status `disconnected` i baner w panelu     |
| Wygaśnięcie tokenu synchronizacji (`410 Gone`)   | Automatyczna pełna resynchronizacja kalendarza                                                                    |
| Nieudany zapis rezerwacji do Google              | Status `failed` i ponawianie przez cron; deterministyczne ID wydarzenia zapobiega duplikatom                      |
| Błędy stref czasowych i zmiany czasu (DST)       | Czas w UTC, reguły jako minuty dnia lokalnego, iteracja po dniach lokalnych, testy dla Europe/Warsaw              |
| Wydajność przy większej liczbie danych           | Cache freebusy, synchronizacja przyrostowa, paginacja listy spotkań, indeksy w bazie                              |

## 18. Ograniczenia

- Obsługiwany jest wyłącznie Google Calendar.
- Zmiana lub usunięcie wydarzenia Slotly bezpośrednio w Google nie zmienia rezerwacji; takie
  wydarzenie jest traktowane wyłącznie jako zajętość.
- Interfejs nie ma automatycznych testów w przeglądarce.
- Cykliczna synchronizacja kalendarzy działa raz dziennie (limit planu Vercel Hobby).
- E-maile nie są wysyłane do odbiorców: treść powiadomień trafia do logów serwera.
- Brak przypomnień przed spotkaniem.

## 19. Kierunki rozwoju

- obsługa innych dostawców kalendarzy (Microsoft Outlook, Apple iCloud / CalDAV);
- integracja z innymi platformami wideokonferencji (Zoom, Microsoft Teams);
- wysyłka e-maili przez zewnętrznego dostawcę (np. Resend, Amazon SES);
- przypomnienia e-mail i SMS przed spotkaniem;
- spotkania zespołowe (dostępność wielu organizatorów, przydział rotacyjny);
- uczenie preferencji na podstawie historii rezerwacji;
- testy end-to-end interfejsu (np. Playwright);
- aplikacja mobilna.

## 20. Bibliografia

1. Next.js Documentation, Vercel. <https://nextjs.org/docs>
2. React Documentation, Meta. <https://react.dev>
3. Auth.js Documentation. <https://authjs.dev>
4. Drizzle ORM Documentation. <https://orm.drizzle.team/docs/overview>
5. PostgreSQL Documentation: Exclusion Constraints.
   <https://www.postgresql.org/docs/current/ddl-constraints.html#DDL-CONSTRAINTS-EXCLUSION>
6. PostgreSQL Documentation: Range Types. <https://www.postgresql.org/docs/current/rangetypes.html>
7. PostgreSQL Documentation: btree_gist. <https://www.postgresql.org/docs/current/btree-gist.html>
8. Google Calendar API Reference. <https://developers.google.com/calendar/api/v3/reference>
9. Google Calendar API: Synchronize resources efficiently.
   <https://developers.google.com/calendar/api/guides/sync>
10. Google Identity: Using OAuth 2.0 for Web Server Applications.
    <https://developers.google.com/identity/protocols/oauth2/web-server>
11. RFC 6749: The OAuth 2.0 Authorization Framework. <https://datatracker.ietf.org/doc/html/rfc6749>
12. RFC 5545: Internet Calendaring and Scheduling Core Object Specification (iCalendar).
    <https://datatracker.ietf.org/doc/html/rfc5545>
13. RFC 7914: The scrypt Password-Based Key Derivation Function.
    <https://datatracker.ietf.org/doc/html/rfc7914>
14. NIST SP 800-38D: Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM).
    <https://csrc.nist.gov/pubs/sp/800/38/d/final>
15. OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org>
16. Neon Documentation. <https://neon.com/docs>
17. Vercel Documentation: Cron Jobs. <https://vercel.com/docs/cron-jobs>
18. Zod Documentation. <https://zod.dev>
19. date-fns Documentation. <https://date-fns.org>
20. Tailwind CSS Documentation. <https://tailwindcss.com/docs>
21. Vitest Documentation. <https://vitest.dev>
