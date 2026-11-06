# Algorytmy planowania

Ten dokument opisuje logikę inteligentnego planowania w Slotly. Cała logika domenowa jest czysta
(bez I/O) i znajduje się w `lib/scheduling`. Warstwa `server/services/smart` jedynie ładuje dane,
zapisuje rekomendacje i wykonuje akcje. Wszystkie wagi i progi są w jednym typowanym obiekcie
`smartConfig` (`lib/scheduling/weights.ts`).

## Model dnia

`buildDay(date, context)` (`lib/scheduling/day-model.ts`) buduje model jednego dnia lokalnego
w strefie czasowej gospodarza:

- **Godziny pracy** pochodzą z domyślnego harmonogramu dostępności (reguły tygodniowe
  i wyjątki dat). Gdy harmonogramu brak, przyjmujemy 9:00–17:00.
- **Nieobecności** to zajęte bloki trwające co najmniej `schedule.absenceMinutes` (8 h), np.
  urlop albo wydarzenie całodniowe. Są odejmowane od godzin pracy i nie liczą się jako spotkania.
- **Spotkania** to rezerwacje Slotly oraz zajęte bloki z Google Calendar. Blok z Google, który
  w całości pokrywa się z rezerwacją, jest pomijany. Dzięki temu wydarzenie zsynchronizowane
  przez samo Slotly nie jest liczone dwa razy.
- **Bloki skupienia** to wydarzenia utworzone przez Slotly jako „Czas skupienia”. Mają flagę
  `slotlyFocusBlock` w `external_events`.

Wszystkie obliczenia minut dnia używają czasu zegarowego w strefie gospodarza (`TZDate`), więc
dni ze zmianą czasu (DST) są liczone poprawnie.

**Luka skupienia** to wolny odcinek godzin pracy (bez spotkań i bloków skupienia), który trwa co
najmniej `focusMinMinutes`.

## Ocena terminu: `scoreSlot` / `rankSlots`

Plik: `lib/scheduling/scoring.ts`. Każdy czynnik zwraca wartość z zakresu 0–1 i opcjonalny
powód po polsku. Wynik końcowy to średnia ważona przeskalowana do 0–100:

```
score = round(100 · Σ wᵢ · fᵢ / Σ wᵢ)
```

| Czynnik      | Waga | Waga (tryb „around”) |
| ------------ | ---- | -------------------- |
| `preference` | 0,25 | 0,15                 |
| `buffer`     | 0,20 | 0,15                 |
| `grouping`   | 0,15 | 0,10                 |
| `load`       | 0,15 | 0,10                 |
| `focus`      | 0,15 | 0,10                 |
| `proximity`  | 0,10 | 0,40                 |

Definicje czynników:

- **preference**: 0, gdy dzień jest na liście dni do unikania. Gdy brak preferowanych okien,
  wynosi 0,5. W pozostałych przypadkach liczymy, jaka część terminu mieści się w oknie (rano,
  po południu, wieczorem), i mnożymy to przez względną wagę okna (1 lub 0,5). Bierzemy najlepsze
  okno.
- **buffer**: najbliższa luka do sąsiedniego spotkania podzielona przez `minBufferMinutes`,
  obcięta do 1. Gdy w danym dniu nie ma spotkań, wynosi 1.
- **grouping** (tylko gdy włączone grupowanie): 1, gdy najbliższe spotkanie jest w odległości
  co najwyżej `bufor + 30 min`. Potem wartość spada liniowo do 0 przez kolejne 180 min. Pusty
  dzień daje 0,5.
- **load**: 0, gdy nowe spotkanie przekroczyłoby `maxMeetingsPerDay`. W przeciwnym razie
  `1 − 0,6 · liczba/limit`.
- **focus**: `0,5 · (czas skupienia po / przed) + 0,5 · (najdłuższa luka po / przed)`. Gdy dzień
  nie ma czasu skupienia, wartość wynosi 0,6. Jeśli termin nachodzi na preferowane okno skupienia,
  a ochrona skupienia jest włączona, wartość mnożymy przez 0,6.
- **proximity**: liniowy spadek od „teraz” w ciągu 14 dni. W trybie „around” liczymy spadek od
  wskazanego terminu w ciągu 3 dni.

**Powody.** Wybieramy co najwyżej 3 powody, sortowane według wpływu. Dla powodu pozytywnego
wpływ to `w · f`, dla negatywnego `w · (1 − f)`. Gdy istnieje powód negatywny, maksymalnie 2
miejsca zajmują pozytywne, żeby kompromis był zawsze widoczny.

`rankSlots(slots, ctx, { count, exclude })` sortuje terminy malejąco według wyniku, a przy
remisie według wcześniejszej godziny. W trybie „around” (alternatywy przy konflikcie, ręczne
tworzenie spotkania) najpierw zawężamy pulę do 6 terminów najbliższych wskazanemu.

`rankSlots` jest używany w trzech miejscach:

- sekcja „Polecane” na publicznej stronie rezerwacji;
- podpowiedzi w modalu ręcznego spotkania;
- alternatywne terminy po konflikcie (błąd 23P01 lub zajęty termin).

Dodatkowo pulpit pokazuje 4 najlepsze terminy.

## Ocena tygodnia: `scoreSchedule`

Plik: `lib/scheduling/schedule-score.ts`. Najpierw każdy dzień jest podsumowywany
(`DaySummary`), potem dni są agregowane:

