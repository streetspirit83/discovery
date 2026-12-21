# Markttag-Ampel · Teil-Backtest (AP6, Jonas, 21.12.2026)

Skript: `node tools/backtest/ampel.mjs [Jahre] [--json out.json]` (Yahoo chart v8, ohne Schlüssel). Es rechnet Tag für Tag
die Bausteine, die es historisch frei gibt, mit genau der App-Logik (`marketDay`): **Indextrend** (S&P 500, Nasdaq 100:
Abstand SMA200, über SMA50/SMA20, SMA50-Steigung) und **VIX**. Marktbreite, Volumen, Vorbörse und Einstiege fehlen
historisch; die Teil-Ampel ist auf diese 45 Punkte normiert (Schwellen 65/45, Deckel VIX ≥ 30 und beide Indizes unter
SMA200 wie in der App). Gemessen: S&P 500 nach 1, 5 und 21 Handelstagen ab dem Schluss des Signaltags. Die Fenster
überlappen sich, die Zahl der unabhängigen Beobachtungen ist also deutlich kleiner als n.

## Ergebnis

| Zeitraum | Farbe | Anteil | 21 T Ø | 21 T Treffer | 21 T Streuung | 21 T schlechteste 10 % |
|---|---|---|---|---|---|---|
| 5 J. (12/2021–12/2026) | grün | 61 % | +0,99 % | 68 % | 3,1 | −3,4 % |
| | gelb | 11 % | −0,41 % | 52 % | 4,7 | −7,4 % |
| | rot | 29 % | +0,94 % | 53 % | 6,4 | −8,0 % |
| | S&P > SMA200 | 75 % | +0,66 % | 64 % | 3,6 | −4,4 % |
| 9 J. (01/2018–12/2026) | grün | 63 % | +0,70 % | 68 % | 3,9 | −3,7 % |
| | gelb | 12 % | +1,23 % | 70 % | 4,5 | −5,4 % |
| | rot | 25 % | +1,82 % | 62 % | 6,7 | −7,4 % |
| | S&P > SMA200 | 80 % | +0,78 % | 68 % | 4,1 | −4,3 % |

Rangkorrelation Punkte ↔ Rendite (Spearman): 5 J. −0,01 (1 T) · −0,05 (5 T) · −0,07 (21 T); 9 J. −0,05 · −0,10 · −0,19.
Die Farbe wechselt im Schnitt alle 9–10 Handelstage.

## Was daraus folgt

1. **Trend + VIX sagen die Rendite nicht voraus.** Die Korrelation ist null bis leicht negativ: Nach schwachen Tagen mit
   hohem VIX kam im Schnitt *mehr* (Erholungen 2020, 2022, April 2025). Wer an roten Tagen nicht kauft, verpasst im Mittel
   eher Rendite.
2. **Sie trennen aber das Risiko.** Grün halbiert die Streuung und den schlechten Rand (−3,4 % statt −8 % nach 21 Tagen)
   und hat die höchste Trefferquote im 5-Jahres-Fenster. Die Teil-Ampel ist ein **Risikofilter**, kein Renditesignal.
3. **Gegen „S&P über SMA200“** bringt Grün im 5-Jahres-Fenster etwas mehr Treffer und weniger Risiko, über 9 Jahre kaum
   etwas. Die einfache Regel ist fast genauso gut.
4. **Gewichte:** Aus diesem Teil folgt keine höhere Gewichtung von Trend oder VIX. Ob Marktbreite, Volumen, Vorbörse und
   Einstiege einen Vorsprung bringen, zeigt erst die laufende Messung (Signal-Journal). Bis dahin bleiben die Gewichte von
   Ampel v2, und die Ampel wird in der App als Risiko-Ampel gelesen.

## Laufende Messung (Signal-Journal)

`ui/lib/signal-journal.js`, geführt im Monitor-Lauf (nur saubere Schlusskurse): je Handelstag Morgen-Ampel und
Momentum-Einstieg der Watchlist nach Stufe (stark · gut · nahe · lauert · übrige Watchlist). Nachgemessen nach 1 (Ampel),
5, 21 und 63 Handelstagen gegen den S&P 500 und die übrige Watchlist. Journal im monitor-Blob (`journal`, 90 Tage),
Auswertung im market-Blob (`signal_measure`). Erste belastbare Aussagen: 5 T nach ~4 Wochen, 21 T nach ~2 Monaten,
63 T nach ~4 Monaten.
