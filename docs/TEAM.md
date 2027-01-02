# Team der Discovery App

David leitet das Team und entscheidet. Die vier Rollen sind geplante Aufgaben (Claude), dazu laufen GitHub Actions. Stand 19.12.2026.

Alle Ergebnisse stehen in der App unter **Briefing › Team** (Verlauf, offene Vorschläge, Aufstellung). Rollen ohne eigenen Reiter (Jonas, Mira; Viktor mit Vorschlägen) speichern dort einen `team`-Eintrag (Format in CLAUDE.md).

## Rollen

| Rolle | Auftrag | Geplante Aufgaben | GitHub Actions in ihrer Zuständigkeit |
|---|---|---|---|
| **Greta**, Investment Managerin | Märkte, Hypothesen je Sektor, Social Media (Reddit) mit Fokus auf ★-Depot und Augen-Titel | Sektor-Hypothesen, Markttag: Ampel anstossen, Termine und News (werktags 14:45), Wochenvorschau Montag, Discovery Scout (mit Reddit-Check) | upgrade-scout (Inhalt) |
| **Viktor**, Trends & Signale | Trends prüfen, Signalregeln verbessern | Trend-Check, Discovery Tagessieger, Discovery Rankings, Watchlist-Wochenrückblick | auto-rotation (Regeln) |
| **Jonas**, Daten & Quellen | Daten korrekt, aktuell, konsistent; Erfolgskontrolle; neue externe Quellen finden | Datencheck (samstags mit Wochenbericht und Quellen-Radar), Discovery Research (beide) | monitor-report, refresh-buckets, Adapter, indices-snapshot, dossier |
| **Mira**, User Interface | App schneller lesbar und einfacher | UI-Check | deploy-pages, android-app |

## Regeln

- Routinen prüfen und schlagen vor. Code, Filter und Listen ändern sich erst nach Davids Ja im Chat.
- Vorschlag: Was · Warum · Beleg · Risiko · Aufwand. Antwort: Ja, Nein oder Später.
- Jonas misst den Erfolg, nicht Viktor: Niemand bewertet seine eigenen Signale.
- Analysen, keine Kauf- oder Verkaufsempfehlungen.

## Entscheidungen

Die Routinen lesen diese Tabelle zuerst. Abgelehntes kommt nur mit neuen Belegen wieder. Einträge schreibt nur ein Chat, in dem David entschieden hat.

