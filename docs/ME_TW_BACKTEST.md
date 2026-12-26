# Rückblick ME Fassung 2, Trendwendegefahr (TW) und 200er-Trend

Stand 25.12.2026. Code: `ui/lib/momentum-entry.js`, `trend-risk.js`, `trend200.js`, `trend-bars.js`.

**Daten:** 388 EU- und 371 US-Aktien ab 2 Mrd. Börsenwert (Zufallsauswahl), Yahoo-Tageskurse mit Volumen, 03/2018–09/2026, jeder siebte Handelstag,
rund 213.000 Fälle. Gerechnet mit den Originalfunktionen der App. Einstieg zum Schluss des Folgetags.
**Lesart:** Mehrentwicklung in 63 Handelstagen gegen alle Titel desselben Tages in Punkten; t in Klammern, ab etwa 2 auffällig (Überlappung berücksichtigt).
Einbruch = Schluss irgendwann in 63 Tagen mindestens 20 % tiefer. „Gegen ATRP“ = Unterschied zu Titeln mit ähnlicher ATRP am selben Tag.

## ME: neue gegen alte Fassung

| stark + gut | Anteil | EU 63 Tage | USA 63 Tage | Einbruch EU / USA |
|---|---|---|---|---|
| alt | 7,7 % | +0,43 (1,3) | −0,29 (−0,7) | 13,3 / 16,3 % |
| neu | 7,3 % | +0,32 (1,0) | −0,54 (−1,4) | 13,2 / 16,3 % |

Keine Fassung schlägt den Durchschnitt, die neue ist nicht besser. Einziger auffälliger Baustein: SMA200-Trend in der EU (IC 5,1, t 2,7), in den USA nicht.

## TW

| Stufe | EU 63 Tage | USA 63 Tage | Einbruch EU / USA | gegen ATRP EU / USA |
|---|---|---|---|---|
| intakt (0–24) | +0,07 (0,3) | −0,30 (−0,9) | 11,3 / 15,1 % | −0,1 / +0,1 |
| erste Ermüdung | +0,19 (0,8) | +0,12 (0,4) | 10,9 / 14,0 % | −0,6 / −1,1 |
| erhöht | +0,27 (0,9) | +0,40 (1,0) | 12,9 / 17,9 % | −0,7 / −1,5 |
| stark (ab 65) | +0,56 (1,5) | +0,26 (0,4) | 14,9 / 22,3 % | −2,1 / −2,1 |

Einbrüche nehmen mit der TW zu, aber nur, weil schwankungsstarke Titel öfter hohe Werte haben. Bei ähnlicher ATRP sind es sogar etwas weniger.
Auch ein Anstieg um mindestens 10 Punkte in 5 Tagen warnt nicht (gegen ATRP −1,0 / −0,9). Das gilt auch mit Volumen und Sektorvergleich.

## 200er-Trend

| Zustand | EU 63 Tage | USA 63 Tage | Einbruch gegen ATRP EU / USA |
|---|---|---|---|
| über, Linie steigt | +0,57 (1,9) | −0,05 (−0,2) | −0,4 / −0,4 |
| über, Linie flach | −0,85 (−2,2) | −1,11 (−2,0) | −0,6 / −1,0 |
| über, Linie fällt | −1,01 (−1,5) | +0,28 (0,4) | +0,8 / +0,7 |
| unter, Linie steigt | −0,34 (−0,6) | +0,46 (0,6) | −1,7 / −1,9 |
| unter, Linie steigt nicht | −0,94 (−2,8) | −0,26 (−0,6) | +0,9 (2,7) / +1,1 (3,0) |

Der brauchbarste Teil: Ohne Aufwärtstrend sind Einbrüche in beiden Regionen etwas häufiger, in der EU ist auch die Rendite schwächer.

## Zusammenspiel
Hoher Score, guter ME und niedrige TW: EU +0,81 (1,9), USA −0,24 (−0,4). Hoher Score ohne guten ME bei niedriger TW: EU +0,76 (2,1), USA −0,23 (−0,5).
Der Vorteil kommt also vom Momentum, nicht vom ME. (Momentum ohne Zahlen-Teil, oberstes Drittel als „hoch“.)

## Grenzen
Nur heute notierte Firmen, ohne Kosten, viele Vergleiche gleichzeitig. Nicht enthalten: Bewertung, Sektor-Thesen, Analysten, Pivots.
Die ME-Stufen 78/65/55 wurden an denselben Daten auf gleiche Häufigkeit gesetzt, nicht auf Rendite optimiert.
