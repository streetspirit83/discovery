# Greta: Texte je Region im Markttag-Eintrag

Stand 30.12.2026. Ergänzung für die geplante Aufgabe „Greta · Markttag: Termine und News“ (werktags 8:45 Uhr New York).
Seit 30.12.2026 im Aufgabentext eingesetzt; `push.mjs` prüft das Feld mit `ui/lib/region-notes.js`.

## Schritt 4, zusätzliche Recherche
- Je Region USA und Europa: Was bewegt den Markt heute, wie breit (Sektoren, große gegen kleine Werte), welches Trendthema der letzten Tage läuft weiter, dreht oder verliert Kraft?
- Neue Themen: Was kam in den letzten fünf Handelstagen nicht vor? Dazu die eigenen Einträge der letzten Tage ansehen (Logs von `market-briefing.yml`, PAYLOAD mit `"kind":"daily"`)
  und `news_theme_check` in „Discovery Rankings.json“ (Feld `first` = Tag der ersten Meldung). Folge für Sektoren und geltende Thesen (`sector_desk.hypo`) einordnen.

## Schritt 5, zusätzliches Feld im Eintrag
`"regions":[{"key":"us"|"eu","lage","trend","folge","neu":[{"term","since"}]}]`, USA und Europa, je Zeile ein bis zwei kurze Sätze, höchstens 220 Zeichen.
- `lage` (Pflicht): was den Markt bewegt und wie breit. Keine Aufzählung von Indexständen, die zeigt die App selbst.
- `trend`: Trendthema mit klarer Aussage (läuft weiter, dreht, verliert Kraft) und Beleg. Ohne belegtes Trendthema weglassen.
- `folge`: welche Sektoren es trifft und ob es eine geltende These stützt oder schwächt; ohne Bezug „noch keine These betroffen“.
- `neu`: höchstens 3 Begriffe je Region, die wörtlich in den drei Zeilen stehen. Nur Themen, die in den fünf Handelstagen vor `since` nicht vorkamen; `since` = Tag der ersten Meldung
  laut Quelle, frühestens der Handelstag vor DAY. Im Zweifel weglassen. Die App fettet diese Begriffe, sonst nichts: keine Sternchen im Text.
- Nur Belegtes schreiben, Quellen in `sources`. Fehlt für eine Region eine verlässliche Quelle, die Region weglassen; die App zeigt dann die automatischen Themen.

## Schritt 6
Lehnt das Speichern `regions` zweimal ab, das Feld weglassen, den übrigen Eintrag speichern und das im Ergebnis nennen.
