# KI-Team: Wochensitzung und Musterdepot

Seit 01.01.2027 (Auftrag David). Konzept: Projekt-Doc `claude/investment-team-konzept.md`. Das Depot ist ein Test ohne echtes Geld, keine Kaufempfehlung.

## Rollen
Nora Bilanz · Greta Sektorlage und Beschluss · Leila Vorauswahl · Henrik Firma und Preis (2–3 Jahre) · Viktor Trend und Timing · Ruben Zahlen und Ereignisse · Clara Gegenprüfung. Henrik, Viktor, Ruben und Clara urteilen in getrennten Läufen.

## Musterdepot (`docs/musterdepot.json`)
| Art | Plätze | Gewicht | Aufnahme | Ende |
|---|---|---|---|---|
| trade | 8 | 5 % | Handelsregel „günstig“, Viktor dafür | −15 %, Bruchkurs oder 63 Handelstage |
| anlage | 9 | 5 % | Substanz ab 67, Henrik dafür | nur wenn der Bruch im Geschäft eintritt |
| spekulativ | 3 | 2,5 % | Top 3 je Woche: Chance auf +20 % in 15 Handelstagen (`move-odds.js`) und ein konkreter Auslöser | +20 %, −15 % oder 15 Handelstage |

Der Rest zählt als MSCI World. Einstieg zum Schluss des nächsten Handelstags, über `limit` verfällt die Idee. Höchstens 3 neue Ideen aus trade und anlage je Woche, dazu die Top 3 spekulativ; ohne freien Platz wird der Vorschlag nur genannt.
Gewichte und Ausstiegsregeln sind gesetzt, nicht im Rückblick geprüft. Ziel: MSCI World plus 8 Prozentpunkte im Jahr über drei Jahre, unter 3 verfehlt.

## Belege
„Dafür“ braucht eine selbst gelesene Firmenmeldung. Clara hat ein Veto bei: gesperrt oder nicht bei LS, widersprüchliche Daten, kein messbarer Bruch, Trade mit Zahlen binnen 5 Handelstagen, Sektor über 25 %.

## Werkzeuge
`node tools/ki-team/scan.mjs` (Vorauswahl, nur lesen) · `node tools/ki-team/depot.mjs [--write]` (Bilanz) · `adapter-market-scan.yml` mit `symbols` (Titel in die Inbox).
