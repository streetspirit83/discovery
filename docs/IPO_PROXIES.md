# Ersatzwerte bei kurzer Kurshistorie (25.12.2026)

Titel wenige Wochen bis Monate nach dem Börsengang haben keine SMA200 und kein volles Jahr. Statt „—“ rechnen die neuen Indikatoren
dann mit Ersatzwerten. Logik: `ui/lib/short-history.js`.

| Indikator | Ersatz | ab |
| --- | --- | --- |
| Score neu | Momentum aus 6 Monaten (zählt 85 %), 3 Monaten (50 %) oder seit Handelsbeginn (25 %), Rest neutral | erste Tage |
| Substanz | Zahlen des letzten Geschäftsjahres statt der letzten 12 Monate, ohne Rückkäufe | sofort, wenn Zahlen da sind |
| 200er | SMA100, 50, 20 oder 10; „flach“ in breiterem Band | rund 20 Handelstage |
| ME, CRV | dieselbe Linie statt der SMA200; fehlende Bausteine werden herausgerechnet, unter 60 % Daten keine Stufe | erste Tage |
| TW | dieselbe Linie; Sektorvergleich nach Woche; unter 50 % Daten kein Wert | rund 20 Handelstage |
| +20 % / −20 % | mittlere Tagesspanne (`volatility_m`), solange die ATRP fehlt | erste Tage |
| ZielΔ | keiner, die Kursziel-Historie beginnt für alle Titel am 24.12.2026 | – |

## Wie gut trifft der Ersatz den vollen Wert? (reife Titel)

- Momentum, Rangkorrelation USA/Europa: 6 Monate 0,85/0,86 · 3 Monate 0,53/0,53 · 1 Monat 0,02/0,05. Daher die Gewichte.
- Kurs auf derselben Seite wie bei der SMA200: SMA100 85 % · SMA50 74 % · SMA20 65 %. Streuung der Steigung 1,4 · 1,9 · 2,6-fach (`SCALE`).
- Substanz, Geschäftsjahr gegen letzte 12 Monate: Korrelation 0,78 bis 0,86, mittlere Abweichung 10 bis 13 Punkte.
- Tagesspanne gegen ATRP: Median 1,04.

## Rückblick an Börsengängen 2017–2026

Echte App-Funktionen, jeder 11. Handelstag, 12. bis 199. Handelstag nach dem Start: 750 Titel USA, 468 Europa. Mehrrendite über 63 Tage gegen
den Schnitt reifer Titel. „Einbruch“ = mindestens ein Schlusskurs 20 % tiefer.

| | USA Mehrrendite | USA Einbruch | Europa Mehrrendite | Europa Einbruch |
| --- | --- | --- | --- | --- |
| alle | −3,1 % | 39 % | −1,1 % | 23 % |
| Score unter 40 | −3,0 % | 46 % | −4,1 % | 28 % |
| Score ab 60 | −1,2 % | 34 % | +0,6 % | 20 % |
| ME stark | −4,3 % | 35 % | −1,2 % | 24 % |
| ME ohne Stufe | −2,9 % | 40 % | −1,4 % | 24 % |
| TW intakt | −2,2 % | 33 % | +0,2 % | 19 % |
| TW kein Aufwärtstrend | −3,6 % | 44 % | −3,7 % | 28 % |
| 200er aufwärts | −2,1 % | 35 % | +1,4 % | 19 % |
| 200er abwärts | −3,8 % | 44 % | −3,1 % | 27 % |

- **Rendite:** keine verlässliche Vorhersage. ME „stark“ war nicht besser als „kein Einstieg“.
- **Einbruch bei gleicher ATRP:** Score unter 40 gegen ab 60 +4,4 (±3,7) Punkte USA, +4,9 (±4,7) Europa. 200er und TW nur in Europa
  (+4,2 ±3,5 und +3,8 ±3,1), ME in keiner Region.
- **−20 % in 15 Tagen:** 11–14 % gegen 10–14 % laut Tabelle (USA), 2–5 % gegen 4–6 % (Europa). Kein Zuschlag nötig.

## Grenzen

- Nur heute noch notierte Titel ab 1 Mrd. USD Börsenwert. Gescheiterte Börsengänge fehlen, die Wirklichkeit war also schlechter.
- Fenster überlappen, die Unsicherheiten sind über Titel geschätzt (Bootstrap).
- Ein erster Durchlauf nutzte versehentlich Wochen- und Monatskerzen (`range=max` bei Yahoo) und ergab einen Risiko-Zuschlag von ×1,5. Er ist verworfen.
