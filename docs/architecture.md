# Architektura Slotly

## Moduły

| Katalog            | Odpowiedzialność                                                                                                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app/`             | Trasy App Router: `/` (przekierowanie do panelu lub logowania), logowanie, onboarding, panel `/app/*`, publiczne strony `/[slug]`, linki uczestnika `/booking/[token]`, route handlery `/api/*`. |
| `components/`      | UI: prymitywy w `components/ui` (bez zewnętrznej biblioteki), komponenty funkcjonalne w katalogach według obszaru.                                                                               |
| `lib/scheduling/`  | Czysta logika domenowa bez I/O: przedziały, konflikty, generowanie terminów, ocena terminów i tygodnia, rekomendacje, wagi.                                                                      |
| `lib/validation/`  | Schematy Zod współdzielone przez formularze i akcje.                                                                                                                                             |
| `lib/`             | Formatowanie dat (pl, 24h), strefy czasowe, `env()`, typ `Result`, `.ics`.                                                                                                                       |
| `server/actions/`  | Server Actions: walidacja, sesja, limit prób, wywołanie usługi, `revalidatePath`, efekty uboczne w `after()`.                                                                                    |
| `server/services/` | Logika aplikacji: rezerwacje, dostępność, typy wydarzeń, inteligentne planowanie, pulpit, konto.                                                                                                 |
| `server/google/`   | Klient Google Calendar na `fetch`: odświeżanie tokenów, ponawianie 429/5xx, freebusy z cache, zapis wydarzeń, synchronizacja.                                                                    |
| `server/auth/`     | Auth.js (Google + e-mail/hasło), scrypt, pomocnicze funkcje sesji.                                                                                                                               |
| `server/db/`       | Schemat Drizzle, migracje, klient (`pg` Pool, Neon), seed.                                                                                                                                       |
| `server/email/`    | Szablony wiadomości; `EmailSender` wypisuje je w logach serwera (z zamaskowanym adresem), bez wysyłki.                                                                                           |
| `proxy.ts`         | Ochrona tras `/app` i `/onboarding`, przekierowania dla zalogowanych.                                                                                                                            |

Wszystkie moduły w `server/` importują `server-only`, więc nie mogą trafić do paczki klienta.

## Przepływ danych

### Rezerwacja przez uczestnika

```mermaid
sequenceDiagram
  participant U as Uczestnik
  participant P as /[slug]/[eventSlug]
  participant A as Server Action
  participant S as server/services/booking
  participant G as Google Calendar
  participant D as PostgreSQL

  U->>P: wybór dnia i godziny
  P->>S: availableSlots (reguły, wyjątki, rezerwacje, freebusy)
  U->>A: formularz (Zod + limit prób)
  A->>S: createPublicBooking
  S->>G: świeże freebusy (cache 2 min)
  S->>D: transakcja: findConflicts + insert
  D-->>S: 23P01 przy wyścigu (constraint wykluczenia)
  S-->>A: ok lub „Termin został właśnie zajęty” + 3 alternatywy
  A->>A: after(): wydarzenie w Google (Meet), e-maile, .ics
  A-->>U: /booking/[token]?created=1
```

Ochrona przed podwójną rezerwacją ma dwie warstwy. Pierwsza to ponowne sprawdzenie konfliktów
w transakcji, z aktualnymi danymi z Google; ona też pilnuje buforów. Druga to constraint wykluczenia
`EXCLUDE USING gist (host_id WITH =, tstzrange(start_at, end_at, '[)') WITH &&)` dla rezerwacji
potwierdzonych i oczekujących. Gdy dwie transakcje wystartują jednocześnie, druga dostaje błąd
`23P01`, mapowany na komunikat z alternatywnymi terminami z `rankSlots`.

### Akcje organizatora

Panel `/app` to komponenty serwerowe, które czytają dane przez usługi. Mutacje idą przez Server
Actions, które zwracają `{ ok: true, data } | { ok: false, error, fieldErrors? }` i nigdy nie
ujawniają wewnętrznych błędów. Po zapisie akcja wywołuje `revalidatePath("/app", "layout")`,
a efekty zewnętrzne (Google, e-mail) wykonuje w `after()`, żeby nie blokować odpowiedzi.
Nieudany zapis do Google oznacza rezerwację statusem `failed` i jest ponawiany przez cron.

## Model danych

```mermaid
erDiagram
  users ||--o| profiles : ma
  users ||--o| password_credentials : ma
  users ||--o{ accounts : "OAuth"
  users ||--o{ sessions : ma
  users ||--o{ password_reset_tokens : ma
  users ||--o{ availability_schedules : ma
  availability_schedules ||--o{ availability_rules : "reguły tygodniowe"
  availability_schedules ||--o{ availability_overrides : "wyjątki dat"
  users ||--o{ event_types : ma
  event_types }o--o| availability_schedules : używa
  event_types ||--o{ event_type_questions : ma
  users ||--o{ bookings : organizuje
  event_types |o--o{ bookings : typ
  bookings ||--o{ booking_answers : ma
  bookings ||--o{ booking_tokens : "linki uczestnika"
  users ||--o| calendar_connections : "Google"
  calendar_connections ||--o{ connected_calendars : ma
  connected_calendars ||--o{ external_events : "zsynchronizowane"
  calendar_connections ||--o{ freebusy_cache : cache
  users ||--o| scheduling_preferences : ma
  users ||--o{ recommendations : ma

  users {
    text id PK
    text email UK
    text name
  }
  profiles {
    text user_id PK
    text slug UK
    text time_zone
    bytea avatar
  }
  bookings {
    uuid id PK
    text host_id FK
    timestamptz start_at
    timestamptz end_at
    enum status
    text google_event_id
  }
  booking_tokens {
    uuid id PK
    uuid booking_id FK
    text token_hash UK
    enum purpose
    timestamptz expires_at
  }
  calendar_connections {
    uuid id PK
    text user_id FK
    text refresh_token_encrypted
    enum status
  }
  connected_calendars {
    uuid id PK
    text google_calendar_id
    bool check_conflicts
    bool is_write_target
    text sync_token
  }
  external_events {
    uuid id PK
    uuid calendar_id FK
    text google_event_id
    timestamptz start_at
    bool slotly_focus_block
  }
  recommendations {
    uuid id PK
    text user_id FK
    text fingerprint
    enum kind
    jsonb payload
    enum status
  }
  rate_limits {
    text key PK
    timestamptz window_start
    int count
  }
```

Zasady:

- Wszystkie znaczniki czasu to `timestamptz` w UTC. Strefa czasowa jest prezentacją
  (profil organizatora, wybór uczestnika).
- Reguły dostępności są zapisane jako minuty dnia w strefie harmonogramu, dzięki czemu przy zmianie
  czasu 9:00 pozostaje 9:00.
- Tokeny OAuth są szyfrowane (AES-256-GCM, `TOKEN_ENCRYPTION_KEY`). Tokeny resetu hasła i linki
  uczestników są przechowywane jako skróty SHA-256.
- Usunięcie użytkownika kaskadowo usuwa wszystkie jego dane.

## Strategia synchronizacji z Google Calendar

**Kierunek Slotly → Google.** Slotly jest źródłem prawdy dla rezerwacji. Każde utworzenie, zmiana
lub anulowanie rezerwacji zapisuje wydarzenie w kalendarzu docelowym:

- wydarzenie ma deterministyczne ID wyliczone z ID rezerwacji, więc ponowienie nie tworzy duplikatu;
- konferencja Google Meet jest tworzona z idempotentnym `requestId`;
- uczestnik jest gościem wydarzenia, a `sendUpdates=all` pozwala Google wysłać zaproszenie;
- `extendedProperties.private.slotlyBookingId` pozwala rozpoznać wydarzenie przy synchronizacji.

**Kierunek Google → Slotly.** Zajętość z wybranych kalendarzy jest importowana do `external_events`:

- pierwsza synchronizacja pobiera wydarzenia od 30 dni wstecz i zapisuje `nextSyncToken`;
- kolejne pobierają tylko zmiany przez `syncToken`; odpowiedź `410 Gone` wymusza pełną
  synchronizację;
- wydarzenia anulowane są usuwane, a pozostałe aktualizowane przez upsert;
- odznaczenie kalendarza usuwa jego wydarzenia i token.

**Kiedy działa synchronizacja:**

- przy logowaniu przez Google i po zmianie ustawień kalendarzy;
- po kliknięciu „Synchronizuj teraz”;
- raz dziennie o 6:00 UTC przez Vercel Cron (`/api/cron/sync`, limit planu Hobby), maksymalnie
  20 połączeń na uruchomienie, zaczynając od najdawniej synchronizowanych.

**Freebusy w chwili rezerwacji.** Niezależnie od synchronizacji, przy generowaniu terminów
i w transakcji rezerwacji Slotly pyta `freeBusy` o świeże dane. Odpowiedź jest buforowana przez
2 minuty i unieważniana po każdym zapisie.

**Tokeny i błędy.** Access token jest odświeżany przed wygaśnięciem i po odpowiedzi `401`. Błędy
429 i 5xx są ponawiane z wykładniczym opóźnieniem. Gdy refresh token zostanie cofnięty
(`invalid_grant`), połączenie dostaje status `disconnected`, a panel pokazuje baner „Połącz
ponownie”.

**Ograniczenia.** Zmiana lub usunięcie wydarzenia Slotly bezpośrednio w Google nie zmienia
rezerwacji. Takie wydarzenie jest traktowane wyłącznie jako zajętość, a modele dnia w module
inteligentnego planowania pomijają bloki pokryte przez rezerwację, żeby nie liczyć ich dwa razy.