| Czynnik         | Waga | Wartość tygodnia                               |
| --------------- | ---- | ---------------------------------------------- |
| `focus`         | 0,30 | średnia z dni roboczych                        |
| `buffers`       | 0,25 | `1 − naruszenia / pary sąsiednich spotkań`     |
| `fragmentation` | 0,25 | średnia z dni z ≥ 2 spotkaniami                |
| `overload`      | 0,20 | średnia z dni roboczych lub dni ze spotkaniami |

Wartości dzienne:

- **focus**:
  - 1, gdy dzień ma chroniony blok skupienia o długości co najmniej `focusMinMinutes`;
  - 0,7, gdy jest tylko niechroniona luka skupienia, a ochrona jest włączona (gdy wyłączona: 1);
  - 0, gdy nie ma żadnej luki skupienia.
- **buffers**: odsetek par kolejnych spotkań, między którymi jest co najmniej `minBufferMinutes`
  przerwy.
- **fragmentation**: `1 − rozbite minuty / rozpiętość spotkań`. Rozbite minuty to luki między
  pierwszym a ostatnim spotkaniem, które są dłuższe niż bufor, ale krótsze niż minimalny blok
  skupienia. Taki czas jest zbyt krótki na głęboką pracę i zbyt długi, by uznać go za przerwę.
- **overload**: 1 w granicach limitu. Powyżej limitu `1 − nadmiar / limit`.

Wynik ma też nagłówek zależny od progów (85 / 70 / 50) oraz wskazówkę („Największy potencjał
poprawy: …”) dla najsłabszego czynnika i najgorszego dnia.

**Mapa obciążenia** (`meetingHeatmap`) dzieli dni na kubełki 2-godzinne od 8:00 do 20:00. Poziom
0–4 to zaokrąglony w górę udział minut spotkań w kubełku.

## Rekomendacje: `generateRecommendations`

Plik: `lib/scheduling/recommendations.ts`. Kandydaci są generowani, a każdy z nich ma wynik
tygodnia „przed” i „po”:

| Rodzaj               | Warunek                                                                                               | „Po”                                                                                      |
| -------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `focus_block`        | dzień bez bloku skupienia z luką ≥ `focusMinMinutes`; jest połączony kalendarz Google z prawem zapisu | przeliczenie tygodnia z dodanym blokiem (umieszczonym w preferowanym oknie, jeśli się da) |
| `add_buffer`         | sąsiednie spotkania z przerwą < `minBufferMinutes`, a typ poprzedniego spotkania ma mniejszy bufor    | szacunek: czynnik buforów = 1                                                             |
| `limit_day`          | dzień ponad `maxMeetingsPerDay` i aktywne typy wydarzeń bez (niższego) limitu                         | szacunek: czynnik przeciążenia = 1                                                        |
| `reschedule_meeting` | potwierdzone spotkanie (≥ 2 h od teraz) w dniu z problemem fragmentacji, buforów lub przeciążenia     | najlepszy wynik spośród 40 najlepiej ocenionych wolnych terminów w tym tygodniu           |

Selekcja kandydatów:

- odrzucamy kandydatów z zyskiem mniejszym niż 1 punkt;
- sortujemy malejąco według zysku;
- obowiązują limity na rodzaj: skupienie 2, przeniesienia 2, pozostałe 1;
- łącznie wybieramy maksymalnie 4.

Każda rekomendacja ma deterministyczny `fingerprint`:

- `${weekStart}:focus:${date}`
- `${weekStart}:buffer:${minuty}:${idTypów}`
- `${weekStart}:limit:${max}`
- `${weekStart}:move:${bookingId}`

Dzięki temu ponowne wejście na stronę aktualizuje istniejące wiersze zamiast tworzyć duplikaty,
a odrzucone rekomendacje nie wracają.

### Zastosowanie

`applyRecommendation` w `server/services/smart/index.ts` działa w czterech krokach:

1. **Przejęcie.** Atomowo zmienia status `proposed` na `applied`, co chroni przed podwójnym
   kliknięciem.
2. **Walidacja.** Ponownie generuje rekomendacje dla aktualnego stanu. Jeśli fingerprint już nie
   występuje, akcja jest nieaktualna.
3. **Wykonanie** zależnie od rodzaju:
   - `focus_block`: tworzy wydarzenie w Google (`sendUpdates=none`) i lokalny wpis
     `external_events`;
   - `add_buffer` / `limit_day`: aktualizuje typy wydarzeń należące do gospodarza;
   - `reschedule_meeting`:
     - spotkania utworzone przez gospodarza są przenoszone przez ten sam kod co ręczna edycja
       (transakcja, constraint wykluczenia, synchronizacja z Google, powiadomienie uczestnika);
     - rezerwacje uczestnika nie są przenoszone bez jego zgody. Gospodarz dostaje jednorazowy
       link do zmiany terminu, który może skopiować i wysłać.
4. **Zwolnienie.** Przy błędzie status wraca do `proposed`, a użytkownik dostaje ogólny
   komunikat.

## Znane ograniczenia

- Wynik „po” dla `add_buffer` i `limit_day` jest szacunkiem: zakłada pełną poprawę czynnika
  i nie symuluje przyszłych rezerwacji.
- Rodzaj `adjust_availability` jest przewidziany w schemacie, ale nie jest jeszcze generowany.
- Blok skupienia liczy się jako chroniony tylko wtedy, gdy kalendarz zapisu jest też
  kalendarzem sprawdzania konfliktów.
- Preferencje dotyczą całego konta, a nie pojedynczych typów wydarzeń.
