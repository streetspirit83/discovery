# Themen-Signal (Viktor, Jonas, Greta, 23.12.2026)

Frage: Läuft ein Geschäftsthema besser oder schlechter als der Markt, und passt das Geschäft dazu? Ergebnis ist ein Journal
und eine Prüfliste für Gretas Thesen. Es ist kein Kaufsignal und fließt nicht in den Score.

## Rechnung

Verglichen wird der gewichtete Median des Themenkorbs mit dem Median aller Titel (USA und Europa ab 1 Mrd. USD).

| Teil | Werte und Schwellen | Ergebnis |
|---|---|---|
| Kurs | 1M ±1 · 3M ±2 · 6M ±3 Punkte · Anteil über SMA200 ±5 | stark ab +2 Stimmen, schwach ab −2 |
| Geschäft | Umsatzwachstum 12M ±2 · letztes Quartal minus 12M ±1 · Umsatzüberraschung ±0,5 | Mehrheit der Stimmen |

Unter Gewicht 8 gilt ein Thema als zu klein. „Stabil“ heißt: gleiches Zeichen in mindestens 80 % von 400 Stichproben.
Die Schwellen sind gesetzt, nicht optimiert.

## Zuordnung

- ETF-Titel zählen voll. Liefert ein ETF mindestens 10 Titel, zählt die Textsuche nur halb.
- Ohne ETF zählt das Hauptthema voll, ein Nebenthema halb.
- Nur Fonds, die ein Thema eng treffen; die weggelassenen stehen mit Grund in `sources.mjs`.
- Umsatzanteile je Geschäftsfeld fehlen. Mischkonzerne stecken deshalb in mehreren Themen.

## Rückblick vom 23.12.2026

Nur der Kursteil, vereinfacht, heutige Titel und Körbe. Median der Überrendite je Thema:

| Stichtag | Kurs war stark | Kurs war schwach |
|---|---|---|
| vor 1 Monat, Folgemonat | −0,9 | +2,0 |
| vor 3 Monaten, Folgequartal | +1,7 | +1,1 |

Zwei Stichtage sind zu wenig für ein Urteil. Sie stützen keinen Bonus für Rückenwind.

## Messung

Jeder Lauf misst die Körbe des Vorlaufs nach. Aus den Wochenwerten entsteht die Überrendite nach 21 und 63 Handelstagen,
erst je Lauf gemittelt, dann über die Läufe. Einschränkungen: Der Korb wird wöchentlich erneuert, Mediane sind nur näherungsweise
verkettbar, und die Läufe überlappen sich. Bis Ende März gibt es höchstens zwei bis drei Messungen über 63 Tage, das reicht nur für einen ersten Eindruck.

## Quellen

Geprüft und verworfen: Google Trends (API nur für Tester), GDELT (misst Menge, Abruf brach ab), Eurostat (Verzug, zu grob).
Offen: Auftragsbestand der US-Firmen aus SEC-XBRL (`RevenueRemainingPerformanceObligation`), Test in einer Action mit `SEC_USER_AGENT`.
