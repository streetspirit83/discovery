# Chance +20 % / Risiko −20 % in 3 Wochen

Stand 24.12.2026. Code: `ui/lib/move-odds.js`. Anzeige: Spalten „+20%“ und „−20%“ (Standard), Detail-Sheet › Entry.

**Frage:** Wie oft lag der Schlusskurs in den nächsten 15 Handelstagen mindestens einmal 20 % höher bzw. tiefer?

**Daten:** 1.429 EU- und 975 US-Aktien (Yahoo, bereinigt), 06/2000–12/2026, jeder dritte Handelstag, Börsenwert zum Zeitpunkt grob
ab 0,5 Mrd. (EU) bzw. 1 Mrd. USD. Rund 2,03 und 1,21 Mio. Fälle, zeitlich überlappend.

**Rechnung:** Häufigkeit je ATRP-Klasse und Region, dazwischen linear. Mehr Eingaben halfen nicht:

| Trennschärfe (AUC) ab 2019, geschätzt bis 2018 | EU | USA |
|---|---|---|
| nur ATRP | 0,808 | 0,829 |
| ATRP + 60-Tage-Schwankung | 0,811 | 0,832 |
| dazu Momentum, Woche, 52W-Hoch | 0,810 | 0,831 |
| Lehrbuchformel (Schwankung × √15) | 0,793 | 0,819 |

**Höhe geprüft ab 2019 (geschätzt → tatsächlich):** EU 4,2 → 5,8 · 7,9 → 9,7 · 12,1 → 14,0 · 23,7 → 27,4 %; USA 4,4 → 6,0 · 7,9 → 9,9 ·
12,4 → 15,1 · 25,6 → 29,0 %. Die Schätzung war also eher zu niedrig. Die ausgelieferte Tabelle nutzt den ganzen Zeitraum.

**Grenzen:** Nur heute noch notierte Firmen, das Risiko nach unten ist deshalb eher zu niedrig. Quartalszahlen und Nachrichten sind nicht
eingerechnet (Hinweis bei Zahlen binnen 21 Tagen). Risiko nach unten lässt sich schlechter ordnen (AUC 0,74 EU / 0,78 USA).