| Datum | Rolle | Vorschlag | Entscheidung |
|---|---|---|---|
| 17.12.2026 | Greta, Viktor | Investmenthypothesen und Trend-Check in der Sektor-Map | Ja |
| 17.12.2026 | Viktor | „Discovery Rotation Archiv/Watchlist“ pausiert (die App zeigt das Ergebnis nicht mehr an) | Ja |
| 17.12.2026 | Jonas | „Watch Ranges Alarm-Abgleich“ pausiert (`check-alerts` ist die einzige Quelle der Alarme) | Ja |
| 17.12.2026 | Jonas | Laufend prüfen, ob weitere kostenlose externe Datenquellen in die App gehören (samstags, Themenfeld reihum, Bestand in `docs/sources-backlog.md`) | Ja |
| 17.12.2026 | Jonas | Schlusskurse: Lauf während des Handels darf den Bericht nach Börsenschluss nicht blockieren; Europa-Kurse nicht vom Folgetag | Ja, umgesetzt 18.12.2026 |
| 17.12.2026 | Jonas | Londoner Titel: Kurs in Pence gegen Kursziel in Pfund (Monitor, Auto-Rotation, QE, Kursziel-Map) | Ja, umgesetzt 18.12.2026 |
| 17.12.2026 | Jonas | US-Feiertage nicht als Handelstag berichten, Aktiensplits in der Tagessieger-Messung herausrechnen | Ja, umgesetzt 18.12.2026 |
| 18.12.2026 | alle | Reiter „Team“ im Briefing: alle Erkenntnisse der Routinen an einem Ort; Jonas und Mira speichern dafür einen Team-Eintrag | Ja, umgesetzt 18.12.2026 |
| 18.12.2026 | Greta | Scout prüft Social Media (Reddit, ApeWisdom + Websuche), Schwerpunkt ★-Depottitel, dann Augen-Titel | Ja, umgesetzt 18.12.2026 |
| 19.12.2026 | Jonas | Wiederholung bei Netzfehlern im Speicherzugriff von Auto-Rotation und Monitor-Bericht (`tools/lib/fetch-retry.mjs`) | Ja, umgesetzt 19.12.2026 |
| 19.12.2026 | Jonas | Tagessieger-Prüfung mit Vergleichsgruppe „Top N nach Score“ (`reviewPicks`: `top_score`, `ai_vs_score_5d`) | Ja, umgesetzt 19.12.2026 |
| 19.12.2026 | Jonas | Quelle SEC EDGAR: 8-K/6-K-Pflichtmeldungen der US-Titel aus Watchlist und Depot (Monitor-Lauf, News-Tab, Doc) | Ja, umgesetzt 19.12.2026 |
| 19.12.2026 | Jonas | Samstags bekommt jeder neue Befund (hoch/mittel) gleich einen eigenen Vorschlag mit Code-Stelle; was nicht in die drei Plätze passt, kommt nächsten Samstag zuerst | Ja, Routine angepasst 19.12.2026 |
| 20.12.2026 | Mira | Sektor-Map: Hilfetext hinter ⓘ, Sektor-Outlook eingeklappt wie das Cluster-Rad (Baum auf dem Handy bei 379 statt 777 px) | Ja, umgesetzt 20.12.2026 |
| 20.12.2026 | Mira | Sektor-Map auf dem Handy: Detailkopf ohne abgeschnittenen Namen („In Tabelle öffnen“ in eigener Zeile), Detail ohne Baum-Einrückung | Ja, umgesetzt 20.12.2026 |
| 20.12.2026 | Mira | Viktors Trend-Urteil in der Kopfzeile der Hypothese, „Trend widerspricht“ in der Baumzeile | Ja, umgesetzt 20.12.2026 |
| 20.12.2026 | David | Vollbild für alle Matrix-Grafiken, Karten, Treemaps und Bäume (`ui/lib/fullscreen.js`); Portfolio: Treemap auf dem Desktop kleiner links neben den Karten, mit Vollbild | Ja, umgesetzt 20.12.2026 |
| 20.12.2026 | Greta, Viktor, Jonas | Sektor-Hypothesen: alle Sektoren, Marktdaten statt nur eigener Titel, messbare Bruchpunkte und Messung gegen MSCI World | Ja (David), Datenteil umgesetzt 20.12.2026; neue Darstellung wartet auf Abstimmung |
| 21.12.2026 | Viktor, Mira | Qualitäts-Einstieg zum Momentum-Einstieg (ME) umgebaut: frisch gedreht, Chance-Risiko bis zum Widerstand, kurzfristiges Momentum, relative Stärke/Sub-Sektor, nicht heiß gelaufen; alter QE als Stufe „lauert“; Spalte „ME“ in der Standardansicht | Ja, umgesetzt 21.12.2026 |
| 21.12.2026 | David, Viktor, Greta | Projekt „Score schärfen“: Morgen-Briefing und Ziel-4-Routine werden zur Routine „Markttag“ (Ampel vor der US-Eröffnung, regelbasiert aus eigenen Daten, `market-day.yml`); Greta entwickelt fortlaufend neue Sektor-Thesen (Auslöser, Kettenformat, Deckel) | Ja; Ampel-Rechnung umgesetzt 21.12.2026, Anzeige und Thesen-Routine folgen |
| 21.12.2026 | David, Greta, Mira | Briefing-Reiter „Heute“ statt „Tag“: Ampel-Karte, Bausteine, Termine, ME-Kandidaten, Rückenwind, News mit Bezug, Rückblick zugeklappt; Greta schreibt werktags 14:52 nur noch Termine und News (Morgen-Briefing 7:07 entfällt), Kandidaten vorerst nur ME | Ja, umgesetzt 21.12.2026 |
| 21.12.2026 | David, Greta | Thesen v2 (AP3): Kettenformat Treiber → Wirkung → Profiteure/Verlierer → Bestätigung → Bruch, Auslöser = auffällige Sub-Sektoren ohne These, Deckel 3 neu je Woche und 15 aktive Sub-Sektor-Thesen, Zustand intakt/schwächer/widerlegt täglich im Monitor-Lauf | Ja, umgesetzt 21.12.2026 |
| 21.12.2026 | David, Jonas, Viktor, Mira, Greta | Live-Ampel im Browser statt Netlify-Function: während des US-Handels alle 15 min bei offenem Reiter, Indextag statt Vorbörse, Hysterese 3 Punkte, Morgen-Ampel bleibt die gemessene, Live-Schlagzeilen ohne KI | Ja, umgesetzt 21.12.2026 |
| 21.12.2026 | David, Viktor, Jonas | Ampel v2 nach externer kritischer Prüfung: Breite und Volumen aus dem ganzen US-Markt, Indextrend graduell mit SMA50-Steigung, Vorbörse/Indextag 10 statt 15, Breite 30, Einstiege als Anteil, VIX-Sprung differenziert, bei ≥ 15 fehlenden Punkten höchstens gelb, Trend über 5/20 Tage. Gewichte erst nach Teil-Backtest (5 J. gegen SMA200-Signal) und Messung 5/21/63 Tage festlegen (mit AP6) | Ja, Schritt 1 umgesetzt 21.12.2026 |
| 21.12.2026 | David, Mira, Viktor | Markets › Markt: Treemap standardmässig aus dem ganzen Markt (Daten wie Markets (TV), einmal je Sitzung geteilt) mit Drill-down bis zum Unternehmen, Fläche = Börsenwert, Farbe = gewichtete Performance inkl. 1T, Import über das Prüffenster; Bestand bleibt per Schalter. Rückenwind/Gegenwind der Ampel aus dem ganzen US-Markt nach Börsenwert, Ampelpunkte unverändert | Ja, umgesetzt 21.12.2026 |
| 21.12.2026 | David, Jonas, Viktor | AP6 gestartet: Teil-Backtest Trend + VIX über 5 und 9 Jahre (kein Renditesignal, aber Risikofilter, siehe docs/AMPEL_BACKTEST.md), Ampel-Gewichte bleiben; Signal-Journal im Monitor-Lauf misst Ampel und Momentum-Einstieg nach 1/5/21/63 Handelstagen. Markets › Markets (TV) entfällt | Ja, umgesetzt 21.12.2026 |
| 22.12.2026 | David, Mira | Tagessieger im Briefing › Heute unter den Einstiegskandidaten (Rang, Setup, Score, Begründung) | Ja, umgesetzt 22.12.2026 |
| 22.12.2026 | Jonas | Monitor-Vortag nach Handelstag statt UTC-Datum: Score-Deltas, MACD-Dreher und SMA-Kreuzungen rechneten montags gegen einen Refresh mitten im US-Handel (21.12.: 63 von 660 Deltas passten zum Freitag); `tools/monitor-report/snapshots.mjs` | Ja (David), umgesetzt 22.12.2026 |
| 22.12.2026 | David, Greta | Greta stösst die gemessene Ampel um 8:45 Uhr New York selbst an, weil der GitHub-Zeitplan Stunden zu spät startet; Zeitplan bleibt Reserve | Ja, Routine angepasst 22.12.2026 |
| 22.12.2026 | David, Mira | Briefing › Heute: drei Ampeln (Asien/Europa, US-Vorbörse, US-Börse) und Marktdaten-Kacheln, die in den passenden App-Bereich springen; TV-Schlagzeilen öffnen ChatGPT mit App-Daten statt Google | Ja, umgesetzt 22.12.2026 |
| 23.12.2026 | David, Viktor, Mira | Live-Dynamik je Aktie aus VWAP-Abstand und relativem Volumen: Spalte „Dyn“ in der Live-Ansicht, Dynamik-Matrix über das ganze Universum im Briefing › Heute (zugeklappt, Farbe = Bias-Ring, Rahmenauswahl in die Tabelle); nicht im ME verrechnet. Schwellen aus einem ruhigen Handelstag, Jonas prüft sie nach ein bis zwei normalen Wochen | Ja, umgesetzt 23.12.2026 |
| 23.12.2026 | Mira | Briefing: Reiter „Watchlist“ heisst „Watch“ (lief am Handy in „Scout“); „Punkte der US-Ampel“ zugeklappt als „Wie gerechnet?“ in der Ampel-Karte (Heute am Handy 1.520 statt 2.501 px hoch). Rückenwind mit kurzen Sektornamen: Nein; stattdessen Länderflagge aus der ISIN vor der ISIN im Detail-Sheet und als wählbare Spalte „Land“ (alphabetisch sortierbar) | Ja (David), umgesetzt 23.12.2026 |
| 23.12.2026 | David, Mira | Mehrfachauswahl per langem Drücken auf die Spalten „Setup“ und „Land“; Zoom in der Dynamik-Matrix (zwei Finger, Mausrad, Lupe) | Ja (David), umgesetzt 23.12.2026 |
| 23.12.2026 | Viktor | Matrix-Farbe statt Bias: Vorschläge Momentum-Einstieg (empfohlen), Stärke zum Sektor, Setup, Überhitzung | Momentum-Einstieg: Ja (David), umgesetzt 23.12.2026 |
| 23.12.2026 | David, Viktor, Jonas, Greta | Themen-Signal klein: Wochenlauf, Journal und Prüfliste für Greta (schwacher Kurs, starkes Geschäft), Zuordnung über ETF-Bestände, Umsatzüberraschung als dritter Geschäftswert; keine Anzeige, nicht im Score, neue Entscheidung nach 63 Handelstagen (Anfang April 2027). Google Trends, GDELT und Eurostat: Nein. SEC-Auftragsbestand: Test folgt | Ja (David), umgesetzt 23.12.2026 |
| 23.12.2026 | David, Mira | Themen-Radar in der Sektor-Map: Prüfliste · Rückenwind · Gegenwind aus dem Themen-Signal, Banken-Themen zusammengefasst, Sprung zur These; weiterhin nicht im Score | Ja (David), umgesetzt 23.12.2026 |
| 24.12.2026 | Jonas | Markttag-Ampel holt die TV-Daten von Watchlist und Archiv selbst frisch statt aus den Buckets (Bucket-Refresh startete seit 16.12. täglich 6–8 h zu spät, Einstiege kamen aus US-Intraday-Daten); `tools/market-day/run.mjs` | Ja (David), umgesetzt 24.12.2026 |
| 25.12.2026 | Greta, Mira | Sechs Handelsregeln mit Rangfolge als Anzeige im Detail › Trend, Marktlage USA/Europa im Briefing › Heute; Trend-Tab kompakt mit aufklappbaren Zeilen (Handy zugeklappt rund 550 statt 4.900 px) | Ja (David), ohne vorherigen Rückblick, umgesetzt 25.12.2026 |
| 25.12.2026 | David, Mira, Viktor, Greta | Markttag neu (Ampel kompakt, neun Kurse, Rückenwind/Gegenwind mit Trendpfeil und These), Dynamik-Karte mit Zeitständen, Fahrplan und Trends; Monitor mit Landkarte und Filter nach Handelsregel, alte Indikatoren aus der Anzeige | Ja (David), umgesetzt 25.12.2026; Trend-Schwellen ungetestet, kein Einfluss auf Score oder Rotation |
| 25.12.2026 | David, Mira, Viktor | Monitor: Handelsregel-Filter direkt unter der Landkarte, Tabelle dort raus; Markttag: Datum an allen Abschnitten, Marktlage und Rückenwind zugeklappt, VIX-Balken, Trends vor der Karte mit Sprung in die Tabelle; Detail: „Trade“ wird „Entry“ mit Kauf- und Verkaufszonen im Chart | Ja (David), umgesetzt 25.12.2026; Zonen ohne belegte Prellwirkung, nur Anzeige |
| 26.12.2026 | Jonas | Indexsuche: Alt-Präfixe treffen keine Fonds/Aktien mehr (DAX war am Xetra-Feiertag 24.12. ein US-ETF mit 44,07); `ui/lib/tv-indices.js` | Ja (David), umgesetzt 26.12.2026 |
| 26.12.2026 | Jonas | Monitor-Bericht: Titel, deren Börse am Handelstag zu war (`bar_day` aus `time_business_day`), zählen mit 0 % und nicht als Mover (24.12.: 89 Europa-Titel doppelt); `tools/monitor-report/report.mjs` | Ja (David), umgesetzt 26.12.2026 |
| 26.12.2026 | Jonas | Insider-Adapter: EDGAR-Tagesindex statt EFTS-Suche (zweimal HTTP 500), Wiederholung bei Netzfehlern, User-Agent aus `SEC_USER_AGENT`, Fonds ohne Ticker raus; `adapters/openinsider.js` | Ja (David), umgesetzt 26.12.2026 (Probelauf: 2.340 Meldungen, 38 Titel, 7 min) |
| 26.12.2026 | David | Briefing › Heute: News laden auch ohne US-Handel und auf ⟳ frisch, Datumszeile zeigt den heutigen Tag | Ja (David), umgesetzt 26.12.2026 |
| 26.12.2026 | David | Handelsregel Fassung 2: vier Einstiegskriterien mit eigener Bewertung, Risikosteuerung getrennt, Urteil nennt die fehlende Bedingung; Marktumfeld mit Sektor, Sub-Sektor, Themen, These und Gesamtmarkt einzeln; Berechnung nur noch im Glossar |
| 26.12.2026 | David | Spalte „Regel“ mit dem Urteil der Handelsregel in Standard und Live; „Momentum“ auf der Karte heisst „Stärke 6–12M“; Rückblick zur Strenge (`tools/backtest/trade-rules.mjs`), Schwellen unverändert |
| 26.12.2026 | David | Handelsregel: zweite Stufe „Einstieg möglich“ (Stärke 6–12M ab 67, 3M obere Hälfte, Woche unverändert); Karte ab den Einstiegskriterien zugeklappt |
| 27.12.2026 | David, Mira | Modale neu aufgeteilt: Märkte (Markt mit Indizes, Sektoren = Sektor-Map, Live, News), Monitor (Dynamik, Rankings mit Kandidaten, Scout, Rotation), Briefing (Ampel, Woche, Watch, Team); Handelsregel in Entry, Trend mit Bias, Verlauf und Trend Score. Offen: Watch neu mit Fokus auf das Portfolio | Ja (David), umgesetzt 27.12.2026 |
| 28.12.2026 | David, Greta, Mira | Marktüberblick (USA, Europa, Asien) ohne KI im Briefing › Ampel, Screening für neue Schlagzeilen-Themen; Greta pflegt die Wortliste sonntags (`news_themes`); Panel „Marktlage“ entfällt, VIX unter „Mehr zur Ampel“, News zugeklappt | Ja (David), umgesetzt 28.12.2026 |
| 29.12.2026 | David | Sperre „Umfeld bremst“ aus der Handelsregel, Branche nur noch Hinweis in der Risikosteuerung; Rückenwind/Gegenwind je Sektor und Sub-Sektor in der Sektor-Map, Abschnitt im Briefing entfällt; Themen-Radar heißt „Themen“ | Ja (David), umgesetzt und veröffentlicht 29.12.2026 |
| 29.12.2026 | David | Monitor: Reiter „Dynamik“ heißt „Monitor“, neue Karten Trenddauer (gegen Entwicklung seit Beginn) und Wachstum · 6M (Umsatz/Gewinn gegen Kurs); Spalte „S20 %“ in Standard und Live | Beauftragt (David), umgesetzt und veröffentlicht 29.12.2026 |
| 29.12.2026 | David | Detail › Fund. neu: vier Fragen mit Urteil (Wachstum, Ertrag, Bilanz, Preis), aufgeklappt Branchenvergleich je Kennzahl; Börsenwert, fairer Kurs und Earnings Call als zugeklappte Zeilen | Ja (David), umgesetzt und veröffentlicht 29.12.2026 |
| 29.12.2026 | David | Monitor › Umbrüche (zweiter Reiter): Gruppen, je sechs Titel ohne Auge auf- und abwärts mit Grund, Neuzugänge; vorher am Bestand über 290 Handelstage geprüft | Beauftragt (David), umgesetzt und veröffentlicht 29.12.2026 |
| 29.12.2026 | David | Umbrüche Fassung 2: nach Art der Veränderung geordnet, Flagge, deutscher Firmentext, Meldung; Schlagwörter überarbeitet; Übersetzung ohne KI | Entwurf angenommen (David), umgesetzt 29.12.2026 |
| 30.12.2026 | David, Greta, Mira | Ampel: Indexzeile und Reihenfolge der Regionen nach Börsenzeit, neue Themen fett, Gretas Texte je Region im 14:45-Eintrag (`docs/GRETA_REGIONEN.md`) | Ja (David), umgesetzt 30.12.2026 |
| 01.01.2027 | David, Greta | KI-Investment-Team mit Wochensitzung, Musterdepot und wöchentlichen Top 3 „+20 % in 3 Wochen“ als spekulative Positionen (`docs/KI_TEAM.md`); Tagessieger laufen weiter, Pause vorgeschlagen (kein Vorsprung nach 40 Läufen) | Ja (David), Routine ab 10.01.2027 |
| 01.01.2027 | David, Jonas | Quelle „Marktlauf“: ganzer Markt nach Score und Substanz, Di–Sa bis zu 20 neue Titel in die Inbox (`adapters/market-scan.js`); Sperrliste um Tenaris, Vallourec, Moreld, Aker Solutions, TGS und Wilhelmsen ergänzt | Beauftragt (David), Umsetzung und Grenzen von Claude gesetzt |
