# Discovery Workspace – Claude Code Notes

## Interaktion: keine wiederholten Rückfrage-Modals (bindend, gilt in ALLEN Chats)

Das Rückfrage-Modal (`AskUserQuestion` / Multiple-Choice-Popup) ist die absolute
Ausnahme, nicht der Normalfall. Regeln:

1. **Nie zweimal dasselbe fragen.** Was in dieser Session (oder in einer der
   Anweisungen oben) schon beantwortet wurde, gilt als beantwortet – auch wenn
   die Antwort weit oben im Verlauf steht, sinngemäß statt wörtlich gegeben
   wurde, oder der Kontext zwischendurch zusammengefasst wurde. Erst im Verlauf
   nachsehen, dann erst fragen. Eine Rückfrage darf **nie** wiederholt werden,
   nur weil die Aufgabe erneut aufgerufen wird.
2. **Kein Modal für Dinge, die im Code stehen.** Dateipfade, Feldnamen, Versionen,
   bestehende Konventionen: selbst nachlesen (`ui/STYLEGUIDE.md`, `docs/`, der
   Code) statt fragen.
3. **Kein Modal für Standardentscheidungen.** Bei mehreren vertretbaren Varianten
   die naheliegendste wählen, sie in einem Satz im Chat benennen und weiterbauen.
   Annahmen dokumentieren schlägt nachfragen.
4. **Kein Modal zur Bestätigung.** „Soll ich loslegen?", „Passt der Plan?",
   „Fertig, oder noch etwas?" – nie als Modal. Einfach machen bzw. als normalen
   Text schreiben.
5. **Wenn wirklich etwas fehlt:** als normale Chat-Frage am Ende der Antwort
   stellen – und vorher alles erledigen, was nicht von der Antwort abhängt.
   Blockierend fragen nur, wenn jede Annahme die Arbeit unbrauchbar oder
   gefährlich machen würde (z. B. Daten löschen, Geld/Credits ausgeben).
6. **Höchstens ein Modal pro Auftrag**, und nur für den in (5) beschriebenen Fall.
   Bei UI-Arbeit gilt weiterhin: Vorschlag/Plan als Text im Chat abstimmen, nicht
   als Popup.

## Project Overview
Stock/ETF candidate discovery tool. Scrapes signals from multiple sources (insider buying, trend lists, ETF changes), stores them in Netlify Blob Storage, and provides a UI for review + AI enrichment.

## Architecture
- **adapters/**: Node.js 20 scrapers that push candidates to the backend
- **netlify-backend/**: Netlify serverless functions for storage + scrape proxy
- **ui/**: Plain HTML/CSS/ES Modules frontend (no build step)
- **data/**: Example data files

## Running Adapters
```bash
npm ci
node adapters/_run.js openinsider
node adapters/_run.js boerse-frankfurt
node adapters/_run.js etf-holdings
```

Requires env vars: `DISCOVERY_BACKEND_URL`, `DISCOVERY_SECRET`
Optional: `FMP_API_KEY`, `TWELVEDATA_API_KEY` (for US exchange resolution)

## UI Development
Open `ui/index.html` directly in a browser – no build step needed.
Works with mock data without any backend.
Settings → configure backend URL, secret, and Claude API key for full functionality.

**Before any UI change, read [`ui/STYLEGUIDE.md`](ui/STYLEGUIDE.md)** – the binding
design rules (design tokens, Lucide-only icons via `ui/lib/icons.js`, icon-only
links, stacked stat-blocks with a smaller second line, single-row panels). UI
changes are agreed as a visual/plan in chat first, then built.

### Cache-busting is a hard rule (`?v=YYYYMMDDx`)
There is no bundler, so ES-module imports are cached by URL. **Whenever you change
a JS/CSS file, bump its `?v=` query string in every place that imports it, and
cascade up:** if you edit a file's import specifier, that file's *own* content
changed too, so bump its version wherever it is imported — all the way up to the
`app.js` and `styles.css` tags in `ui/index.html`. Miss this and the browser
serves stale modules (data won't load, view switches break, etc.). Use a dated
tag like `20260627j`; keep it consistent across a single change set.

## PWA / Android (seit Nov. 2026)
Die App ist installierbar (Chrome → „App installieren“): `ui/manifest.webmanifest`, Icons in `ui/icons/`
(`icon-maskable-512.png` = vollflächig für Android), Service Worker `ui/sw.js`, registriert per Inline-Skript in
`index.html` (nur https/localhost, nicht `file://`). `sw.js` fasst nur die App-Hülle und die Google-Schriften an:
Seitenaufruf Netz zuerst (4 s, sonst Cache), Dateien Cache zuerst mit Auffrischen im Hintergrund; alte `?v=`-Fassungen
fliegen raus. Backend-Aufrufe gehen unberührt ans Netz, Offline-Daten kommen aus `lib/blob-cache.js`. Die
Cache-Busting-Regel gilt unverändert. Ändert sich die Cache-Logik, `CACHE` in `sw.js` hochzählen. ntfy bleibt der
Push-Kanal: Der Knopf „🔍 Discovery“ (`#c=<id>`) öffnet die installierte App.
**Aktualisieren-Knopf der Kopfzeile** (`#btn-refresh`, seit 29.12.2026, David; `lib/full-refresh.js`): lädt die ganze Seite neu statt nur die Daten. Holt
index.html am Cache vorbei, wartet auf laufende Speichervorgänge, ersetzt die Startseite in `discovery-shell-*` (nicht leeren, sonst fehlen Dateien offline), dann `location.reload()`; der Hinweis danach nennt eine neue Fassung
(`?v=` von app.js). Ohne Verbindung passiert nichts, die Offline-Fassung bleibt.

**Android-App (APK, `android-app/`):** Capacitor-Hülle, die `ui/` in die App einpackt (läuft unter
`https://localhost`, also mit eigenen Einstellungen und eigenem Cache, getrennt von der Web-App). Das Android-Projekt
wird nicht eingecheckt: `android-app.yml` (von Hand oder bei Änderungen in `android-app/`) kopiert `ui/` nach `www/`,
erzeugt das Projekt, baut eine Debug-APK und legt sie ins Vorab-Release `android-latest` (`discovery.apk`). Fester
Signaturschlüssel über das Secret `ANDROID_KEYSTORE_B64`, sonst aus dem Actions-Cache. In der APK läuft kein Service
Worker (`window.Capacitor`). Eine neue UI-Fassung kommt erst mit einem neuen APK-Build in die App; ohne Zugriff auf
`gh workflow run` stösst eine Änderung an `android-app/BUILD.txt` auf `main` ihn an.

## Startzeit (seit Nov. 2026, gemessen mit `diag-startup-bench.yml`)
- **Blob-Cache:** Beim ersten Laden eines Buckets je Sitzung zeichnet die App den letzten Stand aus IndexedDB
  (`lib/blob-cache.js`) und fragt den Server im Hintergrund mit dem ETag (`readBlobIfChanged`, Op `read` mit `etag`):
  unverändert → keine Daten. Sonst frischer Stand, eine Neuzeichnung nach allen Buckets (`revalidateBlob`). Spätere
  Ladevorgänge (nach Aktionen) gehen immer direkt an den Server. Schreibt die App während eines Lesens, wird nach
  `writesSettled()` nachgelesen. Der Server reicht den Blob beim Lesen als Text durch (`respondRaw`).
- **Liste:** Intl-Formatter nur einmal bauen (nie `toLocaleString` mit Optionen je Zelle – kostete Sekunden);
  Zustandswechsel in `candidateList.batch()` bündeln; nachgeladene Zusatzdaten über `renderRowsSoon()`. `renderRows`
  zeichnet 40 Zeilen sofort und den Rest in Häppchen (alles auf einmal, wenn weiter unten gescrollt).
- **Zusatzdaten** (Merkliste, LS-Historie, Analysten, market) starten in `init()` parallel zum Blob (`shared()` teilt laufende Abrufe).
- **Startansicht:** Die App startet immer mit aktivem ★-Filter (Portfolio), im zuletzt genutzten Bucket; abschalten
  gilt nur bis zum nächsten Laden.
- **LS bei gefilterter Liste (seit 25.11.2026):** Nach jeder Tabellen-Zeichnung (`onAfterRender` → `scheduleFilteredLs`
  in `app.js`, 0,9 s entprellt) holt die App still die LS-Kurse, sobald die Liste gefiltert ist (weniger Titel als der
  Bucket: Filter, Suche, ★/Auge, Trefferliste) und sich die Auswahl seit dem letzten Abruf geändert hat — nur Kurse
  älter als 2 min, älteste zuerst, höchstens 120 je Runde, über `refreshLsFor` (Wellen von 6, ISIN-Nachschlag, Treffer
  gespeichert, Fehlversuch behält den alten Kurs). Wartet auf den Blob-Abgleich. **Nur mit aktivem Live-Schalter** (seit 07.12.2026, `uiState.liveCols`): ist er aus, holt die App nie automatisch LS-Kurse — weder Filter-Abruf noch Detail-Sheet beim Öffnen (`plan.ls = false`), Monitor-Live-Ticker samt erster Runde (`liveOn`) oder Watch-Ranges beim Öffnen (`autoLs`); Einschalten stösst den Filter-Abruf sofort an. Knöpfe, die LS ausdrücklich laden, bleiben. Ersetzt das frühere
  `refreshStarLsOnLoad`. Wartet höchstens ~15 s auf einen laufenden Abgleich. Anzeige: Label unten links (`#ls-status`,
  `lsStatus`: „LS-Kurse · n/N“ mit drehendem Icon, danach kurz „LS aktualisiert · n/N“), der LS-Wert pulsiert beim
  Laden (`_fetching`) und leuchtet nach dem Treffer kurz auf (`_flash`, `.ls-flash`); beide Marken sind nicht-aufzählbar.
  **Kosten:** eine Proxy-Runde je Titel. **Wochenende (seit 01.12.2026):** Sa/So (Berliner Kalender, `isMarketWeekend` in
  `lib/market-hours.js`) setzen der Filter-Abruf und der Live-Ticker im Monitor aus; der Knopf im Reiter Live lädt weiter von Hand.
- **Lazy:** Lightweight Charts über `lib/lwc-loader.js` (Detail-Sheet, Watch Ranges; Vorladen im Leerlauf).
  Eruda nur mit `?debug`.
- Messen: `diag-startup-bench.yml` (Handy, CPU 4× gedrosselt, kalt/warm, optional CPU-Profil) und `diag-blob-sizes.yml`.
  Marken `app:init`, `blob:*`, `app:first-render` stehen im Performance-Panel.

## Kerzen getrennt von den Listen (seit 31.12.2026, Vorgabe David; geht älteren Angaben zu `swing_analysis` im Blob vor)
- Blob **`bars`** {bars: {[ID]: gepackte Analyse}} statt `swing_analysis` in Watchlist/Archiv/Inbox/Export; dort steht nur `line` (64 Schlusskurse, SMA200). Logik, Packen und Umzug: `ui/lib/bars-store.js`, Test `node tools/bars-store/test.mjs`
  (echte `storage.js` mit Speicher im Arbeitsspeicher). Umgezogene Listen tragen `lite: true`.
- **App:** erste Zeichnung ohne Kerzen (Kurslinie aus `line`), dann `loadBars` → `attachBars` hängt sie als nicht-aufzählbares `swing_analysis` an, eine Neuzeichnung. Alle Rechnungen lesen weiter `c.swing_analysis`. **Titel nie mit `{ ...c }` kopieren,
  wenn danach mit Kerzen gerechnet wird, sondern mit `copyOf(c, patch)`.** Was Kerzen braucht, startet nach `loadBars()`. „Watch + Archiv“ zeigt beim Start zuerst die Watchlist.
- **Schreiben** unverändert über `updateCandidate(…, { swing_analysis })`: `storage.js` leitet es bei `lite` in den Blob `bars` um (`liftBars`), auch für alte App-Fassungen (Android). Viele auf einmal: Op `patch_bars`.
- **Läufe**, die mit ME, TW, Trend o. ä. rechnen, rufen nach dem Lesen `withBars` (`tools/lib/bars.mjs`). `check-alerts` (Range-Levels) und `research` hängen die Kerzen selbst an; sind sie nicht lesbar, setzen Range-Alarme einen Lauf aus.
- Umzug und Rückweg: `migrate-bars.yml` (`check, backup, copy, verify, cut`, zurück mit `paste`).

## Key Design Decisions
- All storage goes through Netlify Blobs (4 blobs: inbox, archive, export, watch)
- Dedup by symbol+exchange: inbox merges sources, archive/export skips
- AI enrichment calls Anthropic API directly from browser (requires CORS header `anthropic-dangerous-direct-browser-access: true`)
- No TypeScript, no React, no bundler – intentional simplicity

## Blob Types
- **inbox**: Active candidates being reviewed
- **archive**: Dismissed candidates (kept for dedup)
- **export**: Promoted candidates ready for action
- **watch**: Promoted/exported candidates kept for ongoing benchmarking

**Watch + Archiv (Bucket `all`, nur UI):** kein eigener Blob, sondern eine
gemeinsame Sicht auf die geladenen Watch- und Archiv-Kandidaten (dieselben
Objekte; Dubletten nach Symbol+Börse einmal, Watch gewinnt). Die Herkunft trägt
jedes Objekt als **nicht-aufzählbares `_bucket`** (landet nie im Blob) und zeigt
sie als W/A-Label in der Symbol-Zelle. Schreibzugriffe mit `blob_type 'all'`
leitet `routeAll()` in `app.js` (Proxy um den Storage-Client) an den echten
Bucket des Titels weiter; nach Verschieben/Löschen baut `rebuildAllView()` die
Sicht aus frisch gelesenen Blobs neu. Die fünf Sektor-Buttons der Subleiste sind seit 06.12.2026 ausgeblendet (`renderSegbar` leert `#sector-btns`, der
Segment-Filter ruht). Früher standen dort **fünf
Sektor-Buttons** (`#sector-btns`, je Mega-Cluster ein Lucide-Icon: cpu ·
heartPulse · shoppingCart · factory · landmark): Einfachauswahl, nochmal tippen =
wieder alle (`uiState.fSeg`, `segmentOf` in `candidate-list.js`). ETFs/Titel ohne
Sektor erscheinen nur unter „alle". Die Mehrfachauswahl-Dropdowns „Mega" und
„Sectors" sind in dieser Sicht ausgeblendet und ruhen. Stern- oder Auge-Filter
aktiv → die Buttons treten zurück, die Liste zeigt alle markierten Titel ohne
Sektor-Trennung.

## Workspace States
`new` → `reviewed` → `promoted` | `dismissed`

## Code Map (ui/)
Entry point `ui/app.js` (shell, state, bot-nav, modals wiring). Then:

**components/** (UI):
- `candidate-list.js` – the main table; 5 views (Standard / Performance / Price /
  Metrics / Fundamental), sorting, filters, column resize, bulk actions, currency
  toggle. Seit 25.12.2026: `renderCount` zeigt links neben der Suche (`#list-count`) die Zahl der gezeigten Titel; gescrollt wird
  `#content` (nie `window`), `renderRows` hält die Stelle bei gleichem Ausschnitt, `revealRow(id)` stellt die Tabelle nach dem
  Schließen des Detail-Sheets auf den zuletzt gezeigten Titel. Largest file; header and cell order per view must stay in sync — die
  Standard-Ansicht rendert Kopf und Zellen an zwei getrennten Stellen, ein
  Versatz fällt sonst nicht auf. Die Spalten **Sup · Range · Res** (Standard nach „52W")
  zeigen Watch Ranges in der Liste: dieselbe Rechnung wie das Modal (`lib/range-levels.js`),
  je Titel gecacht (`rangeOf`), Sup und Res sortieren nach Nähe. Das Band sieht aus wie im Modal
  (Schiene, grüne/rote Zone, Kursmarke, ★-Einstand, Pfeil = 5-Tage-Trend ab ±1 %), Abstände ab
  ±10 % sind eingefärbt, die Glocke zeigt den Alarm am Level (`levelAlarm`: scharf, rot = ausgelöst, Warnfarbe = steht auf anderem Level oder im Archiv), ↑/↓ markiert ein gebrochenes Level und ist reine Anzeige (ab 0,5 %, kein Push). Tippen auf Sup/Res öffnet das Alert-Fenster mit vorgewählter Seite. Aktive Alarme zählt die Aktionsspalte; neue Alarme entstehen dort. In der Trade-Ansicht stehen die drei „wohin
  könnte es gehen"-Werte nebeneinander: **Target** (eigenes Cluster-Ziel) ·
  **PTØ** (Analysten-Konsens, TV) · **Fair** (Reverse-DCF). Alle drei sortieren
  nach dem Potenzial, nicht nach dem angezeigten Preis. Die Sparkline-Spalte „10T" ist seit 06.12.2026
  aus der Standard-Ansicht entfernt (`ls10Series` in `spark.js` bleibt für Range-Trend und Detail-Sheet). Die Intraday-Spalte „Verlauf" ist entfallen. ETF-Zeilen tragen in der zweiten Zeile der
  Symbol-Zelle ein **ETF-Label** (`instrument-type.js`) und die Flächentönung
  `.row-etf`; „Aktie" steht dort bewusst nicht (Normalfall). Die Symbol-Spalte
  trägt seit 06.12.2026 keine Icons mehr (TV-Link, Alarm-Glocke, KI-Badge entfernt; nur das Tagessieger-Abzeichen bleibt), die Börse
  steht darunter in 10 px; die zweite Zeile wird an der Kante abgeschnitten. Die Spalte **„S200Ø"**
  (Standard nach „Bias", Trade nach „TrdR") zeigt das Ø-Wachstum der SMA200 je
  Monat plus Richtungspfeil für den letzten Monat (`sma-trend.js`). Daneben (Standard nach „S200Ø", Preis nach „SMA200") steht **„%S200"** (`S200D_COL`): Abstand des LS-Kurses (sonst TV-Schluss) zur SMA200 in %, sortiert nach Abstand (`smaDistPct`). In der Standard-Ansicht nach „52W“ steht **„ΔATH“** (`ATH_COL`, `lib/ath-distance.js`, seit 27.11.2026): Abstand TV-Schluss zum Allzeithoch `high_all` in %, grün ab −5 %, rot ab −40 %. In der Score-Ansicht nach „Trend“ **„Umkehr“** (`smaReversal`, siehe SMA Trend Strength), danach (seit 02.12.2026) **„Res↑“** (`lib/res-break.js` `resBreak1d`): Kurs (TV-Schluss) seit dem Vortagesschluss (Schluss ÷ (1 + Tagesveränderung)) mehr als 0,5 % über einer Resistance von gestern — Cluster-Zonen um den Vortagesschluss plus Einzel-Levels mit Gewicht ≥ 1,5 (SMA50/100/200, R1/R2 1M, DeMark R1), ohne rollierende Hochs (H1M…ATH, Donchian, BB↑: sie schliessen den heutigen Tag ein und liegen nie unter dem Kurs); manuelles `range_override.res` zuerst; gemeldet wird das höchste gebrochene Level, Wert = Abstand darüber. Hält einen Handelstag (abends und am Morgen danach). In der Standard-Ansicht nach „SMA-T“ (seit 04.12.2026) **„Setup“** (`setupMixCell`, Schlüssel `setup_mix`): Setup-Icon der Trade-Spalte plus SMA-Trendumkehr kompakt (↗/↘ Wert ab ±25, blass = früh), zweite Zeile Auslöser GC/DC · 20↑50 · S20↑ · Res↑; sortiert nach Setup-Rang, dann Umkehr. Daneben (Standard nach „%S200“) **„SMA-T“** (`SMTS_COL`): SMA Trend Strength Score 0–100 (siehe unten), Farbe = Trendstatus, „~“ = kürzere Historie, seit 06.12.2026 einzeilig kompakt: Score + Pfeil der SMA200-Steigung, Steigung und Separation nur im Tooltip. Das Monitor-Modal (`dashboard-modal.js`) zeigt dazu die Matrix-Spalten „S200↑/S200↓“ und die Färbung „SMA200“ aus `lib/sma200-extremes.js` — dieselbe Rechnung (TV-Schluss gegen TV-SMA200) nutzt der Monitor-Bericht für `sma200_far_above/_below`.
- `candidate-detail.js` – per-candidate detail sheet (TV data, links, notes,
  AI-enrichment, range viz). Geblättert wird nur über Zurück/Weiter (seit 25.12.2026 keine Wischgeste), der nächste Titel öffnet im zuletzt gewählten Reiter (`activeTab`; eine Spalte mit eigenem Ziel-Reiter gewinnt). Reopens the modal it came from.
  Sechs Tabs (Perf. · Trend · Prog. · Entry · Fund. · News). Seit 07.12.2026: Sektor-/Sub-Sektor-Badges stehen in einer eigenen Zeile über die volle Kopfbreite (`.detail-tags` mit
  `flex-basis:100%`, seit 26.12.2026 umbrechend), das Trade-Cluster-Badge (Hyper/Stable …) ist dort entfallen, der 1J-Chart trägt keine Überschrift „1 Jahr Tageskerzen (…)“ mehr, die Aktionszeile hat links einen Papierkorb (`#detail-delete` → Aktion `delete`) und rechts eine Farbwahl
  (`#detail-color` → Aktion `colorTag`, Picker wie in der Tabelle, `onPicked` färbt den Punkt nach); seit 26.12.2026 kein Export-Knopf mehr im Sheet (nur noch Bulk-Leiste), am Handy Promoten/Ablehnen als Icon, Blättern und Löschen breiter; am Handy liegt unter dem Kopf die Navi-Zeile (`.detail-bar`): Zähler · Löschen · Promoten · Ablehnen · Farbe · Zurück · Weiter · ✕ (Farbe trennt Löschen/Ablehnen von den Pfeilen); sie klebt mit den Reitern oben. **Link-Leiste** (`#detail-links`, seit 27.12.2026): ein Element, das `placeLinks` umhängt, im Perf.-Tab direkt unter die Profilzeile (mit dem Chart ohne Scrollen im Bild), sonst ans Ende des Reiters. **Kopf** (26.12.2026, David): Symbol · Stern · Auge (`#detail-watch`, nur Watchlist), darunter Flagge + Name, graue Zeile `.detail-meta` Börse · Typ · ISIN (tippen kopiert), Score-Ring ganz rechts, Sektor und Themen als Pills in einem Block (`.detail-tags`, Themen neutral `.tag--focus`). ✕ (`#detail-close`) am Handy am Ende der Aktionszeile, ab 768 px oben rechts; Ablehnen trägt deshalb das Lucide-Symbol „ban“. Lange Namen (ETFs) kürzt der Kopf mit „…“ (`.detail-title` flex-basis 0), voll stehen sie in der Profilzeile unter dem Chart. Die Reiter füllen die volle Breite als getrennte Felder. Preise stehen **immer zuerst in EUR** (seit 25.11.2026, `displayInfo`: USD- und EUR-Titel mit Wechselkurs → EUR, der €/$-Knopf schaltet auf USD; ohne Kurs bleibt die Heimatwährung). Die Badges **Sektor** und **Sub-Sektor** im Kopf (seit 25.11.2026) öffnen alle Titel dieser Gruppe im **aktiven Bucket** (Watchlist, Archiv, „Watch + Archiv“ …) als Trefferliste (Aktion `showGroup` in `app.js` → `showPinnedInList`); ein Modal, aus dem das Sheet kam, wird dabei geschlossen (`returnClose`). Der Stift in der Toolbar
  öffnet das Bearbeiten-Feld: Links, Research-Prompt, Merkliste-Symbol (ein Speichern)
  und die Signal-Herkunft. Der Perf.-Chart startet mit den Tageskerzen (US TwelveData,
  sonst Yahoo); ohne Kerzen und ohne laufenden Abruf bleibt LS, bis 1J gewählt wird.
  Tab „Trend" erklärt die Bias-Grafik (drei Ebenen, Ring-Legende) und zeigt mit
  geladener TD-Historie Bias-Verlauf, Regime-Statistik, den **SMA200-Trend**
  (Ø-Wachstum je Monat, Richtung 1M/3M, Fenster) und Fragilität. Davor (seit 26.11.2026, auch ohne Bias) der Block
  **SMA Trend Strength** (`renderSmaScoreBlock`: Score, SMA50-/SMA200-Steigung, Separation, Balken je Komponente, Historie).
  Tab „Prog." (Forecast), seit 31.12.2026 (David) schematisch: `components/forecast-schema.js` zeichnet rund 3 Monate Schlusskurse, dann Formation (ohne Datum), 6 Monate
  (Modell Aufwärts · Basis · Abwärts, Schlüssel weiter breakout/status/breakdown) und 12 Monate (Analystenziel mit Spanne, auch „P“ auf 252 Handelstage), ATH und fairer Kurs als Marken.
  Zeile antippen hebt ihren Weg hervor (`bindSchema`). Kein Lightweight-Chart mehr. Rechnung in `tv-forecast.js`, Spec in `docs/FORECAST_SPEC.md`.
  Der 1J-Chart (TD- wie Yahoo-Kerzen) zeichnet zusätzlich die **Watch-Range-Levels** (`chartRange`, gleiche
  Rechnung wie Liste und Modal): scharf = gestrichelt, kräftig, Titel „Sup Alarm"/„Res Alarm"; nur angezeigt =
  gepunktet, dünn. Alle übrigen aktiven Alarme mit Preislevel stehen ebenfalls gestrichelt (`alarmLines`, gemeinsam für 1J,
  10T und Prog.-Chart): Preis-Alerts, abweichende Range-Alarme, `ma20/50/200_below` auf dem aktuellen SMA-Wert und
  `cross_below_sup/above_res` auf dem aktuellen Cluster (Werte aus `candidateQuoteEur`); RSI/MACD haben kein Level.
  Ein gezogener SMA-/Cluster-Alarm wird zum festen Preis-Alert („Manuell (vorher SMA50)“). Im Prog.-Chart nicht ziehbar.
  **Alle diese Linien lassen sich ziehen, aber nur in der vergrösserten Ansicht** (`.chart-fs.is-fs`; `wireLevelDrag`, Maus und Touch, Fangbereich ±10/±18 px, Chart-Pan
  und Sheet-Wischen ruhen dabei): Sup/Res → Aktion `moveRangeLevel` (`saveRangeLevel`, manuelles Level, Range-Alarm
  scharf), Preis-Alert → `moveAlert` (neue Schwelle, aktiv, `created_at` neu, Richtung nach Lage zum LS-Kurs). Der Knopf „Sup/Res" in der Level-Leiste schaltet den Range-Alarm (Aktion `rangeAlarm`,
  `lib/range-alarm.js`, gemeinsam mit Modal und Server). Manuelle Levels setzt das Alert-Fenster. Im Archiv gibt es keinen Alarm, dort prüft
  `check-alerts` nicht. Geänderte Levels zieht `check-alerts` bei jedem Lauf nach.
- **Schema-Chart im Reiter Perf.** (seit 02.01.2027, David; geht älteren Angaben zum Perf.-Chart vor): `#pf-schema` zeigt dieselbe Kursgrafik wie die aufgeklappte Karte (`cardChartCtx(c, o)` in `candidate-list.js`, über `getChart` gereicht; Zeichnung
  `components/card-chart.js`), ohne Szenarien. Nebel und Kurs | % gelten für beide (`chartSwitch`), der Zeitraum ist eigen (`chartWin`). Höhe über `fitPerfChart` (höchstens `SCHEMA_MAX`). Der Kerzenchart (1J/10T, Zoom, Ind., Form., Alert setzen) liegt dahinter (`.chart-fs--bg`), wird
  erst im Vollbild gezeichnet (`_chartLate` in `enterChartFs`) und öffnet per Tippen auf die Grafik. Ohne Kursdaten steht er wie früher direkt im Reiter. Die LS-Historie lädt mit offenem Perf.-Tab einmal je Sitzung, Live-Kurse weiter nur mit Live-Schalter.
- **Reiter-Score** (seit 26.12.2026, Vorgabe David): Ring oben rechts im Detail-Sheet = Wert des offenen Reiters (`TAB_SCORES` in `candidate-detail.js`, `setTab` tauscht ihn ohne
  Neuzeichnen, Antippen öffnet den Glossar-Eintrag): Perf. Score · Trend SMA Trend Strength · Prog. **Prognose** · Entry erfüllte Bedingungen der Handelsregel (seit 30.12.2026, vorher ME) · Fund. Substanz · News **Tonalität**. Prognose
  (`lib/forecast-score.js`): Modell-Wahrscheinlichkeit über heute 40 · Analystenziel 35 · fairer Kurs 25, Teilwerte oben im Reiter, nicht im Rückblick geprüft. Tonalität (`lib/news-tone.js`):
  Wortregeln Deutsch/Englisch ohne KI über die Schlagzeilen der letzten 30 Tage, die die Firma nennen, Halbwertszeit 7 Tage; Punkt je Schlagzeile zeigt die Wertung. Neue Wörter in `POS`/`NEG`
  bzw. `FLIP`, danach `node tools/news-tone/test.mjs`. Beide sind **reine Anzeige**. News laden jetzt auch beim Blättern im offenen Reiter (`maybeLoadNews`).
- **Ansicht „Score“** (seit 28.12.2026, Vorgabe David): vorn die fünf Reiter-Scores Score · SMA-T · Prog · ME · Subst, danach mit Trenner Score alt und der Rest. Prognose rechnet `prognoseOf`
  (`candidate-detail.js`, gecacht, über `getPrognose` in die Liste gereicht), also dieselbe Zahl wie der Ring. Tonalität fehlt, weil News erst im Detail laden. **„LS-Tr“** (`trade_lstrend`) ist
  im Spalten-Editor für Standard und Live wählbar, ausgeliefert aus.
- **Börsenwert im Detail › Fund.** (seit 28.12.2026, David; `lib/mcap-scale.js`, `mcapBlock`): Punkt auf logarithmischer Skala (100 Mio. bis 5 Bio. USD) mit den fünf Größenklassen, Striche =
  Titel desselben Sub-Sektors aus allen Buckets (unter 3 der Sektor, je Firma ein Listing), kräftiger Strich = Median, dazu Platz. Reine Anzeige.
  **Währung:** Der Scanner je Land liefert `market_cap_basic` in Heimatwährung (LSE: GBP), der Endpunkt `global` dagegen immer in USD. Nicht mischen.
- **Reiter Fund., vier Fragen** (seit 29.12.2026, David; geht älteren Beschreibungen des Reiters vor): Fazit aus Substanz (Firma, Preis), dann Wächst sie? · Verdient sie gut? · Steht sie solide? · Ist der
  Preis fair? je mit Urteil, Balken und drei Zahlen, aufgeklappt jede Kennzahl als Punkteband gegen die Branche (rechts = besser, Strich = Median). Rechnung `lib/fund-check.js` (`QUESTIONS`: Felder, Gewichte,
  Stützstellen; Stufen 67/33), Anzeige `components/fund-panel.js`. Preis nimmt den Preis-Teil der Substanz. Vergleich: eigene Titel im Sub-Sektor, unter `FC.minPeers` = 5 der Sektor. Finanzwerte ohne Bilanz,
  ROIC, FCF, EV/EBITDA. Börsenwert, fairer Kurs mit Szenarien und Earnings Call sind zugeklappte Zeilen. Schwellen gesetzt, nicht im Rückblick geprüft, reine Anzeige. Test `node tools/fund-check/test.mjs`.
  Das Dossier klappt die Zeilen auf und liest „Fairer Kurs“ aus dem Text: Die Zeile muss anders heißen („Fairer Kurs und Szenarien“).
- **Trend-Band im Detail** (Perf.-Tab, seit 09.12.2026 ohne Überschrift direkt unter der Kurszeile mit LS-Kurs und €/$-Knopf, `pv-hband-wrap--hero`; die Tabelle „Kurs-Daten“ steht seit 27.12.2026 als Zeile im Reiter Entry; `priceBandHorizontalSVG` in `lib/price-viz.js`, seit 08.12.2026 HTML statt SVG,
  feste Höhe ~70 px, Schiene 10 px): Schiene 52W-Tief → 52W-Hoch (+16 % ATH-Kappe), Bollinger-Fläche, Cluster-Zonen, Level-Striche, Kurs als Punkt.
  Interaktiv per Delegation im Modul (`hbandAt`): Maus = hover, Touch = tippen/ziehen (`.pv-hb` ist von der Sheet-Wischgeste ausgenommen);
  Ablesezeile oben zeigt nächstes Level · Wert · Abstand zum Kurs, dazu die Zone unter dem Zeiger; ohne Zeiger „Kurs …“.
- **Qualitäts-Einstieg** (`lib/quality-entry.js`, seit 04.12.2026, reine Logik, rechnet in TV-Währung): Score 0–100 für
  den ruhigen Rücksetzer im intakten Aufwärtstrend — Trend 20 (Kurs über SMA200, voll mit SMA50 > SMA200) · RSI 20
  (35–55 voll, 30/60 → 0) · Support 20 (nächste Unterstützung darunter: SMA50, SMA100, Swing-Zonen ≥ 2 Berührungen,
  ≤ 3 % voll, 8 % → 0) · Rücksetzer 20 (8–25 % unter dem 3M-Hoch voll, ab 4 % steigend, bis 35 % fallend) · Fairer Kurs 10
  und Analystenziel 10 (über dem Kurs, voll ab +10 %). Pflichten: über SMA200, RSI ≤ 60, Unterstützung ≤ 8 %, ≥ 4 % unter
  dem 3M-Hoch, kein Lauf am Allzeithoch (Kurs und Monatshoch ≤ 3 % unter `high_all`). Stufen stark ≥ 75 · gut ≥ 60 ·
  nahe ≥ 45, nur mit allen Pflichten. Alle Schwellen in `QE`. Anzeige: Spalte **„QE“** (Standard direkt nach „Setup“,
  seit 05.12.2026 kompakter Ring: Bogen = Punkte, Farbe = Stufe, grau = Pflicht verfehlt, Zahl in der Mitte, Bausteine im
  Tooltip; `qEntryTd`, CSS `.qe-ring`, Sortierschlüssel `q_entry`: bestandene zuerst, dann Punkte),
  Detail-Sheet › Trend Block **„Qualitäts-Einstieg“** vor SMA Trend Strength (`renderQEntryBlock`: Kennzahlen, Pflichten
  als Pillen, Balken je Baustein, nur Prozente) und Monitor › Dynamik › Setup-Matrix Zeile **„Q-Einstieg“** (`SIGNAL_ROWS`,
  ab Stufe „nahe“; Trefferliste dann nach Q-Punkten sortiert, `Q nn` vorn in der Zeile).
- **Momentum-Einstieg** (`lib/momentum-entry.js`, Fassung 2 seit 25.12.2026, Vorgabe David; `quality-entry.js` bleibt als Vorstufe): Score 0–100 für den
  Rücksetzer im Aufwärtstrend, der gerade dreht — Drehung 20 · Chance-Risiko 20 (1:1 = 5 Punkte, 2:1 voll; Widerstand = nächster Cluster oder
  3M-/6M-/52W-/Allzeithoch) · Rücksetzer 15 (Verkaufsvolumen, Tiefe, Unterstützung) · Rel. Stärke 15 (1M und 1W gegen Sub-Sektor) · SMA200-Trend 10 (fallend
  zieht ab) · Momentum 10 · Nicht heiß 5 (graduell) · Bewertung 5. Einzelheiten und Schwellen im Dateikopf und in `ME`. Pflichten: über SMA200, über EMA20,
  Chance-Risiko ≥ 1:1, Sektor-These nicht `negativ`, keine bestätigte bärische Struktur. Stufen stark ≥ 78 · gut ≥ 65 · nahe ≥ 55, so gesetzt, dass gleich viele
  Titel je Stufe landen wie in Fassung 1 (die Ampel zählt stark/gut mit). „lauert“ wie bisher. Schwache Marktbreite ist nur noch Warnung (`regimeWeak`).
  Peers und Hypothesen über `setMomentumContext`, `invalidateMomentumContext()` nach jedem Blob-Laden; `peerMedians(c)` nutzt auch die TW. Spalte **„ME“**
  (Schlüssel bleibt `q_entry`), Detail-Sheet › Trend `renderQEntryBlock`, Monitor-Zeile „M-Einstieg“, Portfolio-Chip ab „nahe“. Bei Änderungen `ME.version`
  hochzählen: Das Signal-Journal (`me_v`) wertet nur die neueste Fassung aus.
- **Kerzen-Merkmale** (`lib/trend-bars.js`, seit 25.12.2026): Struktur (tiefere Hochs/Tiefs), Volumen an Verlust- und Gewinntagen, Rücksetzer-Volumen, RSI-Divergenz,
  ATRP-Verlauf aus `swing_analysis.ohlc` (höchstens 10 Tage alt), je Kerzensatz einmal gerechnet. Gemeinsame Grundlage für ME und TW.
- **Trendwendegefahr „TW“** (`lib/trend-risk.js`, seit 25.12.2026, Vorgabe David): 0–100, hoch = mehr Warnzeichen — Sektorvergleich 20 · Kursstruktur 20 ·
  Momentum 15 · Verkaufsvolumen 15 · Trendbruch 10 · Analysten 10 (Ersatz für Gewinnrevisionen: `pt_hist`, sonst `analyst_30d`) · RSI-Divergenz 5 · Schwankung 5.
  Stufen 25/45/65; unter der SMA200 ohne steigende Linie „kein Aufwärtstrend“ (`off`, grau). Struktur, Momentum und Trendbruch zählen unbestätigt höchstens 30.
  `quality` = Anteil der Punkte mit Daten (unter 50 kein Wert, unter 80 gestrichelt), `d5`/`d20` = Verlauf nur aus Kerzen. Spalte `tw` hinter ME, Detail-Sheet ›
  Trend, Kontrolle. `comboOf` = Lesart aus Score · ME · TW (Block „Zusammenspiel“). **Reine Anzeige**, zählt nirgends mit: Im Rückblick
  (`docs/ME_TW_BACKTEST.md`) keine Vorhersagekraft über die ATRP hinaus.
- **200er-Trend** (`lib/trend200.js`, seit 25.12.2026): Kurslage und Richtung der SMA200 zusammen (`up` · `flat` · `recover` · `dip` · `down`), 20 und 50 Handelstage.
  Spalte `trend200` („200er“) hinter S200Ø, Baustein im ME, Bezug für die TW, Detail-Sheet › SMA200-Trend, Kontrolle. Quelle Kerzen, sonst `tv_data.sma_hist`.
- **Trend-Ampel** (`lib/trend-light.js`, seit 25.12.2026, Vorgabe David): fünf Zustände über einige Wochen — grüner Kreis `up` · grünes Dreieck nach unten `up_risk` ·
  grau `side` · rotes Dreieck nach oben `down_turn` · roter Kreis `down` — aus SMA20 gegen SMA50, Steigung der SMA50 (10 Tage, ±0,8 %) und Kurslage; lila Rand = Einstufung in den
  letzten 4 Handelstagen gewechselt. Spalte `trend_light` („Ampel“) hinter Subst, in Standard **und** Live ausgeliefert sichtbar; im Detail-Sheet oben rechts auf der Handelsregel-Karte, Text
  in deren Details. Quelle Kerzen, ab dem letzten Kerzentag `tv_data.sma_hist` (seitdem mit Schlusskurs als 6. Wert, ältere Zeilen über `snapshot`). Kann dem 200er-Trend widersprechen.
  **Reine Anzeige**, zählt nirgends mit: kündigt im Rückblick (`tools/backtest/trend-light.mjs`) Farbwechsel an, keine Renditen. Test `node tools/trend-light/test.mjs`.
- **Handelsregel, Fassung 2** (`lib/trade-rules.js`, seit 26.12.2026, Vorgabe David): Einstieg und Risiko getrennt. Vier Einstiegskriterien mit eigener Bewertung —
  Marktumfeld (Rückenwind · gemischt · Gegenwind) · Kursstabilität (kritisch: ≥ 30 % unter 52W-Hoch und unter SMA200) · Trendrichtung (200er-Trend) · Einstiegschance (Momentum ≥ 80,
  3M oberes, Woche unteres Drittel der Region) — und die Risikosteuerung (Überdehnung > 60 % über SMA200, Größe nach ATRP, Vorgabe −15 %), die das Urteil nie ändert. Urteile in
  Rangfolge: `market` · `knife` · `trend` · `na` · `wait` · `mom` · `mid` · `early` · `maybe` · `go`; der Text nennt, worauf man wartet. `block` (Messer, kein Aufwärtstrend) sperrt die Kaufzonen im
  Reiter Entry, nicht der Ton. **Marktumfeld weist Sektor, Sub-Sektor, jedes Thema, These und Gesamtmarkt einzeln aus** (`parts` aus `lib/market-fit.js`, `lead` = maßgebliche Breite):
  Sub-Sektor ab 10 Titeln, sonst Sektor; < 40 % Gegenwind, ab 50 % Rückenwind; Thema (`theme_signal`) und These (Sektor-Desk) verschieben zusammen um höchstens eine Stufe; schwacher
  Gesamtmarkt (`lib/market-regime.js`) begrenzt auf „gemischt“. Schwellen in `TR`/`FIT`/`REGIME`. **Auf der Karte keine Hinweis- und Rechentexte** (Vorgabe David), die Berechnung steht im
  Glossar (Eintrag `regel`, i-Knopf auf der Karte), dort mitziehen. **Reine Anzeige**, zählt nirgends mit. Regeln einzeln geprüft, die Kombination nicht. Marktlage: drei Proxy-Runden,
  höchstens alle 6 h je Gerät, geladen mit offenem Trend-Tab, Briefing oder sichtbarer Spalte „Regel“ (`scheduleRegime`). Test `node tools/trade-rules/test.mjs`.
  **Spalte „Regel“** (`trade_rule`, hinter „Ampel“, in Standard und Live ausgeliefert sichtbar): Kurzform `RULE_SHORT` plus vier Punkte je Kriterium, Sortierung `ruleSort`; Rechnung
  gemeinsam mit dem Monitor über `ruleOfCandidate` in `app.js`. Der Momentum-Rang heisst auf der Karte **„Stärke 6–12M“** (Verwechslung mit dem ME). Rückblick zur Strenge:
  `node tools/backtest/trade-rules.mjs`. **Zwei Stufen** (26.12.2026, David): „günstig“ unverändert, dazu „möglich“ (`maybe`: Stärke 6–12M ab `TR.momentumMin` = 67, 3M obere
  Hälfte = `p3mid` der Marktlage, Woche weiter unteres Drittel; Zustand `near` = grüner Umriss). `mom`/`mid` messen seitdem gegen die lockere Schwelle. Karte ab „Einstiegskriterien“
  zugeklappt (`crit` in `TB_OPEN`).
- **Branche statt Marktumfeld** (seit 29.12.2026, David; geht den Beschreibungen zu Marktumfeld, `market`, „Umfeld bremst“ und „Rückenwind/Gegenwind“ im Briefing vor): Die Handelsregel hat **drei**
  Einstiegskriterien (Kursstabilität · Trendrichtung · Einstiegschance), das Urteil `market` ist entfallen, weil die Sperre im Rückblick nichts brachte. Rückenwind/Gegenwind steht als „Branche“ in der
  Risikosteuerung (`risk.env`) und ändert weder Urteil noch Farbe, nur der Satz nennt bei günstig/möglich Gegenwind und schwachen Gesamtmarkt. Dieselbe Rechnung je Sektor und Sub-Sektor in
  **Märkte › Sektoren** (`nodeFit` in `lib/market-fit.js`, `fitTag`/`fitHtml` in `sector-map.js`): Zeile „US ↗ EU →“, im Detail Kasten „Rückenwind und Gegenwind“; Themen zählen dort nur beim Sub-Sektor,
  ohne 10 Titel in der Region kein Wert. Das Panel lädt die Marktlage (`loadMarketRegime`, höchstens alle 6 h). Der Abschnitt im Briefing (`windBlock`) ist gelöscht, `sector_best/worst` nutzt weiter die
  Live-Zusammenfassung. Die Karte „Themen-Radar“ heißt „Themen“. Glossar: Eintrag `wind`.
- **Monitor-Reiter, zwei neue Karten, Spalte „S20 %“** (seit 29.12.2026, Vorgabe David): Der erste Reiter im Monitor-Modal heißt **„Monitor“** (vorher „Dynamik“, Schlüssel `dynamics` und ältere
  Ortsangaben hier unverändert). Neue Karten im Umschalter, verknüpft wie die übrigen: **Trenddauer** (`components/span-map.js`, Schlüssel `dur`: Handelstage seit der letzten Kreuzung SMA20/SMA50 gegen
  Kursentwicklung seitdem, Farbe = Trend-Ampel, Schalter Alle | Aufwärts | Abwärts) und **Wachstum · 6M** (`components/growth-map.js`, Schlüssel `gro`: Umsatz | Gewinn gegen Vorjahr, 12 Monate | Quartal,
  gegen `perf_6m`, Linien = Median der gezeigten Titel). Rechnung `lib/trend-span.js` (`trendSpan`, `sma20Slope`), Reihe `trendSeries` aus `trend-light.js`; beginnt der Trend vor den Kerzen, gilt eine
  Mindestdauer (`min`, Umriss), ohne genug Historie kein Wert. Nicht dasselbe wie die Spalte „Dauer“ (Alter des Bias). **„S20 %“** (`sma20_slope`, hinter „200er“, in Standard und Live sichtbar): Änderung der
  SMA20 über 5, darunter über 20 Handelstage. Alles reine Anzeige, nicht im Rückblick geprüft. Test `node tools/trend-light/span.test.mjs`.
- **Monitor › Umbrüche** (zweiter Reiter, Schlüssel `upheaval`, **Fassung 3** seit 31.12.2026, Vorgabe David: reines Filterfenster mit Kacheln; Rechnung `lib/upheaval.js`, Anzeige `components/upheaval-panel.js`): Veränderung (`KINDS`,
  `SIGS`), Formationen (je Schlüssel aus `CP_NAME`, Stand-Filter `st.state`), Gruppen und Neuzugänge. **Tippen** öffnet alle Titel der Kachel in der Kartenansicht (`onShowHits(…, { cards: true })` schaltet um), **langes Drücken**
  den Glossar-Eintrag (`lib/long-press.js`, Ereignis `discovery:glossary`, Einträge `um_*` und `form_*`). Keine Titelzeilen und Meldungen im Fenster; `loadNews` dort nutzt nur noch die Karte der Liste. Titel **ohne Auge** aus Watchlist,
  Archiv und Inbox (`loadPool`). Maß der Bewegung = `perf_w` gegen den Median der Region ÷ (ATRP × √5), „davor“ = `perf_1m` ohne die letzte Woche. Chartsignale höchstens `UM.sigDays` = 5 Handelstage alt. ATRP unter 0,8 % fällt bei Bewegungen weg. Test `node tools/upheaval/test.mjs`.
- **Szenarien zu Formationen** (seit 31.12.2026, Vorgabe David; `lib/formation-scenarios.js` rein, Test `node tools/formation-scenarios/test.mjs`): eine Quelle für Glossar-Schema (`components/formation-figure.js`), Karte und Prog. Marken und Ziele gerechnet,
  Verlauf schematisch. Beide Ausbruchswege gleich kräftig, Etikett „Lehrbuch“ an der Lehrbuchrichtung, Zahl = gemessene Häufigkeit (`FM`, Auszählung `tools/backtest/formations/`; ändert sich die Erkennung, neu auszählen). **Karte:** Tipp auf die Signal-Kachel
  (`toggleScen`) klappt auf und zeichnet, nochmal blendet aus; nur wenn der Ausschnitt bis heute reicht, nur dann dehnt sich die Preisachse. Der Nachtlauf speichert dafür `hi, lo, up, down, atr, trend` in `formation.best`; ohne sie zeigt die Kachel nur den Kegel.
- **Treiber-Skala** (seit 31.12.2026, Vorgabe David; `lib/driver-gauge.js`): alle Treiber eines Titels in einer Zeile, je Name · Schiene mit Punkt (links wenig, rechts viel) · ein Wort, Farbe = günstig/heikel, Antippen = Glossar. Neuer Treiber: Funktion mit { label, pos, word, tone, gl, title } in `driversOf`
  eintragen. Steht in der aufgeklappten Karte und im Reiter Entry. Bisher **Leerverkäufe** (nur US, Feld `short` {pct, dtc, date} aus dem Formationen-Nachtlauf, `tools/formations/short.mjs`: FINRA-CSV ohne Schlüssel, Rang unter den 2.400 größten US-Aktien; starke Aktie + unterste 20 % = „günstig“, oberste 20 % bei
  starker oder schwacher Aktie = „heikel“; Rückblick `tools/backtest/shorts/`) und **Volumen** am Ausbruch. Reine Anzeige. Insiderkäufe brachten nach dem ersten Tag keinen Vorsprung und sind deshalb kein Treiber.
- **Volumen am Ausbruch** (seit 31.12.2026, Vorgabe David; `volumeRead` in `lib/chart-patterns.js`): Treiber-Skala in Karte, Prog. und Entry, nur bei gültigem Ausbruch. Nach oben ab 2,5-fach „stabiler“ (nie „stützt“, David), unter 1 „wackelig“, nach unten ab 2,5-fach „gebremst“, sonst „neutral“ (`VOL_READ`). Gemessen am Rückfall hinter die Linie, klein, nicht formationsspezifisch; auf die Rendite gegen gleich schwankende Titel nur in Europa leicht, in den USA nicht
  (`tools/backtest/formations/hypo-*.mjs`, `volume.mjs`); Level-Nähe, Berührungen, Dauer und Rücklauf halfen nicht und sind bewusst nicht eingebaut. Der Nachtlauf speichert `vol` in `formation.best`.
- **Kegel** (seit 31.12.2026, Vorgabe David; `lib/forecast-cone.js` rein, Test in `tools/formation-scenarios/test.mjs`): legt alle Ansätze aus Prog. gewichtet zu einem Mittelweg zusammen (`CONE.w`: marktüblich 30 · Momentum 25 · Analysten 20 ·
  fairer Kurs 15 · Formation 10; Fehlendes geht an marktüblich) und zeichnet darum 50 %- und 80 %-Bereich. Relativ zum Kurs, deshalb währungsfrei. Anzeige im Prog.-Schema (dort kommen auch alle „P“ aus dem Kegel) und in der Karte über 3 Monate
  (`coneOf`, auch ohne Formation, deshalb ist die Signal-Kachel immer tippbar). Breite an 1.122 Aktien angepasst und an der zweiten Hälfte geprüft (`tools/backtest/formations/cone.mjs`), Gewichte gesetzt. Reine Anzeige, Prognose-Ring unverändert. Glossar `kegel`.
- **Firmentext `biz`** (seit 29.12.2026, ohne KI; `tools/company-lines/`, letzter Schritt des Bucket-Refresh, von Hand `company-lines.yml`): je Aktie {de, kw[], cc, v, at} am Kandidaten: knapper deutscher Text aus der
  FinanceDatabase (MIT), Schlagwörter und Firmensitz (die ISIN nennt oft nur den Registersitz). Feste Texte in `overrides.json`; bei geänderter Rechnung `LINE.version` hochzählen, dann werden alle neu geschrieben.
- **Übersetzung** (`ui/lib/translate.js`): Englisch → Deutsch ohne Schlüssel, direkt aus Browser und Node: Google-Endpunkt (inoffiziell, drosselt mit 429), ersatzweise MyMemory (5.000 Zeichen/Tag), sonst Original. Zwischenspeicher
  `discovery_tr_de`. Nur öffentliche Texte übergeben, nie eigene Daten.
- **Trend-Tab kompakt** (seit 25.12.2026): Handelsregel · vier Kacheln (Score, ME, TW, 200er) · aufklappbare Zeilen Richtung (Bias) · Einstieg (ME) · Warnzeichen (TW) ·
  Sektor · SMA-Linien · Technik und Stimmung (`trendSections`, `trendAcc`). Offene Zeilen merkt `TB_OPEN` für die Sitzung. Erklärtexte stehen hinter `explain()`. Neue Blöcke
  als Zeile ergänzen, nicht offen darunter. Trend-Ampel-Text und „Zusammenspiel“ stehen in den Details unten auf der Handelsregel-Karte. Das Dossier klappt die Zeilen für das Bild auf.
- **Kurze Historie** (`lib/short-history.js`, seit 25.12.2026, Methode und Rückblick `docs/IPO_PROXIES.md`): Titel ohne SMA200 (`isShort`, z. B. nach einem Börsengang)
  bekommen Ersatzwerte (`proxy: true`, gepunktet unterstrichen über `.is-proxy`, Grund im Tooltip, Block „Kurze Historie“ im Reiter Trend). `anchorOf` = längste SMA mit Verlauf
  (100 → 50 → 20 → 10) für 200er, ME und TW, „flach“ dort breiter (`SCALE`); Score = Momentum aus 6M/3M/seit Handelsbeginn, zur Mitte gezogen (`MOM_PROXY`, Tabellen
  `mom6/mom3/mom1` in `score-ref.js`); Substanz = Zahlen des letzten Geschäftsjahres; ±20 % = `volatility_m`, wenn die ATRP fehlt. TW und 200er brauchen rund 20 Handelstage.
  ZielΔ hat keinen Ersatz. Ersatzwerte zählen nicht in Markttag-Ampel und Signal-Journal. Scanner-Spalten 146–150: `ipo_offer_date` und vier `_fy`-Felder.
  **Yahoo:** `range=max&interval=1d` liefert keine Tageskerzen (je nach Alter Stunden bis Monate), immer `2y`/`10y` oder `period1`/`period2` nehmen.
- **Sektor-Entwicklung** (seit 05.12.2026, Detail-Sheet › Trend nach dem Qualitäts-Einstieg, `renderSectorBlock`): Logik
  `lib/sector-context.js` (rein): `peerStats` = Median 1W/1M/3M/6M (`perf_w/perf_1m/perf_3m/perf_6m`) für Sub-Sektor und Sektor
  aus **allen** Buckets (Dubletten einmal, ohne den Titel selbst) plus Rang im Sub-Sektor nach 3M; `sectorEtf` = US-Branchen-ETF
  (SPDR je TV-Sektor, Sub-Sektoren mit eigenem ETF wie SMH/IBB/IGV/IHI/ITA/KRE gehen vor; Miscellaneous ohne);
  `etfRelation` = Korrelation und Beta der Tagesrenditen über 60 (und 120) gemeinsame Handelstage aus `swing_analysis.ohlc`
  gegen die ETF-Kurse, relative Stärke 1W–6M, Linie 6M (beide = 100); `sectorVerdict` = eng ≥ 0,6 · mittel ≥ 0,3 · lose.
  ETF-Kurse: `lib/sector-etf-fetch.js` (Yahoo chart v8 über die scrape-proxy, **eine Runde je ETF und Sitzung**, Fehler
  2 min gesperrt). Geladen über Aktion `sectorContext` in `app.js`, sobald der Trend-Tab offen ist (`maybeLoadSector`, auch nach
  Wischen und wenn Kerzen nachkommen), Ergebnis nur im Speicher (`_sc`, nicht-aufzählbar). Für Nicht-US-Titel ist der US-ETF nur
  eine Näherung (Hinweis im Block).
- **Sektor-Korrelation in Liste und Monitor** (seit 05.12.2026, `lib/sector-corr.js`): dieselbe Rechnung wie der Trend-Block
  (`etfRelation`, r der Tagesrenditen über 60 T gegen den Branchen-ETF), synchron je Titel gecacht; ETF-Kurse lädt
  `loadSectorCorr` in `app.js` beim Bucket-Laden (drei parallel, eine Runde je ETF und Sitzung, geteilt mit dem Detail-Sheet).
  Nur Titel mit `swing_analysis.ohlc`. Spalte **„Sek-r“** (Standard nach „ØGr/M“, `SECCORR_COL`: r, blau = eng ≥ 0,6, blass = lose
  < 0,3, zweite Zeile ETF · rel. Stärke 3M; seit 08.12.2026 sortiert der Kopf im Kreis r ↓ „Sek-r eng“ · r ↑ „Sek-r lose“ · „Leader“ (rel. Stärke 3M ↓, Schlüssel `sec_rs`) · „Nachz.“) und Monitor › Dynamik Karte **„Sektor-Korr.“** (`components/sector-corr-map.js`,
  Schlüssel `scr`: x = r, y = rel. Stärke 1M/3M/6M, Farbe = Mega-Cluster, Bereiche eng·vorn / eng·hinkt / eigene Stärke / eigene Schwäche,
  filtert wie die übrigen Karten).
- **Filterleiste** (seit 06.12.2026): nur Knöpfe, rechtsbündig (`#alerts-toggle` mit `margin-left:auto`), Reihenfolge
  🔔 · Ungesehen · ⧉ · Auge (`#subnav-watch`, nur Watch/„Watch + Archiv“) · ★ · Kontrolle (`#subnav-control`, Lucide-Trichter,
  SVG lokal in `app.js`) ganz rechts; keine Dropdowns mehr (auch Mega/Sectors entfallen). Auge und Kontrolle sind dieselben Elemente wie früher in der Subleiste,
  `renderFilterbar` hängt sie nach jedem Neuaufbau wieder ein (`fbMoved`). Gespeicherte Werte der entfallenen Dropdowns
  (Score · Size · TR · LS-Trend · Mega · Sectors) werden beim Laden geleert.
- **Kontrolle › „Neu“** (seit 09.12.2026, `control-modal.js`, Knopf `#subnav-control`): Schieberegler Alle · 24 h · 2 · 3 · 7 · 14 · 30 · 60 · 90 Tage
  (`NEW_STEPS`, Kriterium `newDays`) auf `first_discovered_at`, Zähler neben dem Wert; „Auswählen“ zeigt die Treffer dann als
  Trefferliste (`showPinnedInList`) und markiert sie, ohne Regler wie bisher nur Markieren.
  **Bias-Ebenen, ME, PerfW** (seit 23.12.2026): Regime · Trend · Momentum je einzeln als Knöpfe positiv/neutral/negativ (`computeBias().dirs`, wie
  die Ring-Segmente, neutral bis ±0,15), ME nach Stufe (stark · gut · nahe · lauert · kein, Titel ohne ME = kein), beides mit Trefferzahl
  (`SEGS`: ODER in der Zeile, UND zwischen den Zeilen, gezählt mit allen übrigen Kriterien); PerfW als Regler von–bis −15…+15 %, an den Enden
  offen. Titel ohne Wert fallen nur bei gesetztem Kriterium heraus. Ist eines davon gesetzt, öffnet „Auswählen“ ebenfalls die Trefferliste (`criteriaNote`).
- **Aktien/ETF-Schalter** (seit 08.12.2026): ganz links in der Filterleiste zwei Segmente „Aktien“ · „ETF“ (`.type-switch`,
  `uiState.fType`, gemerkt, Filter `type` = `stock`|`etf`, Prüfung über `instrumentType` aus `lib/instrument-type.js`);
  Einfachauswahl, nochmal tippen = alle.
- **Farbmarkierung** (seit 06.12.2026, `lib/color-tags.js`): langes Drücken (500 ms) bzw. Rechtsklick auf die Symbolzelle öffnet
  `openColorTagPicker` in `app.js` (sechs Farben ohne Blau/Grau/Gold, ✕ entfernt). Gespeichert als `color_tag` am Kandidaten
  (Blob, alle Geräte), Streifen links `row-ct` mit `--ct`; seit 07.12.2026 schlägt die Farbe das Auge, der Stern bleibt aussen gold
  (Stern + Farbe: gold aussen, Farbe innen); die Farbe schlägt auch Bucket- und Ungesehen-Streifen.
  Farbfilter (seit 07.12.2026 `components/color-filter.js`, `#filter-color`, `uiState.fColor`, Filter `color`, `none` = ohne Farbe) links vor
  den Knöpfen: ein Punkt statt Text, weiß ohne Auswahl, sonst in der gewählten Farbe (mehrere = Tortenstücke); die Leiste zeigt
  Farbtupfer, gewählte tragen einen Ring statt Häkchen, ✕ hebt auf. Seit 09.12.2026: **Tippen sortiert nach Farbe und öffnet zugleich die Leiste** (`toggleColorSort`, Schlüssel `color_tag` = Reihenfolge in `COLOR_TAGS`, ohne Farbe ans Ende; Knopf mit Akzent-Ring `.is-sorted`); in der Leiste vorn ein Sortier-Knopf (`.cf-sort`, Lucide arrowUpDown), der die Farb-Sortierung aus- und wieder einschaltet (aus = vorherige Sortierung).
- **Spalte → Detail-Reiter** (seit 06.12.2026): Tippen auf eine Zelle öffnet das Detail-Sheet im passenden Reiter
  (`detailTargetFor` + `DETAIL_TAB_BY_KEY` in `candidate-list.js`, nach Sortierschlüssel, gilt in allen Ansichten);
  **Sup · Range · Res** öffnen den großen 1J-Chart mit Levels und Alerts (`candidateDetail.openChartFull`, statt des Alert-Fensters).
  Symbol, Name und Score öffnen wie bisher.
- **Ansichts-Dropdown** (seit 06.12.2026): Standard · Trade · Score · Meta · Preis · Fundamental als `<select id="view-select">`
  rechts neben dem Live-Schalter (`renderSubbar`); die frühere Segment-Leiste `#view-switch` trägt nur noch den €/$-Knopf.
- **Live-Schalter** (seit 06.12.2026): Das frühere Modus-Label „Live“/„Mock“ rechts in der Subleiste (`#mode-badge`) ist ein
  Knopf (`updateMockBadge` in `app.js`, `uiState.liveCols`, gemerkt): aktiv blendet er in der Standard-Ansicht **LS · LSΔ · ATRP**
  ein (`candidateList.setLiveCols`): seit 07.12.2026 schaltet er zwischen den Spalten-Layouts „standard“ und „live“ um.
- **Spaltenfilter** (seit 23.12.2026, `components/column-filter.js`): lange drücken (500 ms, Kopf oder Zelle; Desktop auch Rechtsklick) auf **„Setup“** (Standard
  und Trade) oder **„Land“** öffnet eine Mehrfachauswahl mit Trefferzahlen (zählen mit allen übrigen Filtern). ODER in der Spalte, UND zwischen Spalten
  (`filters.setup`/`filters.land`, `passesColumnFilters`), wirkt auch in einer geöffneten Trefferliste, ohne Vorauswahl der Zeilen, nur für die Sitzung. Aktiv:
  Spaltenkopf in Akzentfarbe, Pille in der Filterleiste (Tippen ändert, × hebt auf). Weitere Spalte: Eintrag in `COLUMN_FILTERS` und `BY_COLUMN`, Zelle mit Klasse `colf-cell`.
- **Glossar** (seit 23.12.2026, `components/glossary-modal.js`, Inhalte und Suche `lib/glossary.js`): ein zentrales Fenster, Zugänge i-Knopf `#btn-glossary` (Topbar, links
  neben den Einstellungen) und langes Drücken bzw. Rechtsklick auf einen Spaltenkopf (`keyAt` in `candidate-list.js` → Aktion `glossary`, Eintrag steht aufgeklappt oben).
  Spalten mit Filter (Setup, Land) öffnen weiter den Filter. Eintrag: `keys` = Sortierschlüssel, dazu short/read/warn/calc/rel. Schwellen kommen aus ME, SMA_TS, REV, DYN, MD;
  **von Hand mitziehen** bei Änderungen an Bias, Score, Health, Entry, PCHS, Stärke, Mom, Trend-Radar und fairem Kurs. Spalten ohne Eintrag zeigen ihren Kopf-Tooltip unter „Weitere“.
- **Spalten-Editor** (seit 07.12.2026, `components/column-editor.js`, Logik `lib/column-config.js`): Knopf `#cols-btn` (Lucide sliders)
  seit 08.12.2026 ganz links in der Subleiste, nur in der Standard-Ansicht. Zwei Reiter Standard/Live, je Spalte Schalter, Griff zum Ziehen
  (nur der Griff, `touch-action:none`, Listener am Dokument, weil das Umhängen im DOM eine Pointer-Capture löst) und ↑/↓; gilt sofort,
  **nur Gerät** (localStorage `discovery_std_cols` {standard|live: {order, off}}). Ausgeliefert: Standard ohne LS · LSΔ · ATRP und ohne
  Sup · Range · Res; Live ohne Name, LS · LSΔ · ATRP · Sup · Range · Res vorn. Symbol, ★ und Aktion sind fest. Kopf und Zellen der
  Standard-Ansicht entstehen aus denselben Maps (`H` in `renderThead`, `C` in `renderRows`) über `stdCols()`; Trenner `col-group-start`
  an jedem Gruppenwechsel (`withGroupStart`). Seit 08.12.2026 zusätzlich Gruppe **„extra“** (Andere Ansicht, ausgeliefert aus): RSI · Trend · Mom · Health · Perf1M · Perf3M · V/Ø30d · Brk↑% · MCap · KGV (seit 13.12.2026, `tv_pe`, Tippen → Reiter Fund.) · Earnings; Seit 23.12.2026 wählbar (ausgeliefert aus, hinter „Name“): **„Land“** (`isin_cc`, `lib/isin-country.js`): Flagge des Landes aus den ersten zwei Zeichen der ISIN (Sitz des Emittenten, z. B. KY bei vielen chinesischen Titeln), Ländername im Tooltip, sortiert alphabetisch nach deutschem Namen, ohne ISIN ans Ende; seit 26.12.2026 runde SVG-Flaggen aus `ui/vendor/circle-flags/` (MIT, `flagImg`) statt Emoji. Dieselbe Flagge steht im Detail-Sheet vor dem Firmennamen. Seit 22.12.2026 wählbar (ausgeliefert aus): **„CRV“** (`crv`, `crvCell`): Chance-Risiko aus `momentumEntry(c).crv`, Einzelheiten im Tooltip, grün ab 2, rot unter 1. Kopf und Zelle kommen über `viewColumn(key)` aus `VIEWS` (id = Schlüssel der anderen Ansicht), keine Einträge in den Maps nötig. Seit 24.12.2026 hinter dem alten Score (in Live ausgeliefert aus): **„Score“** (`score_neu`, bis 25.12.2026 „Score neu“) und **„Subst“** (`substanz`, Substanz; Kurzform nur in der Tabelle). **Umbenennung 25.12.2026 (David):** Der bisherige Score heißt überall „Score alt“ (`tv_overall_score`), Schlüssel und Rechnung unverändert; Kontrolle, Signal-Matrix und Rotation nutzen ihn weiter. Der Ring im Kopf des Detail-Sheets zeigt den Score des offenen Reiters (siehe „Reiter-Score“). **„TV·1T“** (`tv_rating`, `tv_data.rating` = Recommend.All, wählbar in Standard und Live, ausgeliefert aus) ist das technische Tagesurteil, im Detail-Sheet › Trend als „TradingView-Technik (Tag)“ statt im Fund.-Tab. Score und Substanz: Logik `lib/score-neu.js`, Vergleichstabellen `lib/score-ref.js` (gebaut mit `node tools/score-ref/build.mjs`, etwa monatlich neu, dann `?v=` hochzählen). Score = Trade bis 3 Monate (75 % Momentum, 25 % Zahlen), Substanz = Anlage 2–3 Jahre, bewusst **kein Mischwert**. Die Auto-Rotation wählt seit 25.12.2026 danach aus; alter Score, Rankings und Monitor nutzen beide nicht. Felder `perf_y`, `total_assets_fq` u. a. kommen mit der nächsten TV-Aktualisierung, vorher „—“. **Indikatoren bereinigt (24.12.2026, David):** Entry (alt), Stärke, MTFA, PCHS, Mom, SMA-T, TrdR und Health haben keine Spalte mehr (Rückblick ohne Vorhersagekraft); gerechnet wird weiter, weil alter Score, Rotation und Monitor sie nutzen. Health ist in Fund.-Tab, Vergleich und Kontrolle durch Substanz ersetzt (`lib/new-scores.js` = gemeinsame, gecachte Werte). Größe nach ATRP (`sizeFactor`) steht im Detail-Sheet › Trade. **„ZielΔ“** (`pt_drift`, `lib/pt-drift.js`, Score-Ansicht, in Standard wählbar): Zieländerung minus Kursänderung aus `tv_data.pt_hist` (ein Stand je Woche ab 24.12.2026), nur Zusatzinfo. Alert-Fenster: Stop-Loss füllt das Preisfeld mit −15 %. Ampel: unter 40 % der US-Aktien über SMA200 höchstens gelb (`MD.breadth200Cap`). Offen: Setup, danach Rotation. Dahinter **„+20%“** und **„−20%“** (`odds_up`, `odds_down`, `lib/move-odds.js`, Methode `docs/MOVE_ODDS.md`; Live ausgeliefert aus): gemessene Häufigkeit, dass ein Schlusskurs in 15 Handelstagen 20 % höher bzw. tiefer liegt, nur nach ATRP und Region; im Detail-Sheet › Trade als Balkenpaar. Immer beide Seiten zeigen, zählt in keinem Score. **Neue Standard-Spalte:** in `STD_COLUMNS` und in beiden Maps eintragen, sie erscheint
  bei allen gespeicherten Layouts hinten. Er steuert zugleich jeden automatischen LS-Abruf (siehe Startzeit › LS).
- **Tabelle | Karten** (seit 30.12.2026, Vorgabe David; `#layout-switch` in der Subleiste, `uiState.cards`, je Gerät, Standard Tabelle): zweite Darstellung derselben Liste (`setCards` in `candidate-list.js`). Jede Zeile
  bleibt eine `<tr>`, per CSS (`.is-cards`, Ende von `styles.css`) als Karte gesetzt, deshalb gelten Filter, Sortierung, Farbstreifen, lange drücken und Spalte → Reiter unverändert. Zellen in Kopfreihenfolge: Flagge (antippen =
  auswählen) · Symbol · Kurslinie (eigene Spalte `cd-line`, Kopf „3 Monate“ sortiert nach `tv_perf3m`) · 1 bis 3 Werte, danach Firma, Firmentext, Börsenwert und Zeichen (`signalsOf` in `upheaval.js`). Pfeil klappt auf (`toggleCard`): erst dann lädt die Meldung (eine Proxy-Runde), dazu Themen, Eckdaten,
  Stern, Auge, Alarm. Werte wählt der Spalten-Editor, Reiter „Karten“ (Layout `cards` in `column-config.js`: `CARD_MAX`, `CARD_ON`, `CARD_LABEL`; zu breite Spalten in `CARD_SKIP`, eine neue Spalte dort auf 62 px prüfen).
  **Live-Schalter:** eigenes zweites Set wie bei der Tabelle (Layout `cards_live`, Reiter „Karten live“, ausgeliefert LS · LSΔ · ATRP, `CARD_LIVE_ON`; Prüfung auf Kartenlayouts über `isCardLayout`).
  **Aussehen** (30.12.2026, David, Variante A): einzeln stehende Karten mit Schatten (`--cd-face`, `--cd-shadow`, im dunklen Design hellere Fläche und Rand), Werte rechts in 17 px mit einer Nachkommastelle und Einheit (`cdPct`, `cdPrice`; ab 100 %
  bzw. 1.000 € ohne, unter 10 € zwei). Wertespalte 62 px, breitere Inhalte stehen in 14 px (Liste in `styles.css`). **LS-Aktualisierung:** `cardLsCell` pulsiert beim Laden, zählt dann vom alten zum neuen Wert (`rollCards`) und leuchtet grün/rot;
  den alten Kurs hängt `refreshLsFor` als nicht-aufzählbares `_from` an. Die Liste wird während eines Laufs mehrmals neu gezeichnet, deshalb laufen Animationen über Startzeit und negatives `animation-delay` weiter.
  **Antippen** (30.12.2026, David): klappt die Karte auf und zu; das Detail-Sheet öffnet nur der Knopf „Details“ (`.cd-detail`) in der aufgeklappten Karte. Spalte → Reiter gilt nur in der Tabelle.
  **Kursgrafik der aufgeklappten Karte** (Fassung „Zeitraum frei ziehen“, 30.12.2026, Vorgabe David; Rechnung `lib/card-chart.js`, Zeichnung und Gesten `components/card-chart.js`, Test `node tools/card-chart/test.mjs`): oben der
  gewählte Zeitraum (Start 6 Monate, mindestens 5 Handelstage), unten die ganze LS-Historie mit zwei Griffen für Anfang und Ende, die Fläche dazwischen verschiebt. Die Länge bleibt beim Öffnen der nächsten Karte (`cardWin` {a, b} = Handelstage vor
  heute, nur Sitzung). Zeitleiste nicht linear (`POW` 0,6): jüngere Zeit bekommt mehr Platz. **Auflösung je Ausschnitt einheitlich, nie gemischt:** Schlusskurse alle 42 … 2, 1 Handelstage, höchstens rund 130 Punkte, Raster vom jüngsten Tag aus (kein
  Flackern); bis 10 Tage Tagesverläufe, wenn sie für jeden Tag vorliegen (`ls_history` + `ls_quote.series`, heute anteilig nach Uhrzeit). Linien: nächster Support/Resistance wie die Liste, mit dem Kurs der Grafik gerechnet (kräftig, gestrichelt =
  Alarm scharf), zwei weitere Resistances und ein Support (gepunktet), Einstand (`mk_entry`, gold), ATH (Maximum aus `high_all`, LS-Historie und heutigem Hoch); sie dehnen die Preisachse höchstens auf das 4-Fache der Kursspanne (`CC.grow`, Zonen
  und ATH 2-fach), sonst Beschriftung mit Pfeil am Rand. Unabhängig vom Live-Schalter. Lädt beim Aufklappen (`loadCardData`: Historie einmal je Sitzung, Tagesverlauf ab 5 min Alter), sonst gespeicherte Kerzen. `cleanHistory` entfernt Wochenenden und
  einzelne unbereinigte Kurse vor Splits. Antippen der Grafik (`.cc-open`) öffnet das Vollbild (`openChartFull({ back: true })`), Schließen führt zurück zur Karte. Die LS-Historie reicht 10 bis 20 Jahre, nicht nur zwei.
  **Karten ohne Live-Schalter** (30.12.2026 abends, Vorgabe David; geht Kurslinie und Startwerten darüber vor, Klasse `.is-basis`): Start RSI · Substanz · Score (`CARD_ON`; `CARD_REV` verwirft einmalig ältere gespeicherte Auswahl). Kurslinie
  `trendSpark` (`title-bits.js`): Tagesschlüsse über 3 Monate, ab Trendbeginn (`trendSpan`) farbig mit Ring, darunter Trenddauer und Entwicklung seitdem; Kopf mit zwei Knöpfen (3 M | Trend). RSI = Farbfeld `rsiTile`, bewusst nicht grün/rot.
  Substanz = `sizeRing`: Ringfüllung = Börsenwert (`mcapClass`, Skala wie Detail › Fund.), Zahl und Farbe = Substanz in den Farben des Scores, ohne Größenklasse; Score = `scoreRing` (Füllung = Score, gelber Punkt = `scoreWarn`); Betrag und Klasse stehen im Tooltip, der Betrag steht dann in den Eckdaten der aufgeklappten Karte. Sortierung im Kreis
  (`cardRing` in `setSort`): Trend lang → frisch → abwärts, Substanz stark → schwach → Börsenwert groß → klein (`mcap_usd`, in USD). Spaltenbreiten `CARD_W`. RSI-Feld und Ring gelten auch, wenn sie unter „Karten live“ gewählt sind.
  **Karten mit Signal** (31.12.2026, Vorgabe David, Variante B mit Farbband; geht dem Absatz „Karten ohne Live-Schalter“ vor): oben nur, was sich laufend ändert: Kurslinie · Trendpfeil (`trendArrow`) · Signal (`signalTile`) · ein wählbarer Wert
  (`cardMax('cards')` = 1, Start RSI, im Editor tauscht die Auswahl). Darunter feste Zeile `cd-fix` Score · Substanz · Börsenwert · Kursziel (`ptUpsidePct`), sortierbar über die zweite Kopfzeile `cd-h2`. Farbband `cd-strip` nur bei frischem Signal mit Richtung.
  **SMA200 in der Karte** (31.12.2026 vormittags, Vorgabe David; geht der Reihenfolge darüber vor): Kurslinie mit SMA200 (`trendLine200`, Farbe `--sma-200`, gestrichelt am Rand = weit außerhalb, höchstens `S200_ROOM` der Kursspanne) und darunter Leiste mit
  Trendpfeil und Tagen, eine Spalte mit zwei Kopfknöpfen (3 M | Trend). Danach erster Wert · Signal · zweiter Wert (`cardMax('cards')` = 2, Start `s200_dist` und RSI, beide im Spalten-Editor tauschbar). `CARD_REV` 4 behält den gewählten Wert der Fassung 3.
  **SMA200 in der Kursgrafik der aufgeklappten Karte** (31.12.2026, David; `lib/card-sma200.js`, Test in `tools/card-chart/test.mjs`): Kurve mit Wert, auch bei Live. Im Bereich der Kerzen die SMA200 der Heimatbörse, umgerechnet wie `cardFormation`, davor
  aus den LS-Kursen gerechnet, Übergang über 120 Tage angeglichen; dehnt die Preisachse höchstens 2-fach. Beschriftung ohne Prozent, weil „SMA200“ auf der Karte den Abstand mit anderem Bezug nennt.
  **Signal** `lib/card-signal.js` (rein, Test `node tools/card-signal/test.mjs`): Ausbruch aus einer Formation (≤ 10 Handelstage, Alter der Kerzen eingerechnet) vor Wechsel der Trend-Ampel vor Kreuzung der SMA200; grau = Formation im Aufbau oder Fehlausbruch.
  Reine Anzeige, nicht im Rückblick geprüft. Aufgeklappt Tabelle `cd-dl` (Signal, Ziel der Formation, Trend, Kursziel, weitere Zeichen) statt Themen, auch bei Live. Kartenzeilen: 1 Band · 2 Werte · 3 feste Zeile · 4 Firma; die Flagge sitzt per Subgrid in Zeile 2, bündig zum Symbol.
  `sizeRing`/`scoreRing` nur noch, wenn als Wert gewählt.
  **Treiber und IPO in der aufgeklappten Karte** (31.12.2026, Vorgabe David; `lib/card-driver.js` rein, Test `node tools/card-driver/test.mjs`): Zeile „Treiber“ = Vermutung zur jüngsten auffälligen Bewegung (1 Tag, 5 Tage, 1 Monat gegen die ATRP), ohne KI,
  in fester Reihenfolge: Firma (Quartalszahlen, Meldung mit passender Art `TYPES` und passendem Ton aus `news-tone.js`, SEC) · Sub-Sektor oder Thema (andere Titel aus allen Buckets, `loadPool`) · Gesamtmarkt, Analysten, Charttechnik, Gegenbewegung. Rückfall (Vorgabe David): enge Bindung an den Branchen-ETF (`followText` aus `sectorCorr`, r ≥ 0,6, wie Detail › Trend › Sektor; braucht Kerzen; eine Zeile, eigene Reihe `cd-why` über der Tabelle). Nichts gefunden = „—“.
  Nennt der Treiber eine Meldung, steht genau diese darunter (`loadCardWhy`). Keine zusätzliche Proxy-Runde. Schwellen `DR`/`WIN` gesetzt, nicht im Rückblick geprüft, reine Anzeige. Zeile „IPO“ (`ipoText`, MM/JJJJ): ROIC-Firmenprofil, sonst `ipo_offer_date`; fehlt beides samt Profil, lädt das Profil.
  **Schrift und Höhe** (31.12.2026, David, Variante B; geht älteren Größenangaben vor): Text unter dem Strich `--cd-t` = 14 px, Nebenangaben `--cd-s` 12,5 px (31.12. nachmittags, David: etwas kleiner, mehr Abstand zum Symbol), Firmenzeile „Name, Rakete (`cd-ipo` = Monat des Börsengangs) MM/JJJJ – Text“ auch zugeklappt, Trendpfeil mit Tagen links neben der Kurslinie statt darunter, Symbol 19 px (`is-long` ab 5 Zeichen 15 px, sonst angeschnitten), Zahlen in `cd-fix` 16 px fett, Einheiten klein, Block am Ende von `styles.css`. Aufgeklappt legt `fitCard` in `candidate-list.js` die Höhe der
  Kursgrafik (`PLOT_H` 124–214 px, `opts.h`) nach dem Platz auf dem Schirm fest und rückt die Karte ins Bild, damit die Knöpfe ohne Scrollen sichtbar sind. Kursziel nur noch bei Live in der Tabelle. Neue Zeilen kosten Grafikhöhe.
  **Infozeilen der aufgeklappten Karte** (01.01.2027, Vorgabe David, Variante A mit Punkteband; geht den Angaben zu `cd-dl`, Treiber und Eckdaten darüber vor; `cardInfo` in `candidate-list.js`, Rechnung `lib/card-info.js`, Test in `tools/card-driver/test.mjs`): Banner Mega-Cluster
  (Sub-Sektor, Platz und Lage nach 1 Monat unter den Titeln der App) · Kurs mit Tag, 5 T, 1 M · Treiber in Kurzform (`brief`, z. B. „Halbleiter +8,2 % · 1 M“) · Branche (Funkbalken 1–5 ab r 0 / 0,3 / 0,6 / 0,75 / 0,9, bewusst grau; ersetzt den Rückfall `followText`) · Einstieg (fünf Punkte der
  Handelsregel und Kaufzone aus dem Reiter Entry, `cardZone`) · Treiber-Skala (ab zwei Treibern in einer Zeile) · Quartal. Zeilen ohne Daten fehlen. Signal und Trend stehen nur oben; bei Live bleiben Signal und Ziel als Tabelle. Banner neutral grau (David).
  Schrift aufgeklappt 15/13,5 px. Sprünge ins Detail-Sheet (`.ci-go`, `data-tab`; nur der Pfeil rechts, nie die ganze Zeile, David): Branche → Trend, Einstieg → Entry, Quartal → Fund. Glocke oben rechts am Symbol bei aktivem Alarm (`alertBell`, rot = ausgelöst, nicht im Archiv), auch zugeklappt; die Alarmzeile unter der Kursgrafik ist entfallen.
  **Externe Seiten und KI-Chats** (01.01.2027, David): Knopf `.cd-links` rechts neben dem Mega-Cluster-Banner (`.ci-head`) klappt direkt darunter dieselbe Link-Leiste wie im Detail-Sheet auf (`linkChips` in `candidate-detail.js`, eine Quelle für beide), ohne Stift; startet in jeder Karte eingeklappt. Knöpfe der Karte teilen `.cd-go` (Farben `--go-*`, dunkel bewusst heller).
  **Kurswolke und Kaufzone in der Kursgrafik der Karte** (01.01.2027, David): violetter Nebel (`lib/price-cloud.js`, Farbe `--cloud`) = Häufung der Tagesschlüsse der letzten 12 Monate, fest, egal welcher Ausschnitt; dehnt die Preisachse nicht, Zone außerhalb = Pfeil am Rand.
  Grünes Band „Kauf lo–hi“ = `cardZone`, nur bei gültiger Handelsregel (günstig, möglich, zu früh, wie das grüne Band im Reiter Entry), nie die graue vorgemerkte Zone, nur wenn der Ausschnitt bis heute reicht. Ist die Grafik zu niedrig für alle Namen, entfallen zuerst die der gepunkteten Zonen. Reine Anzeige, Glossar `wolke`.
  **Mehr Chartfläche bei gleicher Kartenhöhe** (01.01.2027, David; geht Achsen-, Höhen- und Beschriftungsangaben darüber vor): Preisachse enger (`CC.grow` je Art, `CC.near` 8 %), ferne Linien mit Pfeil am Rand; rechts nur Werte in der Farbe der Linie statt Namen; Zeitleiste 28 statt 40 px, die
  gewonnene Höhe geht an die Grafik (`PLOT_H` 119–224). Umschalter **Kurs | %** im Kopf (`cardUnit`, localStorage `discovery_card_unit`): Preise oder Abstand vom Kurs zur Linie, der blaue Wert bleibt der Kurs, Kaufzone in % = Oberkante. Datumszeile bleibt (David).
  **Mehr Infos, Nebel, Alarmglocke** (01.01.2027, David; geht älteren Angaben zu Infozeilen, Kopf der Kursgrafik und Alarmknopf vor): Bei Aktien steht alles nach der Kurszeile (`cardInfo`, Option `fold`) eingeklappt, Tippen auf die Kurszeile selbst (Pfeil rechts, `.ci-fold`) klappt es aus, startet in jeder Karte zu; ETFs bleiben offen. Neue Zeilen kommen dort hinein und kosten
  zugeklappt keine Grafikhöhe; offen behält die Grafik ihre Höhe (`moreOpen` in `fitCard`). Dort auch Zeile „Webseite“ (`websiteOf`, lädt beim ersten Aufklappen das Firmenprofil nach, sonst Websuche). Kopf der Grafik zweizeilig, große Schalter: Nebel an/aus (`cardFog`, localStorage `discovery_card_fog`, ausgeliefert an) und Kurs | %.
  Alarmknopf unten nur in den Karten: Glocke mit Anzahl im roten Kasten, ohne Alarm Glocke mit Plus.
  In den Karten ruht die Tabellenansicht (`_tableMode`), `viewMode` ist „standard“. Gemeinsame Bausteine mit Umbrüche: `components/title-bits.js`.
  **Grafik der Live-Karte wählbar** (02.01.2027, David; geht älteren Angaben zu Kurslinie und drei Werten bei Live vor): `cards_live` hat vier Plätze (`cardMax`), die feste 3-Monats-Linie ist dort entfallen. Grafiken sind wählbare Spalten nur für dieses Layout (`CARD_GFX` in `column-config.js`, Zeichnung
  `atrpBar`/`dayLine`/`daySpan` in `title-bits.js`, Zuordnung `GFX` in `candidate-list.js`): ATRP-Balken (ausgeliefert vorn) · Tagesverlauf · Tagesspanne · Kurslinie 3 M. `CARD_LIVE_REV` behält eine ältere eigene Auswahl und stellt den Balken davor. Tagesgrafiken aus `ls_quote`, kein Zusatzabruf; nicht von heute = blass mit Datum.
- **Browser-Speicher** (seit 25.12.2026, `lib/safe-storage.js`): Einstellungen immer über `setItemSafe` schreiben, nie über ein `localStorage.setItem` mit
  leerem `catch` (bei vollem Speicher wirkte die Spaltenauswahl sonst still nicht). Bei vollem Speicher opfert es die Zwischenspeicher aus `CACHES`, älteste
  zuerst; `tidyStorage` räumt beim Start Abgelaufenes weg. Neuer Zwischenspeicher je Titel: Präfix in `CACHES` eintragen, Eintrag mit `at`.
- **Marker-Band links** (seit 05.12.2026, CSS `row-eye`/`row-star` an der Checkbox-Zelle, wo vorher nur der Ungesehen-Balken stand):
  Auge (`watch_flag`) blau, Stern (`in_portfolio`) gold, beides gold aussen + blau innen; die Ungesehen-Tönung der Zeile bleibt. Seit 06.12.2026
  zusätzlich die Bucket-Farbe nach dem ersten Öffnen (`row-bw` Watchlist hellblau, `row-ba` Archiv grau, Auge/Stern gewinnen); die
  W/A-Labels und das ETF-Label in der Symbol-Zelle sind dafür entfallen (ETF-Zeilen behalten die Tönung `.row-etf`).
- **Ansichts-Zähler** (`lib/view-tracker.js`, seit 04.12.2026, localStorage `discovery_views`
  {"SYM:BÖRSE": [Anzahl, letzter Zeitpunkt]}; seit 08.12.2026 **über alle Geräte** abgeglichen über den STATE-Blob `views`
  {views: {…}} (`initViewSync` in `init()`: beim Start, bei jeder Rückkehr in die App und 4 s nach einer neuen Zählung lesen →
  `mergeViews` je Titel höchste Anzahl und jüngster Zeitpunkt → zurückschreiben, wenn der Blob dahinter liegt; kein Löschen,
  deshalb ohne Sperre): eine Öffnung zählt erst nach
  3 s offenem Detail-Sheet (`viewStart` in `openDetailSheet` und bei `detailOpened` fürs Wischen, `viewEnd` beim Schliessen).
  Tabelle: Zeilen nie geöffnet = `row-unseen` (Tönung `--ai` 7 % + Balken links), seit > 30 Tagen nicht = `row-stale` (blasser);
  Auswahl und Dublette gewinnen. Filter-Knopf **„Ungesehen“** (Lucide eyeOff, `#unseen-toggle`, Filter `unseen`, transient);
  Meta-Ansicht Spalte **„Gesehen“** (Anzahl, darunter vor X Tagen, sortiert nach letztem Aufruf).
- **Vergleich** (seit 13.12.2026, `components/compare-board.js`, Logik `lib/compare-data.js`, LS-Historie `lib/ls-history.js`):
  Waage in der Bulk-Leiste, nur **2–10 Titel** (ausserhalb blass `.is-dim`, Tippen erklärt per Toast). Eine Seite, oben Legende
  (Chips, Tippen blendet einen Titel in allen Blöcken aus), dann **Treemap** Sub-Sektor → Titel (d3-hierarchy, Fläche = Börsenwert
  grob in USD über `USD_PER`, Schalter gestaucht √ / linear, Farbe = Titelfarbe, jede Kachel mindestens 12 % der Fläche `MIN_SHARE`),
  darunter aufklappbar **„Unternehmen“** (`<details>`, zu; nach Sub-Sektor wie die Treemap, je Titel voller Name + erster Satz von
  `company_profile.description` über `firstSentence`, Abkürzungen wie Inc./U.S. beenden keinen Satz), **Kursverlauf** auf 100 indexiert (1M/3M/6M,
  Fadenkreuz mit Werten je Tag, Endlabels mit Performance; Quelle `swing_analysis.ohlc` → `eur_basis` → LS-Historie, die das Modal für
  Titel ohne frische Reihe einmal je Sitzung nachlädt, eine Proxy-Runde je Titel) und **Bewertung** als Hantel Fair% · PTØ% (Kurs = 0,
  Achse −60…+100 %, `fairUpsidePct`/`ptUpsidePct` aus `candidate-list.js`, also wie die Spalten Fair%/PTØ%) plus KGV (`pe_ttm`, ≤ 0 =
  „n. a.“) und RSI (< 30 grün, > 70 rot), sortierbar. Farben `--series-1…10` (9/10 seit 13.12.2026). Symbole und Kacheln öffnen das
  Detail-Sheet mit Rückkehr. Das ältere Tabellen-Modal (`compare-modal.js`: Matrix · Chance/Risiko · Performance · 10T) öffnet der
  Balken-Knopf im Kopf.
- `alert-modal.js` – alert triage overview (opened from the Home/🔔 nav slot;
  it replaced the former Intra-Day modal). `intraday-modal.js` still exists but is
  **no longer imported** (dead code).
- `trigger-modal.js` – per-symbol alert editor (price / MA / indicator presets).
- **Bulk-Leiste:** Claude-, ChatGPT- (seit 13.12.2026) und Perplexity-Knopf öffnen den Research-Prompt der Auswahl (`buildResearchPrompt`) direkt als
  neuen Chat (`promptUrl` in `quick-take-prompt.js`, Logos in `lib/ai-logos.js`); Links über 12 000 Zeichen öffnen den leeren
  Chat und legen den Prompt in die Zwischenablage. Sie ersetzen die früheren Knöpfe „AI-Enrichment" und „Prompt kopieren".
- `nachkauf-modal.js` – Nachkauf/Teilverkauf calculator for ★ portfolio tickers
  (Standard view row action). Pure calculator, EUR only — it reads `mk_entry` /
  `mk_shares` (merkliste) + the LS quote and persists nothing.
  Die Toolbar trägt neben den Icon-Links einen **✨-Knopf**, der
  `ai-prompt-modal.js` öffnet: fünf einzeln kopierbare englische Recherche-
  Prompts (Moat & Wettbewerb · Red Flags inkl. Short-Seller · Insider ·
  News/Katalysatoren mit 3-Monats-Ausblick · **Extreme & Katalysatoren**),
  gebaut von `stockPrompts` in `research-prompt.js`. Alle fünf teilen Kopf
  (neutral evidence researcher, Quelle + Datum) und Formatregeln (kurze
  Bullets, Fettung sparsam, Signal-Marker 🔴🟢🟡⚪, Abschlusszeile „⚠ Watch").
  Ein im Bearbeiten-Menü hinterlegter Text (`candidate.research_prompt`) kommt
  als zusätzliche erste Karte dazu — er ersetzt die fünf nicht.
  Der Extreme-Prompt seziert rückblickend die Ausschläge eines Jahres (Auslöser,
  gehalten oder zurückgegeben, wiederholbar?) und bekommt als Anker die
  **Termine der grössten Tagessprünge** aus `swing_analysis.ohlc` mit —
  gefiltert auf ≥ 2,5 × den Median der absoluten Tagesbewegung des Titels,
  damit keine ereignislosen Tage in der Liste landen.
- **KI-Knöpfe** in der Detail-Toolbar (neben ✨): Claude, ChatGPT und Perplexity, je ein Link mit
  `?q=…` und derselben kurzen Ersteinschätzung (Fazit, Momentum, Einordnung, Wettbewerb, Größe, seit 04.12.2026
  **laufendes Quartal**: können sich die Zahlen bis zum nächsten Bericht durch Meldungen/Branche deutlich ändern, Abschluss
  „Quartal: stabil | Aufwärtsrisiko | Abwärtsrisiko“; plus Kennzahlen inkl. nächstem Berichtstermin), gebaut von `lib/quick-take-prompt.js` (`chatUrl`). `q` ist nirgends offiziell
  dokumentiert. Claude füllt nur vor, Perplexity startet sofort, ChatGPT ist laut Quellen unklar.
  Gemini kennt den Parameter im normalen Chat nicht und ist deshalb nicht dabei. Die Logos liegen in `lib/ai-logos.js`. Eigene Datei,
  weil `research-prompt.js` in die Netlify-Funktion `research` gebündelt wird.
  Trigger-, LS- und Kerzen-Knopf sind aus der Toolbar entfernt (LS und Kerzen holt das Sheet beim
  Öffnen selbst, Alerts laufen über die Tabellenzeile). Der Prompt verlangt am Ende immer
  3 konkrete Wettbewerber als Alternativen plus einen Link
  `…/discovery/#add=TICKER:BÖRSE,…&peer=SYM:BÖRSE`. Der öffnet `peer-import-modal.js`
  (Logik in `lib/peer-import.js`): Titel werden über TV geprüft, bei falscher Börse per
  Symbolsuche neu zugeordnet, 1M/3M stehen neben dem Ausgangstitel nur zur Orientierung
  und filtern nicht. Bestätigt landen sie in der Inbox (Quelle `claude-peer`). Was schon im
  Workspace liegt, ist nicht wählbar, weil `append_candidate` keine Dubletten prüft. Der
  Chat schreibt nie selbst; ohne Backend-Verbindung im Browser sperrt das Fenster.
- **Portfolio-Fenster** (`portfolio-modal.js` + `portfolio-modal.css`, Rechnung `lib/portfolio-calc.js`, seit 01.12.2026;
  Slot „Portfolio“ der unteren Leiste, vorher ein Link zur Merkliste): die Portfolio-Ansicht der Merkliste **1:1** (Code der
  Abschnitte aus `merkliste-app/app.js` übernommen, CSS unverändert im Shadow DOM, Merkliste-Tokens in `:host` auf die
  Discovery-Tokens gemappt). Reiter **Performance** (Gesamt + Treemap mit ETF/Stock-Pillen, **Positionen als Karten**, ETF/Aktie
  Split, P/L je Position) und **Archiv** (realisierte Verkäufe, sortierbar, CSV; seit 26.12.2026 Umschalter **Verkäufe | Je Titel**, gemerkt in
  `discovery_pf_archview`: `archiveByTicker` = Saldo, P/L %, Einsatz, Erlös je Titel, geschlossene Positionen getrennt von Teilverkäufen offener). Seit 07.12.2026 ist alles im Fenster per `zoom:1.3` (`.pm-bar,.pm-tabs,.pm-main`) 30 % grösser, **ausser den Karten**
  (`.pc-list{zoom:.7693}` hebt es auf; Layout Variante A unverändert, Schrift ~10 % grösser bei enger gesetzten Zeilen, Kartenhöhe gemessen
  171 px statt 173 px auf 412 px Breite; Wertsteigerung € neben dem Kurswert 14,5 px). Dritter Reiter **Info** (`infoHtml` in `portfolio-modal.js`,
  Logik `lib/portfolio-signals.js`): Reihenfolge News · Quartalszahlen · Signale. **Quartalszahlen** (TV `earnings_next_date` ≤ 90 Tage, dazu `earnings_last_date` der letzten 7 Tage blass;
  je Monat eine Karte mit Monatsraster Mo–So, Termintage gefüllt, heute umrandet, daneben/darunter die Termine), **Chart-Signale** als Karte je Titel (Balken links = Tendenz, ▲/▼-Zähler, Chips nach Setup · Bullisch · Bärisch · Extrem) (`portfolioSignals`: Spalten von `signalColumns` wie im Monitor, Setup, Umkehr,
  Golden/Death Cross ≤ 15 T, Res gebrochen, Q-Einstieg) und **News** als ein Stream aller Positionen (`loadNews` aus `app.js`: dieselben
  Quellen, Caches und Felder `company_news`/`tv_news` wie der News-Tab, je Titel ≤ 15, Wellen von 4 beim ersten Öffnen, Filter je Symbol,
  erst 15 Meldungen, „Weitere … zeigen“ je 15). Kandidat je Position über `infoItems` (`candBy`, sonst `anyBy`). **Karten** (seit 02.12.2026, ersetzen
  „Performance vs. Ziel“; „RSI · Sentiment Matrix“ und „Strategie-Mix“ sind entfallen): seit 07.12.2026 Variante A: links Symbol + Bias-Ring (26 px) · Name · Kurswert (Stück × Kurs) mit Wertsteigerung € daneben;
  rechts ein Raster `.pc-quote` (unten bündig, knapp über der Linie) mit LS-Kurs und Einstand (Ø, weiß) untereinander (16 px), daneben
  Tages-% (`dayChg` aus `ls_quote.change_pct` über `extra`) und P/L-Pille in gleicher Breite; darunter vier Kennzahlen (Stück · Einsatz ·
  Analyst Ø · Fair) und als zweite Rasterzeile Nachkauf: Feld bündig unter „Einsatz“, „→ Ø neu“ dahinter, Rechner rechts (`.pc-nkcell`, `.pc-nkcalc`).
  Stil „Tresor“, Farben 1:1 aus der Merkliste
  hell und dunkel (Tokens `--pc-*` in `portfolio-modal.css`, Theme über `data-theme` am Host, gespiegelt per MutationObserver), je Position Kürzel + Name, Kurs, P/L %/abs, kleiner Bias-Ring oben rechts (`biasSvg` aus `extra` in `app.js`, CSS in `portfolio-modal.css`), Stück · Entry ·
  Wert (Stück × Entry) · Analysten Ø · Fair (beide EUR, `portfolioTargetsEur` in `app.js` aus dem passenden
  Discovery-Titel; grün = über dem Kurs, rot = darunter, `vsCls`) · Nachkauf; schmaler senkrechter Farbbalken links in derselben Farbe wie die Treemap-Kachel (`pfPerfFill`:
  P/L grün/rot, Deckkraft 0,2 + |P/L %|/20), sortierbar nach Gesamtwert oder Performance. **Zuordnung:** Merkliste-Titel über Symbol,
  Yahoo- und TwelveData-Symbol und zusätzlich über den normierten Firmennamen (`normCompanyName` in `lib/merkliste-import.js`);
  gibt es mehrere Listings, gewinnt das mit den besten Daten (`quality`: LS-Kurs, Kursziel, TV, EUR-Basis; `linkByName` in
  `app.js` setzt `stamm.discovery_symbol` an der Kopie, das als erster Schlüssel gilt, z. B. Merkliste 2DG München → Discovery
  SIVE Stockholm). Zweiter Rückfall: das erste Namenswort ab 5 Zeichen (`nameToken`/`uniqueTokenMap`), nur wenn es genau einem Symbol gehört
  (alte und neue Firmennamen, z. B. „Sivers IMA“ ↔ „Sivers Semiconductors“); auch das Detail-Sheet beim Tippen auf eine Karte
  sucht so. Sicherster Weg bleibt das Merkliste-Symbol im Detail-Sheet (Stift) des Discovery-Titels.
  `applyMerklisteEntries` nimmt Name und Namenswort ebenfalls als Rückfall, damit ★-Einstand und Stern-Schutz der
  Auto-Rotation auch am anderen Listing hängen. **Nachkauf** ist seit 04.12.2026 ein Eingabefeld (EUR-Betrag → neuer Ø-Entry zum aktuellen Kurs sofort darunter, Eingaben je Symbol bis zum Schliessen in `S.nk`; der Rechner übernimmt den Betrag), vorbelegt im Minus mit dem EUR-Betrag zum aktuellen Kurs, der den Abstand Entry → Kurs um 30 % verkleinert
  (`PC_GAP`; Betrag = 0,3/0,7 × Stück × Kurs, neuer Ø in Klammern). Tippen öffnet direkt das Detail-Sheet des Titels; das Rechner-Icon öffnet
  `nachkauf-modal.js` (Option `pct` = dieser Anteil vorbelegt, `layer` über dem Portfolio-Fenster).
  **Nur lesen:** Die Merkliste bleibt das Trading-Tagebuch (Trades, Archiv, Ziele); gelesen wird ihr `main`-Blob über
  `fetchMerklisteEntries` (liefert seit 01.12. zusätzlich `tickers` und `savedAt`). Kurs = frischester LS-Kurs eines
  passenden Discovery-Titels aus allen Buckets (Symbol/Yahoo/Merkliste-Symbol), sonst der Merkliste-Kurs (USD → EUR).
  Ziel-Felder sind Anzeige, Strategie-Ziele fest 50/30/20 (liegen in der Merkliste nur lokal im Browser). Symbole öffnen
  das Detail-Sheet (`openBriefingHit`, Rückkehr ins Fenster), ⟳ lädt die Merkliste neu, der Link-Knopf öffnet sie.
  **Detail-Sheet › Trade:** Block „Position“ unter dem Ticket (`positionBlock`, nur ★-Titel): Stück, Ø Einstand, Wert,
  P/L offen zum LS-Kurs, im Kopf der Nachkauf-Rechner (seit 22.12.2026, Aktion `openNachkauf`), Realisiert, Trades des Titels (`mk_trades`/`mk_symbol`, nicht-aufzählbar aus
  `applyMerklisteEntries`); der Link öffnet `merkliste-app.netlify.app/#t=SYMBOL` → dort das Bearbeiten-Fenster mit Trades.
- `ai-prompt-modal.js` – die fünf Recherche-Prompts eines Titels zum Kopieren
  (reiner Kopier-Dialog, ruft nichts ab und speichert nichts).
  Die Prompts sind seit Okt. 2026 **Vorlagen mit Platzhaltern** (`PROMPT_TEMPLATES`,
  `promptVars`, `fillPrompt` in `research-prompt.js`) — dieselben Texte nutzen das
  Research-Artefakt (dort editierbar) und die Netlify-Funktion `research`.
  `PROMPT_TEMPLATES` enthält zusätzlich „Momentum", das ✨-Modal zeigt nur die fünf.
- `ranges-modal.js` (+ `ranges-modal.css`) – **Watch Ranges** (Topbar, Pfeil-Knopf):
  1:1-Kopie des Claude-Artefakts „Watch Ranges" als Vollbild-Modal. Läuft im
  **Shadow DOM**, damit Markup und CSS des Artefakts unverändert bleiben können
  (die App-Klassen `.btn`/`.row`/`.chip` würden sonst hineinwirken) — Änderungen
  am Look daher in `ranges-modal.css`, nicht in `styles.css`. Daten aus dem
  Watch-Blob, Ranges wie `/api/watch-ranges` (computePriceClusters um den
  TV-Schluss, Fallback 52W), angezeigt in EUR (nur USD↔EUR umrechenbar).
  Schreibt `range_override` (native Währung, dasselbe Feld wie die Function),
  `range_alarm` und die Alerts `wr_sup_<id>`/`wr_res_<id>` (Format wie
  `watch-alarms.js`) direkt. Momentum-/Tiefenanalyse des Artefakts sind an
  dessen Datenbank gebunden und fehlen hier bewusst. Detail-Knopf schaltet bei
  Bedarf auf den Watch-Bucket und kehrt nach dem Sheet ins Modal zurück
  (`returnToMonitor`).
  **Kerzen lädt das Modal selbst nach** (derselbe `fetchSwingAnalysis` wie das
  Detail-Sheet, persistiert als `swing_analysis`): beim Aufklappen einer Zeile
  sofort, wenn sie fehlen oder > 20 h alt sind; beim Öffnen im Hintergrund für
  Titel ohne Kerzen (Nicht-US auch veraltete) — Yahoo in Wellen von 6,
  US/TwelveData nacheinander mit 8 s Abstand (Free: 8/min), Abbruch bei
  `td_limit`. **Weder EUR noch USD** (Sivers SEK, Funding Circle GBX):
  `lib/eur-basis.js` holt eine EUR-Basis — LS `series=history` (Tages-
  schlüsse EUR, ~2 Jahre) → deutsches Yahoo-Listing per Namenssuche (per ISIN
  findet Yahoo nur SIVE.ST; Listing muss ±20 % zum Wechselkurs passen) →
  Heimat-Kerzen × Yahoo `SEKEUR=X`. Persistiert als `eur_basis` {src, sym, t, c,
  f, at}; `f` = EUR je Notierungs-Einheit (impliziert, Median über gemeinsame
  Tage — gleicht GBX/Pence automatisch aus). Range-Levels × `f`, Chart/5T aus
  `eur_basis.c`, Kurs aus LS.
- **Aufteilung der Modale** (seit 27.12.2026, David; geht allen älteren Ortsangaben in dieser Datei vor):
  **Märkte** (`markets-modal.js`): Markt · Sektoren · Live · News. *Markt* = Treemap, darunter zugeklappt „Größte Unternehmen“ bzw. „Top/Flop“ und die Indizes
  (`indices-panel.js`, `setGroup` folgt dem Schalter Sektoren | Länder; eigener Reiter „Indices“ und Index-Kacheln entfallen). *Sektoren* = frühere Monitor › Sektor-Map
  (`sector-panel.js`, die Heatmap `sector-heatmap.js` ist gelöscht), *Live* = früherer Monitor-Reiter (`live-panel.js`). Beide zeigen den Ausschnitt `currentScope()`
  (gefilterte Liste, sonst Bucket) und nennen ihn oben. Gruppen-Auswahl geteilt in `group-select.js`.
  **Monitor** (`dashboard-modal.js`): Dynamik (Karte „Landkarte“ heißt „Score“) · Umbrüche (seit 29.12.2026) · Rankings (Titel der Matrix zugeklappt, Unteransichten Live · Kandidaten · KI-Ranking ·
  Tagessieger; Kandidaten = Watchlist-Titel mit ME stark/gut, `watchSetups`) · Scout (`scout-panel.js`, unabhängig von Bucket und Filter) · Rotation.
  **Briefing** (`market-briefing-modal.js`): Ampel (Schlüssel bleibt `daily`; Marktlage startet offen, ohne Mini-Indizes; Dynamik heißt dort „Tagesbewegung“) · Woche · Watch · Team.
  **Detail:** Handelsregel-Karte oben in *Entry*, ohne Trend-Ampel; Position und Stopp nur noch in den Kacheln. *Trend* = Bias-Karte mit Verlauf, Trend Score
  (`trendScoreCard`: SMA Trend Strength + Trend-Ampel), Kacheln, aufklappbare Zeilen. Spalte „Regel“ öffnet Entry.
  **Sprünge:** `openMarkets({tab:'sectors', focusOf})`, `openMonitor({tab:'scout:week' | 'rankings:picks'})`, Team-Karten über `go` in `KIND_OWNER` (`lib/team.js`) → `goFromBriefing`;
  `#briefing=scout` öffnet Monitor › Scout, `#sscore=` Märkte › Sektoren. KI-Punkte: scout → Monitor, smap → Märkte.
- **Markets-Modal, Reiter „Markt“, Quelle „Markt“** (seit 21.12.2026, Standard; Schalter **Markt | Bestand**, gemerkt in
  localStorage `discovery_md_src`): Treemap über den ganzen Markt aus denselben Daten wie „Markets (TV)“ — `lib/tv-market-data.js`
  (`loadTvMarket`: 14 Märkte, Hauptlistings, Spalten `TVM_COLS` inkl. 1T `change` und Währung, einmal je Sitzung, geteilt mit dem
  früher auch mit dem TV-Reiter). Komponente `components/market-tv-map.js`: Sektoren → Industrie → Unternehmen bzw. Länder → Sektor →
  Industrie → Unternehmen, Markt-Filter (Sektor-Sicht), Horizont 1T/1W/1M/3M; Fläche = √ Börsenwert in USD (`USD_PER`), Farbe =
  börsenwertgewichtete Performance (10.–90. Perzentil gekappt, `capWeighted`); Unternehmensebene = die 40 grössten. Darunter die 15
  grössten Unternehmen: im aktiven Bucket → Detail-Sheet, sonst ankreuzen (auch Kachel tippen) → „Prüfen & in die Inbox“
  (`onImportTitles` → `openImportCheck`, Quelle `tv-market`). „Markets (TV)“ zeigt seitdem auch die Spalte 1T.
- **Markets-Modal, Reiter „Markt“, Quelle „Bestand“** (`markets-modal.js` + `market-dashboard.js`, seit Nov. 2026; erster Reiter, davor kurz
  im Monitor): interaktives Dashboard über den **aktiven Bucket**. Schalter **Sektoren** (Sektor → Sub-Sektor → Titel) /
  **Länder** (Land → Sektor → Titel), immer eine Ebene zur Zeit; Mega-Cluster bzw. Region stehen als Zusatzzeile auf
  den Kacheln der obersten Ebene. Horizont 1T/1W/1M/3M. Treemap über d3-hierarchy
  (`vendor/d3-hierarchy-3.1.2.min.js`, lazy über `lib/d3-loader.js`, ohne d3 ein Raster): Kachelgröße = Anzahl Titel,
  Farbe = Median im Horizont; Schalter **Farbe** färbt stattdessen nach ΔScore, RSI, SMA200-Abstand oder Bias
  (`COLOR_MODES` in `lib/market-signals.js`). Klick auf eine Kachel geht eine Ebene tiefer und öffnet darunter die Liste
  „Titel in …“; „In Tabelle öffnen“ neben den Brotkrumen zeigt alle Titel des Ausschnitts in der Hauptliste
  (`showInList` in `app.js`), Titel-Kacheln öffnen das Detail-Sheet (Modal wird versteckt, `returnToMonitor`). Darunter
  die Top-Mover. Über der Treemap stehen die passenden Indizes aus `lib/tv-indices.js` (`onFetchIndexRows`, 5 min Cache)
  als Kacheln in derselben Farblogik: ohne Auswahl die je drei stärksten/schwächsten, sonst die des Mega-Clusters des
  Sektors (`INDEX_MEGA` in `lib/market-scope.js`) bzw. des Landes. **Land** = `company_profile.facts.country`
  (ROIC-Firmenprofil), ohne Profil ersatzweise der Börsenplatz (`countryOf`; die Fußnote nennt beide Anzahlen). Neue
  Schreibweisen aus dem Profil in `COUNTRY_ALIAS`, neue Länder in `REGION` ergänzen. Zweiter Reiter **„News“** (`components/index-news.js`, seit 19.11.2026): TradingView-Headlines zu Nasdaq 100
  (`NASDAQ:NDX`), DAX (`XETR:DAX`) und S&P 500 (`SP:SPX`), derselbe Feed wie der News-Tab im Detail-Sheet über die
  scrape-proxy (`fetchIndexHeadlines` in `app.js`, `buildTvNews`, 30 min Cache je Symbol und Sprache). Filter Alle (gemischt,
  Dubletten je Titel und Tag einmal, mit Index-Labels) / ein Index, Sprache DE (dpa-AFX, Reuters dt.) / EN (Reuters,
  Benzinga …), gemerkt in `discovery_idxnews_lang`; lädt erst beim Öffnen des Reiters. Übrige Reiter: „Markets (TV)“
  (**seit 21.12.2026 entfallen** — Marktdaten zeigt Markt › Quelle „Markt“; `markets/app.js` bleibt nur als eigenständige Seite `markets/index.html`; früher: seit 09.12.2026 **kein iframe mehr**: `markets/app.js` exportiert `mountMarkets(el, {onOpenSubs, toast})`, das Modal lädt
  es per dynamischem Import beim ersten Öffnen und hängt `markets/markets.css` ein — alle Regeln unter `.mkt-root`, IDs mit
  `mkt-`-Präfix, wo sie mit der App kollidierten; eigenständig startet die Seite nur mit `#app[data-standalone]`; Daten bleiben
  im Modul und werden beim erneuten Öffnen nicht neu geladen, ⟳ lädt neu; dort Reiter **Rotation** › Rotations-Quadrant seit 09.12.2026 mit
  **Snapshot-Leiste** (Live + gespeicherte Tage aus localStorage `discovery_rotation_snaps_v1`, je Filter; ab 09.12. mit
  pq/ph, ältere Tage nur Kopf 1M/1W ohne Pfad/Brüche/Bänder, `snapshotModel` in `markets/rotation.js`) und **Mehrfachauswahl**
  (Gruppe tippen, Quadranten-Label ⊕ = alle darin): auf Sektor-Ebene listet die Auswahl die Industrien als Sub-Sektor-Chips
  (an/aus), „In Tabelle öffnen“ ruft `onOpenSubs` (`openSubs` in `markets-modal.js`): Titel des aktiven Buckets mit passendem
  `sub_sector` als Trefferliste, Modal schliesst; ohne Treffer bleibt es offen mit Toast; nur eingebettet), „Indices“, „Sektoren“. Der News-Reiter ist entfallen
  (`news-panel.js` wird nicht mehr importiert).
- **Monitor-Modal** (`dashboard-modal.js`, vier Reiter über den aktiven Bucket, Reihenfolge Dynamik · Live · Rankings ·
  Rotation; seit 19.11.2026 öffnet **Dynamik** zuerst, der Live-Ticker startet erst mit dem Reiter Live): **Live** = Kacheln der
  Einzeltitel nach LS-Tagesveränderung (`ls_quote.change_pct`), sortiert, Filter über die fünf Mega-Cluster-Icons
  (`MEGA_ICONS`, wie `SECTOR_ICONS` in `app.js`); **Live-Ticker** (Aus · 1 · 2 · 5 min, Standard 2, gemerkt in
  localStorage `discovery_live_ticker_min`): lädt in Runden die LS-Kurse der gezeigten Titel (`refreshLsFor` in `app.js`,
  je Runde höchstens 80, älteste zuerst, erste Runde beim Öffnen) – nur solange der Reiter sichtbar ist (Modal offen, nicht
  hinter einem Detail-Sheet, Browser-Tab im Vordergrund). Der Knopf daneben lädt alle gezeigten sofort. `refreshLsFor`
  lädt in Wellen von 6, holt fehlende ISINs einmal je Sitzung über TV, lädt Fehlversuche bis zu zweimal nach, behält bei
  Fehlschlag den alten Kurs und speichert die Treffer einmal am Ende. Anzeige: ladende Kacheln pulsieren, Balken und
  Zähler zeigen den Fortschritt, geänderte Werte blitzen auf, gestrichelt = Stand älter als 15 min, ⓘ = letzter Versuch
  ohne Kurs (Grund im Tooltip); Titel ohne LS-Kurs stehen grau am Ende. **Kosten:** jede Runde ist eine Proxy-Runde je
  Titel (Netlify-Function-Aufrufe). **Dynamik** = Signal-Matrix
  (`signal-matrix.js`, Logik `lib/market-signals.js`; ersetzt die früheren neun Signal-Karten): Zeilen = Mega-Cluster,
  ein Klick auf eine Zeile geht tiefer (Cluster → Sektor → Sub-Sektor → Titel, Perspektive `cluster` in
  `lib/market-scope.js`), Spalten = Signale in drei Gruppen Bullisch · Bärisch · Extreme (Score/Momentum/PCHS vs.
  Vortag, MACD-Dreher, SMA-Kreuzungen, Trend, Trend-Radar, RSI ≤ 30 / ≥ 70, SMA200 ab +30 % / −20 %:
  `S200_HIGH`/`S200_LOW`); Zelle = Anzahl, Tippen wählt sie aus; die Titel stehen (seit 19.11.2026) nur in der gemeinsamen Trefferliste ganz
  unten im Reiter mit „In Tabelle öffnen“, nicht mehr unter der Matrix. Auf dem Desktop (≥ 1100 px) steht diese Liste als
  ausklappbares Seitenpanel rechts (`setupHitsHtml`, `.dyn-side`, sticky, Modal dann bis 1360 px breit; eingeklappt eine
  schmale Leiste mit der Trefferzahl, Zustand in localStorage `discovery_dyn_side`), auf dem Handy unter den Grafiken. Darunter die **Setup-Matrix**
  (`components/setup-matrix.js`, Logik `lib/setup-metrics.js`, seit Nov. 2026) über denselben Ausschnitt: Zeilen = die vier
  Setups der Trade-Spalte „Setup“ (Blue-Sky · Breakout-Nähe · Pullback · Unter Trend; ➖ Range zählt nicht, `priceSituation`
  liegt seitdem in `setup-metrics.js` und wird von der Tabelle importiert), Spalten = feste Schwellen V/Ø30d > 100 % ·
  Brk↑% > 50 % · Rat1M > 0,6 · alle 3 (`THRESH`); Scatter EPS-Wachstum YoY (TTM, sonst FY) gegen %S200 (TV-Schluss gegen
  TV-SMA200 wie `sma200DistPct`) mit Rand-Histogrammen und Brush (`bindSetupBrush`), %S200-Quintile über den Ausschnitt
  (der Spider ist seit 19.11.2026 entfallen). Unter den vier Setups (seit 27.11.2026, abgesetzt) die Zeilen **Umkehr ↑ /
  Umkehr ↓** (`REV_ROWS`: SMA-Trendumkehr ab früh, schliessen sich mit den Setups nicht aus), seit 02.12.2026 dazu **Golden Cross** (SMA50 kreuzt SMA200 nach oben, höchstens vor `GC_MAX_AGE` = 15 Handelstagen, aus `smaReversal().cross50200`) und **Res gebrochen** (`resBreak1d`, wie Spalte „Res↑“) (`SIGNAL_ROWS` in `setup-metrics.js`, ebenfalls nicht exklusiv, ohne Zeitleiste). Eine gewählte Zelle dieser
  Zeilen klappt die **Umkehr-Zeitleiste** aus (Zoom-Scatter, Schlüssel `rev`, Zustand `state.rev`): x = vor X
  Handelstagen gedreht (jüngstes Ereignis aus `smaReversal`: `age`/`event`), y = SMA Trend Score, Farbe bestätigt/früh,
  Zeitraum 5/10/20 T, Tabelle + „In Tabelle öffnen“; sie gilt mit allen Filtern der Matrix. Alle Filter gelten zusammen, jede Ansicht zählt mit den Filtern der
  anderen; Treffer → „In Tabelle öffnen“. **Signal-Matrix und Setup-Teil sind verknüpft** (`sigView`/`setupSel` in
  `dashboard-modal.js`): die gewählte Signal-Zelle (Bullisch · Bärisch · Extreme) filtert Setup-Matrix, Scatter,
  Quintile und Treffer (`sel.ids`), Setup-Zelle/Quintil/Brush filtern umgekehrt die Zählungen der Signal-Matrix.
  Direkt unter den Brotkrumen, **ganz oben** **eine Karte mit Umschalter** (seit 01.12.2026, seit 02.12.2026 sechs Karten:
  **RSI · Sentiment · ATH-Map · Trend · EPS/Wachstum · Umkehr · Kursziele**, `MAP_VIEWS`/`MAPS` in `dashboard-modal.js`, gemerkt in
  localStorage `discovery_dyn_map`, Standard RSI · Sentiment). **Die Auswahl einer Karte bleibt beim Umschalten stehen** und filtert
  weiter; Karten mit aktivem Filter tragen im Umschalter einen Rahmen, darunter steht je Karte eine Pille „Filter aktiv: … ×“
  (`data-map-clear`). Trend Map (samt Scanner) und der EPS-Scatter (`epsCardHtml` in `setup-matrix.js`, Brush/Quintil bleiben
  Setup-Filter) stehen seitdem nur noch hier, nicht mehr unter der Setup-Matrix. Die **Trend Map** filtert als Karte mit Zoom,
  Legende und ihren eigenen Filtern (Score/Markt/vollständig). **Umkehr-Map** (`components/umkehr-map.js`, Schlüssel `umk`): x = vor X
  Handelstagen gedreht (jüngstes Ereignis aus `smaReversal`), y = Umkehr-Wert −100…+100, Farbe = Signal (Aufwärts bestätigt/früh ·
  kein Signal · Abwärts früh/bestätigt), Bänder ±25/±50, Zeitraum 5/10/20 T. **Kursziel-Map** (`components/target-map.js`, Schlüssel
  `pt`): x = Analysten-Konsensziel Ø (TV `pt_average`, sonst Yahoo in Instrumentwährung), y = fairer Kurs (Reverse-DCF), beides als %
  zum TV-Schluss, gekappt, vier Bereiche um 0/0, Farbe = Trendstatus, Grösse = Börsenwert; Titel mit nur einem Ziel fehlen. Die **RSI · Sentiment Matrix** (`components/rsi-sentiment-map.js`,
  Zoom-Scatter, Logik wie `pfScatterMatrix` im Merkliste-Portfolio): x = Sentiment −1…+1 nach der Merkliste-Formel
  (`sentimentScore`: Ø aus Tagesveränderung/5 % (LS, sonst TV), Abstand SMA20/10 %, SMA50/15 %, SMA200/25 %, MACD-Histogramm/1,0,
  Volumen/Ø10T − 1, je geklemmt; < 3 Teilwerte = kein Punkt), y = RSI, Linien 30/70 und 0, Bereiche Überkauft · Stark & Heiß ·
  Schwach · Kaufzone, Farbe = 1M-Performance (★-Titel: P/L zum Einstand), Tabelle + „In Tabelle öffnen“. **Verknüpft wie die
  ATH-Map:** Zoom/Legende filtern Signal-Matrix, Setup-Matrix, Trend Map, ATH-Map und Trefferliste (`rsmIds`, `mapFilter(skip)`
  in `dashboard-modal.js`); sie selbst zeigt die Titel nach Signal-/Setup-Filtern und ATH-Ausschnitt (`filteredScope('rsm')`).
  Ganz oben im Reiter fünf Mega-Cluster-Icons (`data-dyn-seg`) als Filter für alle Grafiken: setzt den Drill-down-Pfad
  auf den Cluster, nochmal tippen = alle. Drill-down setzt die Filter zurück. Ganz unten (seit 25.11.2026) die
  **Sub-Sektor-Heatmap** (`components/subsector-heatmap.js`, Logik `lib/subsector-heat.js`) über denselben Ausschnitt
  (Cluster-Filter und Drill-down, ohne Setup-Filter): Zeilen = `sub_sector`, Zellen = Median 1T/1W/1M/3M (Farbkappen aus
  `HORIZONS`), dazu n und Breite (%↑ im Horizont); Spaltenkopf = Horizont + Sortierung, Filter Richtung (alle/↑/↓) und
  Mindestgrösse (≥ 1/2/3, Standard 2). Zeile tippen = Titel des Sub-Sektors, „In Tabelle öffnen“ und **KI-Lookup**
  (Claude · ChatGPT · Perplexity, `subsectorLeadersPrompt` in `quick-take-prompt.js`): bis zu 6 branchenführende
  börsennotierte Titel ohne die vorhandenen, Rückweg über `#add=…&sub=<Sub-Sektor>` → Prüffenster (Titel „Branchenführer ·
  …“) → Inbox, Quelle `ai-subsector`. `parsePeerHash` liest `sub`, nimmt bis zu 8 Titel und überspringt nicht ersetzte
  `TICKER`-Platzhalter. Seit 02.12.2026 als Karte oben (vorher zwischen Setup-Matrix und Sub-Sektor-Heatmap) die **Trend Map**
  (`components/trend-map.js`, Zoom-Scatter mit farbigen Bereichen `zones`): x = SMA Trend Score, y = SMA50-Steigung %
  über 20 Handelstage, ein Punkt je Titel, Grösse = Börsenwert (abschaltbar), Umriss = unvollständige Historie; Bereiche
  stark positiv (Score ≥ 70, SMA50 steigend) · entwickelnd · schwach/negativ (< 40 oder SMA50 fallend). Filter Score ab
  40/55/70, Markt USA/Europa/Sonstige, nur vollständig; Legende = Filter Trendstatus. Daneben/darunter der **Trend
  Scanner** (Score · S50↗ · S200↗ · Sep · Stab, sortierbar per Spaltenkopf, 60 Zeilen + „Alle zeigen“, „In Tabelle
  öffnen“). Gleicher Ausschnitt wie Cluster-Filter/Drill-down, ohne Setup-Filter. Die
  **ATH-Map** (seit 01.12.2026 in der Karte ganz oben, Umschalter) (`components/ath-map.js`): x = Abstand zum Allzeithoch (ab −80 % am Rand), y umschaltbar 3M-Performance
  (Standard) · SMA Trend Score · RSI, Farbe = Trendstatus, Grösse = Börsenwert; vier Bereiche um −10 % und die
  y-Mitte: Leader am Hoch · Rücksetzer am Hoch · Erholung · Abwärts; Tabelle + „In Tabelle öffnen“. **Verknüpft (seit 28.11.2026):**
  Zoom-Ausschnitt oder ausgeblendete Legende der ATH-Map filtern Signal-Matrix, Setup-Matrix (inkl. Zeitleiste),
  Trend Map und Trefferliste (`athIds` in `dashboard-modal.js`, über den ganzen Ausschnitt gerechnet); ATH-Map und
  Trend Map zeigen umgekehrt nur die Titel nach Signal-/Setup-Filtern (`filteredScope`, Hinweis „Gefiltert … N von M“).
  „Zurücksetzen“ in der Trefferliste nimmt auch den ATH-Filter. **Rankings** = ganz oben die
  **Ranking-Matrix** (seit 23.11.2026: RSI × Score 0–100, ein Punkt je Titel und bestandener Liste, Farbe = Liste,
  `rankingPoints` in `lib/rankings-filter.js`, ohne Sektor-/Anzahlgrenze), darunter Umschalter
  Live (fünf technische Listen, eine zur Zeit) · KI-Ranking (Sonntag) · Tagessieger. **Rotation** = Tagesbericht der
  Auto-Rotation.
  **Ausschnitt (seit 23.11.2026):** Ist die Hauptliste gefiltert (`candidateList.getFiltered()` kürzer als der Bucket,
  auch der ★-Startfilter und eine geöffnete Trefferliste), zeigen alle Reiter nur diese Titel; der Kopf trägt dann
  „gefiltert · N von M“. Ohne Filter (oder 0 Treffer) gilt der Bucket. Die Ranking-Perzentile laufen weiter über den
  ganzen Bucket (`universe`, `only` in `liveRankings`/`rankingPoints`).
  **Sektor-Map** (seit 14.12.2026, fünfter Reiter, `components/sector-map.js`, Logik `lib/sector-tree.js`): Baum über den
  Ausschnitt, erste Ebene Sektoren, Tippen klappt die Sub-Sektoren aus (`state.smap.open`). Je Knoten Anzahl · Σ Börsenwert
  (USD über `mcapUsd`) · Median-Performance im Horizont 1T/1W/1M/3M als divergierender Balken · Breite; Sortierung Börsenwert/
  Performance/Anzahl (seit 15.12.2026 nur noch **Performance** (Standard) · **KI-Score** des gewählten Zeitraums, ohne Score ans Ende; `scoreOf` in `buildSectorTree`). Tippen auf einen **Sub-Sektor** (oder der KI-Knopf am Zeilenende, auch für ganze Sektoren) wählt ihn
  (`state.smap.panel`, nochmal = aufheben) und zeigt den Detailbereich: breit (`WIDE_MQ` ≥ 900 px) **rechts neben dem Baum**
  (`.smap-side`, sticky), schmal **direkt unter der Zeile** (seit 14.12.2026 statt der früheren Seitenleiste und ohne Doppeltippen).
  Inhalt: im Kopf **„In Tabelle öffnen“** (seit 14.12.2026: alle Titel des Knotens aus dem aktiven Bucket als Trefferliste,
  `onSelectInList`, Monitor schliesst), Kennzahlen, **KI-Outlook** (Claude · ChatGPT · Perplexity,
  `outlookPrompt`: Lage, Ausblick 3–6 Monate, Katalysatoren, 6 Best Performer ohne die vorhandenen Titel der Gruppe aus dem ganzen
  Bucket, Import-Link `#add=…&sub=<Name>` → Prüffenster → Inbox, Quelle `ai-subsector`), „Prompt ansehen“ mit Kopieren und
  davor (seit 22.12.2026) **„Best Performer“ aus TradingView ohne KI** (`bestHtml`, Logik `lib/sector-best.js`: zwei Proxy-Runden je Knoten, USA +
  Europa-Gruppe, Hauptlistings ab 1 Mrd. USD, 30 min je Sitzung; 1M/3M/6M/12M, Nur neue | Alle, Abgleich mit allen Buckets nach Symbol+Börse, sonst
  Firmenname; Häkchen → „Prüfen & in die Inbox“ über `openImportCheck`, Quelle `tv-sector-best`; vorhandene öffnen das Detail-Sheet), und
  aufklappbar alle Titel nach Börsenwert (breit offen; Symbol öffnet das Detail-Sheet, voller Name, `firstSentence` des Firmenprofils,
  Webseite aus `company_profile.website`, ohne Webseite eine Websuche).
  **Investmenthypothese** (seit 17.12.2026, `components/sector-hypothesis.js`, Logik `lib/sector-desk.js`): Bereich im Detail von Sektor
  und Sub-Sektor, gleich unter den Kennzahlen. `kind: hypo` (Greta, sonntags: Haltung, These, Belege, Gegenargument, Bruchpunkt, Titel) und
  `kind: trend` (Viktor, samstags: Phase, stützt/widerspricht) im market-Blob über `market-briefing.yml`, geprüft von `validateDesk`.
  Je Knoten gilt der jüngste Eintrag, ältere stehen unter „Frühere Fassungen“; ein Sub-Sektor ohne eigene Hypothese zeigt die des
  Sektors. Baumzeile: „These positiv/neutral/negativ“. Laden über `loadRankings` (derselbe Abruf). Der Monitor-Lauf schreibt den geltenden Stand
  plus Kennzahlen je Branche als `sector_desk` {hypo, trend, stats} in „Discovery Rankings.json“ (`tools/monitor-report/sector-stats.mjs`).
  Team, Routinen und Entscheidungen: `docs/TEAM.md`.
  **Methodik seit 20.12.2026:** Jeder Sektor (19, ohne Government/Miscellaneous) hat eine Grundhypothese, Sub-Sektoren vertieft
  (bis 32 Einträge, 40 KB). Eingabe ist nicht mehr nur der eigene Bestand: `tools/monitor-report/sector-market.mjs` holt im
  Monitor-Lauf den ganzen Markt (TV-Scanner 14 Märkte, börsenwertgewichtet wie die Sektor-Map, Breite = Anteil ≥ 500 Mio. USD über
  SMA50/SMA200) und die Branchen-ETFs samt MSCI World (Yahoo) → `sector_desk.stats[].mkt/.etf`, grosse Sub-Sektoren auch ohne eigene
  Titel. Je Hypothese bis zu drei messbare Bruchpunkte `checks[{metric, op, value}]` (`CHECK_METRICS` in `sector-desk.js`:
  mkt_p1/p3/p6, mkt_br50/br200, etf_rel_1m/3m, own_br200/own_p3); `sector_desk.review` (`hypoReview`) rechnet sie täglich nach und
  misst den Branchen-ETF gegen MSCI World seit dem Tag der Hypothese (`reviewHypo`: richtig/falsch ab 14 Tagen und ±2 Pp).
  Precious Metals misst gegen GDX. Sektoren mit geteiltem ETF (XLI, XLK, XLY) messen nur grob.
  **Thesen v2** (seit 21.12.2026, AP3 „Score schärfen“, Ziel 3; Logik in `sector-desk.js`): Greta legt fortlaufend neue Sub-Sektor-Thesen
  an. **Kette** `chain {driver, effect, winners[], losers[], confirm}` = Treiber → Wirkung → Profiteure/Verlierer → Bestätigung, Bruch =
  `invalid_if` + `checks`; Pflicht für Hypothesen mit Status neu/angepasst ab `CHAIN_SINCE` (22.12.2026), ältere bleiben gültig. Optional
  `trigger` (Anlass). **Deckel** `THESIS_CAPS`: höchstens 3 neue Sub-Sektor-Thesen je ISO-Woche, höchstens 15 aktive (die Sektor-Grundhypothesen
  zählen nicht); `push.mjs` lehnt mehr mit „Briefing ungültig“ ab (`capErrors`, `capState`), Platz entsteht durch Verwerfen. **Auslöser**
  `thesisTriggers`: Sub-Sektoren ohne geltende These mit ETF 1M ≥ ±4 Pp gegen MSCI World, Markt 1M/3M ≥ ±5/±8 Pp gegen den Sektor, Breite SMA50
  ≥ ±20 Pp gegen den Sektor (Schwellen `TRIGGER`, höchstens 8, nur mit Marktdaten). **Zustand** `hypoHealth`: widerlegt (Bruchpunkt ausgelöst) ·
  schwächer (Bruchpunkt nah `NEAR`, Messung „falsch“ oder Viktors Trend widerspricht) · intakt. Der Monitor-Lauf schreibt `review[].health/why`,
  `triggers` und `caps` in `sector_desk` von „Discovery Rankings.json“ und legt Zustand, Auslöser und Deckel als **`desk_review`** in den
  market-Blob (nur dieses Feld, frisch gelesen). Die App reicht es über `loadRankings` (`deskReview`) an `deskOf(briefings, review)` →
  `desk.health`; die Sektor-Map zeigt Zustand als Pille (Baumzeile nur schwächer/widerlegt), Gründe, Anlass und die Kette (`.shy-chain`).
  **Detail-Sheet:** Die Badges Sektor und Sub-Sektor im Kopf zeigen die Haltung der geltenden Hypothese (`deskBadge` in
  `sector-desk.js`): Pfeil trendingUp/trendingDown bzw. Minus (lokales Lucide-SVG `STANCE_FLAT`), Rand in Grün/Rot/Grau, rot
  gestrichelt, wenn Viktors Trend widerspricht; Tooltip mit Haltung, Sicherheit, Horizont, Trend und These. Nur die eigene
  Hypothese des Knotens. Daten: `sectorDesk` in `app.js`, gefüllt in `loadDailyPicks` aus demselben market-Blob.
  **Cluster-Rad** (seit 15.12.2026, `components/cluster-radial.js`, im Reiter Sektor-Map zwischen Sektor-Outlook-Leiste und Baum,
  **aufklappbar**, zu beim ersten Mal; Zustand open/hz/scale in localStorage `discovery_crad`): Vieleck mit je einem Segment pro Gruppe
  (oben die fünf Mega-Cluster, dann Sektoren, dann Sub-Sektoren; eigener Pfad `state.crad.path` mit Brotkrumen in der Karte,
  `data-crad-drill`/`data-crad-bc`, unabhängig vom Dynamik-Pfad). Über alle Titel mit TV-Daten des Ausschnitts (`base`). Je Titel eine
  Blase: Grösse = Börsenwert (`mcapUsd`), Schalter **gestaucht** (Standard, Radius ∝ Börsenwert^¼) / **linear** (Fläche ∝ Börsenwert);
  Abstand zur Mitte = Performance 1W/1M/3M/6M (Skala 5.–95. Perzentil, aussen stark, innen schwach, gestrichelt = 0 %), Farbe =
  Vorzeichen; bei n ≥ 3 liegen Ringe und Blasen auf dem Vieleck (`kOf`). Beschriftung (Name · Median · Anzahl) einzeilig quer an der
  Aussenkante, parallel zum Rand gedreht (unten um 180° gedreht, damit lesbar), viewBox eng um das Vieleck. Gesten über `bindClusterRadial` (Grafik `touch-action:none`): **Rechteck ziehen = Auswahl**
  (`state.crad.sel`, übrige Blasen blass; darunter Leiste „N ausgewählt · Aufheben · In Tabelle öffnen“ und Tabelle der Titel nach
  Performance, Zeile = Titel), kurz tippen = nächste Blase öffnen (Fangbereich 14 px), sonst Segment eine Ebene tiefer. Ebenenwechsel hebt
  die Auswahl auf. ETFs fehlen oben.
  **Datenbasis (seit 14.12.2026 abends, `lib/sector-market.js`):** Der Baum ist die Vereinigung aus eigenen Titeln und
  **Marktdaten**: TradingView-Scanner je Land in `MARKETS` (14 Märkte, Hauptlistings, Aktien; dieselbe Quelle und Kappung
  10.–90. Perzentil wie „Markets (TV)“, Gewicht = Börsenwert in USD über `fundamental_currency_code`), je `sector` und
  `sector␁industry` 1M/3M/6M/12M; nur das Aggregat in localStorage `discovery_sector_market`, 12 h gültig, ⟳ in der
  Statuszeile lädt neu (14 Proxy-Runden). Dazu **Branchen-ETF** je Knoten (`etfOfNode` über `sectorEtf`, Sub-Sektor-ETF vor
  Sektor-ETF) und **MSCI World (URTH)**, Kurse über `fetchEtfBars` (1 J). Ein Schalter **3M | 12M** steuert Balken/Wert
  (Markt, sonst Median eigene Titel), ETF-Wert und die angezeigten Scores. Sub-Sektoren ohne eigene Titel sind eingeklappt
  („+ n Sub-Sektoren ohne eigene Titel“). Laden: `loadSmapMarket`/`loadSmapEtfs` in `dashboard-modal.js` (`marketAuth` aus app.js).
  **KI-Score / Sektor-Outlook** (`lib/sector-outlook.js`): Leiste „Sektor-Outlook · alle Sektoren · 3M + 12M“ über dem Baum und
  im Detail eines Sektors „Scoring-Outlook · Sektor + Sub-Sektoren“ (Claude · ChatGPT · Perplexity, `scoringPrompt`). Eingaben je
  Eintrag sind Markt- und ETF-Daten (`benchLine` in `sector-tree.js`), nicht die eigenen Titel. Die KI liefert je Eintrag Ausblick und
  **zwei Scores 0–100** (3 und 12 Monate, relativ zum MSCI World, 50 = im Markt) und endet mit
  `#sscore=3M-12M;<Datum>;<Umfang>;<code>:<s3>/<s12>,…` (altes Format mit einem Zeitraum gilt weiter). Codes = `sectorCode`
  (FNV-1a, 5 Zeichen base36) über den Baum-Schlüssel, Umfang `all` oder der Code des Sektors. `handleScoreHash` in `app.js` speichert
  je Zeitraum einen Lauf mit `codes` (immer, auch wenn der Browser die Sektoren gerade nicht kennt, `importScores`; aufgelöst wird beim Anzeigen; alte Läufe mit `scores` je Schlüssel stellt `norm` um) und die
  Schlusskurse der eigenen Titel (`closes`, Ersatz-Prüfung ohne ETF), dann `openMonitor({tab:'smap'})`. **Prüfung** (`realizedSince`):
  ETF-Entwicklung seit dem Lauf-Datum aus den ETF-Kursen, relativ zum MSCI World; `verdict` (bestätigt/verfehlt/offen) urteilt über
  den relativen Wert. Anzeige: Pille je Baumzeile (grün ≥ 60, rot ≤ 40, Rand = bestätigt, gestrichelt = verfehlt), im Detail beide
  Scores nebeneinander (gewählter Zeitraum hervorgehoben) plus Verlauf. Liegen schon Scores vor, nimmt der nächste Prompt sie samt
  Entwicklung mit und verlangt eine Prüfung. **„Antwort einfügen“** (aufklappbar unter jedem Scoring-Prompt): Link oder ganze
  KI-Antwort einfügen → `parseScoreHash` findet `#sscore=…` im Text → `onImportScores` → `importScores`; nötig, wenn der Link in
  einem anderen Browser-Kontext landet (Android-App, anderer Browser) als dem, in dem man die Sektor-Map ansieht. **Speicher:** localStorage `discovery_sector_outlook` (24 Läufe), abgeglichen über den STATE-Blob
  `views` im Feld `sector_outlook.runs` (`syncRuns`, beim Öffnen des Reiters und nach jedem Import; kein eigener Blob, also kein
  Backend-Deploy; `view-tracker.js` behält das Feld beim Schreiben bei). Damit sehen alle Geräte und Browser (Web-App, Chrome,
  Android-App) dieselben Scores. Der Prompt lässt die KI den `#sscore=…`-Teil zusätzlich als Codeblock ausgeben; `parseScoreHash`
  nimmt auch ein `sscore=` ohne `#` am Zeilenanfang und URL-kodierten Text (`%23sscore%3D…`). **Robust gegen vollen localStorage**
  (seit 15.12.2026): `writeLocal` prüft das Schreiben, sonst gelten die Läufe der Sitzung aus dem Speicher (`memRuns`) und gehen
  trotzdem an den Server; `importScores` meldet im Toast „Gerät ✓/✗ · Server ✓/✗“, wartet höchstens 4 s auf die Buckets und zeichnet
  einen offenen Monitor über das Ereignis `discovery:sector-outlook` neu, statt ihn zu schliessen. Prüfen, was auf dem Server liegt:
  Workflow `diag-sector-outlook.yml`.
- **Zoom-Scatter** (`components/zoom-scatter.js`, gemeinsam für Ranking-Matrix und Analysten-Mapping): Rechteck ziehen =
  hineinzoomen (gestapelt), Lupe-minus = eine Stufe zurück, „Gesamt“ = ganz heraus, kurz tippen = nächster Punkt
  (Fangbereich 14 px) öffnet den Titel, Legende schaltet Farbgruppen. Darunter (Desktop ≥ 1000 px daneben) die Tabelle
  der Titel im Ausschnitt mit „In Tabelle öffnen“; ≤ 36 Punkte im Ausschnitt tragen ihr Symbol. Zustand
  `{zoom:[box…], off:Set}` hält der Aufrufer; Klicks über `zsClick`, Ziehen/Tippen über `bindZoomScatter`.
- **Monitor-Gruppenauswahl** (`dashboard-modal.js`, alle vier Reiter): jede Gruppe (`data-group`,
  jede `.rk-list`) bekommt eine Checkbox „alle N“ (`decorate()`, nach jeder Neuzeichnung per
  MutationObserver). Sie erfasst nur die **sichtbaren** Zeilen. Nur Titel des aktiven Buckets zählen. Leiste unten
  „N markiert · In Liste zeigen“ → `showInList` in `app.js`.
- **„In Tabelle öffnen“ (Monitor, Markets, Scout; seit 20.11.2026):** zeigt die Titel als **Trefferliste ohne Häkchen**
  (`candidateList.setPinned(ids)`, `showPinnedInList` in `app.js`), Häkchen setzt man danach selbst. Die übrigen Filter
  ruhen solange (der ★-Start-Filter blendete sonst Treffer aus), die Suche gilt weiter. Pille „⧩ N Titel ×“ in der
  Filterleiste schliesst sie; ein Filterwechsel oder Bucket-Wechsel ebenso. Scout › Heute hat den Knopf bei „Neue Titel“
  und „Bestand neu bewertet“ (`showBriefingHitsInList`: Watch/Archiv → „Watch + Archiv“, sonst der Bucket mit den
  meisten Treffern; Titel in anderen Buckets nennt der Toast).
- `screener-modal.js`, `dashboard-modal.js`, `markets-modal.js`,
  `settings-modal.js`, `upload-modal.js`, `export-modal.js`.

**lib/** (logic, all pure/browser):
- Data: `tv-enrichment.js` (TV scanner bulk fetch + FX + indices),
  `ls-intraday.js` (Lang & Schwarz quotes), `tr-check.js` (TR tradability),
  `stocktwits-sentiment.js` (Retail-Bull/Bear-Tagesreihe, on demand im Trend-Tab),
  `analyst-targets.js` (Analysten-Kursziele: TV aus `tv_data`, Yahoo **als Teil
  der TV-Anreicherung** über `/api/yahoo-analyst` — in Wellen von 6, nur für
  Titel, deren `yh_targets` älter als 12 h sind, Ergebnis wird im Blob
  persistiert; auch eine Fehlanzeige trägt einen Zeitstempel),
  `symbol-search.js`, `exchange-map.js` (`normalizeExchange`), `storage-client.js`.
- Bars/Swings: `tv-swings.js` holt die Tages-OHLC — **US → TwelveData, alles
  andere → Yahoo über die scrape-proxy** — und rechnet Zonen/Struktur/ATR daraus.
  Die Analyse liegt in der **nativen Währung der Bars**; `analysis.currency` sagt
  welche, und die Anzeige rechnet über `barsDisplayFactor()` um. Nichts darf hier
  USD annehmen (alte, vor dem Umbau gespeicherte Analysen haben kein `currency`
  und sind per Definition USD/TwelveData). Persistiert werden die letzten 180
  Bars (`analysis.ohlc`) **plus** `analysis.sma` — die SMA-Kurven 20/50/100/200
  zum selben Raster, aber aus den vollen ~500 Bars gerechnet (`smaTail`). Ohne
  diesen Vorlauf liesse sich aus 180 Bars nie eine SMA200 zeichnen; der 1J-Chart
  im Perf-Tab zeichnet sie als Kurven, nicht als waagerechte Momentwerte.
  Der Periodensatz folgt dem Zoom (`SMA_ZOOM_PERIODS` in `candidate-detail.js`): ALL 20/50/100/200,
  6M 10/20/50/100, 3M 5/10/20/50, 1M 3/5/10/20 — kürzere Perioden rechnet der Chart aus den gespeicherten Bars,
  die vier Farben bleiben (schnell → langsam), die Legende zieht mit.
- Scoring/signals: `tv-sentiment.js` (gerichtetes Bias −100…+100 + Trendalter +
  `biasRingSVG` — die Ring-Grafik liegt dort, damit Tabelle und Detail-Sheet
  garantiert dieselbe zeigen; die anderen Scores sind ungerichtete
  Qualitätsmaße 0–100 und dürfen dafür NICHT gemittelt werden),
  `tv-bias-history.js` (rechnet das Bias aus TD-Tagesbars für jeden vergangenen
  Tag nach → gemessenes Trendalter, Regime-Statistik, Divergenzen; braucht
  WARMUP=260 Bars Vorlauf, deshalb holt `fetchSwingAnalysis` 500 und
  persistiert nur die kompakte Serie), `tv-overall-score.js`, `tv-entry-score.js`, `tv-health-score.js`,
  `tv-cycle-score.js`, `tv-trend-score.js`, `tv-trend-strength-score.js`,
  `tv-momentum-check.js`, `tv-upside.js`, `tv-entry-prices.js`,
  `tv-forecast.js` (6-Monats-Szenarien für den Prog.-Tab: Drift + σ√t, an
  Resistance/Support gebremst, ATH/52W-Tief als harte Grenzen — währungsfrei,
  alle Preise kommen in EINER Währung herein).
- Screener: `tv-fields.js`, `tv-screener.js`, `screener-presets.js`.
- Viz/metrics: `price-viz.js` (range ladder), `spark.js`, `dashboard-metrics.js`,
  `alerts.js` (alert model + evaluation).
- **SMA Trend Strength** (`sma-trend-score.js`, seit 26.11.2026): Score 0–100 = Alignment 30 (Anteil richtig
  geordneter SMA-Paare 20>50>100>200) · Slope 30 (%-Steigung je SMA über 20 Handelstage, voll ab `SLOPE_CAP`) ·
  Separation 25 (SMA20 über SMA200, voll ab 25 %) · Stability 15 (Tage mit bullischer Struktur in den letzten 20),
  alles prozentual. Historie: `swing_analysis.sma` (wenn ≤ 10 Tage alt und ≥ 21 Punkte), sonst **`tv_data.sma_hist`**
  `[[Tag, s20, s50, s100, s200], …]` (neueste zuerst, 21 Handelstage, ~1 KB je Titel), das `buildUpdates` in
  `tv-enrichment.js` bei jeder TV-Anreicherung fortschreibt (`upsertSmaHist`; App, Bucket-Refresh, Auto-Rotation; beim
  ersten Mal aus den 5 `snapshot`-Tagen vorbefüllt; Wochenende zählt zum Freitag, unveränderte Werte = kein neuer Tag).
  Mit 5–19 Tagen wird die Steigung hochgerechnet, unter 5 Tagen fallen Slope und Stability weg; der Score wird dann auf
  die verfügbaren Punkte normiert und als `partial` („~“) markiert. `smaTrendScore(c)` cacht je Objekt.
  **SMA-Trendumkehr** `smaReversal(c)` (seit 27.11.2026, gleiche Historie, ≥ 11 Tage): gerichtet −100…+100, misst
  Wechsel statt Zustand — Kreuzung SMA20/50 in 10 T ±35 (ab Tag 6 ×0,7, alte Lage ≥ 3 Tage gehalten), Golden/Death
  Cross SMA50/200 in 20 T ±30, Richtungswechsel SMA20 (5 T gegen 10 T davor) ±20, Beschleunigung SMA50 (5 gegen 5 T,
  ±1 %-Punkt = ±15), Kurs über/unter SMA20+50 ±10; ab ±50 bestätigt, ab ±25 früh (`REV`).
- Typ/Trend-Helfer: `instrument-type.js` (ETF vs. Aktie — erst `tv_data.type`/
  `typespecs` aus dem Scanner, sonst Namensheuristik; `asset_type` am Kandidaten
  ist das persistierte Ergebnis), `sma-trend.js` (Ø-Wachstum und Richtung einer
  SMA-Reihe; **braucht `swing_analysis.sma`** — der Scanner-Wert `sma200` ist nur
  ein Momentwert und trägt keine Richtung).
- Firmenprofil: `company-profile.js` (ROIC.ai → Wikipedia), steht im Perf.-Tab unter dem Chart als zugeklappte Zeile mit dem vollen Firmennamen als Titel
  (seit 26.12.2026, `trendAcc('profile', …)`, offen/zu in `TB_OPEN`; der Platz gehört dem Chart: `fitPerfChart` misst
  seine Höhe so, dass Level-Leiste und Profilzeile ohne Scrollen im Bild sind, 130–640 px; Handy-Leisten gestrafft, Block `.detail-bar` am Ende von `styles.css`)
  und wird beim Öffnen des Sheets einmal geholt, wenn es fehlt.
  Ein Treffer wird **gekürzt am Kandidaten im Blob** gespeichert (`company_profile`,
  `compactProfile`: Text ≤ 3000 Zeichen am Satzende, fünf Fakten, Quelle, `fetched_at` —
  ≤ ~3,5 KB je Titel), Fehlversuche nie. Danach zeigt jedes Gerät das Profil sofort;
  „neu laden“ im Profil-Fuss holt frisch (`force`) und behält bei Fehlschlag das alte.
  Profile, die vorher nur im localStorage-Cache lagen, übernimmt `detailOpened`
  einmalig ohne Netz in den Blob (`cachedCompanyProfile`). Das Dossier nutzt das
  gespeicherte Profil zuerst.
- **Business Focus** (seit 22.12.2026, `lib/business-focus.js`, rein, ohne KI): bis zu drei Schlagwörter aus `company_profile.description`, im
  Detail-Sheet unter Sektor/Sub-Sektor (`focusHTML`, neutrale Pills `.tag--focus`, Tooltip = Fundstellen; am Ende der Pfeil
  `#detail-hypo` → Aktion `openHypothesis` → `openMonitor({tab:'smap', focusOf})`: Sektor-Map ungefiltert mit gewähltem Sub-Sektor, zur Hypothese gescrollt, `smapFocus`). Fester Themenkatalog `T`
  [key, label, Muster, Gewicht, `same`-Sub-Sektoren, `over`-Oberthemen]; `key` ist der stabile Schlüssel für spätere Sektor-Hypothesen, nicht
  umbenennen. Punkte nach Lage im Text, Gewicht und Wiederholung; Umfirmierung, Partnerschaften, Vertriebswege und Kundenbranchen zählen
  nicht. Zu wenig Belege = weniger als drei. Wird beim Zeichnen gerechnet (WeakMap-Cache), nichts im Blob; Titel ohne geladenes Profil haben
  keinen Focus. Neues Thema: Zeile in `T`.
  Seit 29.12.2026: `USE` schneidet Kundenbranchen und Vertriebswege weg, `VETO` sperrt Themen je Sektor, `REL_MIN` 0,36; ohne Firmenprofil gilt `biz.kw`. Nach Katalogänderungen `build-focus-base.mjs` laufen lassen und
  `LINE.version` hochzählen.
- Schreiben: `storage-client.js` serialisiert `updateCandidate`/`bulkUpdateCandidates` je Blob
  (`#enqueue`) und fasst Aufgelaufenes zu einem Bulk zusammen, weil `update_candidate` ohne Sperre
  den ganzen Blob liest und schreibt. Parallele Einzelaufrufe überschrieben sich vorher gegenseitig.
- Misc: `research-prompt.js`, `link-builder.js` (**`tvChartUrl`** baut den
  TradingView-**Chart**-Link `/chart/?symbol=XETR:SAP&interval=1D`; Detail-Sheet
  und Tabelle leiten ihn zur Laufzeit ab, damit auch Kandidaten mit alter
  gespeicherter `/symbols/`-URL im Chart landen),
  `detail-autofetch.js` (`autoFetchPlan` — entscheidet, welche Quelle abgerufen
  wird. **Beim Öffnen eines Detail-Sheets läuft der Plan mit `force: true`**:
  LS · Kerzen (TD/Yahoo) · TR · Yahoo-Kursziele werden immer frisch geholt,
  unabhängig vom Alter — überall gleich, Desktop wie Handy. Es bleiben nur die
  harten Bedingungen (kein Backend/Mock, US-Kerzen ohne TwelveData-Key,
  Kursziele ohne `yahoo_symbol`) und `busy` gegen eine doppelte laufende Runde.
  Ohne `force` gelten weiter die Fristen LS 2 min · Kerzen 20 h · TR 7 Tage ·
  Yahoo-Kursziele 12 h plus die 2-min-Sperre), `import-parser.js`,
  `merkliste-import.js`/`merkliste-export.js`, `schema.js`, `icons.js`.

## Data Sources & External APIs
Browsers can't call these directly (CORS) → **everything goes through the
`scrape-proxy` Netlify function**. To add a host, add a regex to `ALLOWED_DOMAINS`
in `netlify-backend/netlify/functions/scrape-proxy.js` and POST
`{ url, method, headers, body }` to `/api/scrape-proxy`.

- **TradingView scanner** (`scanner.tradingview.com/{market}/scan`): bulk
  enrichment, screener, EUR/USD rate, and the DAX/NASDAQ/NIKKEI/VIX indices.
  Liefert auch **Analysten-Kursziele**: `price_target_average/high/low/median`
  plus `recommendation_total/buy/hold/sell` — für US- **und** XETR-Titel, ETFs
  ausgenommen, in der Währung des Instruments. Zwei gemessene Eigenheiten:
  unbekannte Spalten quittiert der Scanner mit **HTTP 200 und `null`** statt mit
  einem Fehler (Existenz beweist nur ein Wert ≠ null über mehrere Titel), und
  **Datum und Anzahl der Kursziel-Schätzungen gibt es nicht**
  (`price_target_date`, `price_target_estimates_num` und vier weitere
  Namensvarianten: immer null).
  **London (seit 18.12.2026):** LSE-Kurse kommen in Pence (`currency` = „GBX“, Spalte 137, als `tv_data.tv_currency`
  gespeichert), die Kursziele aber in Pfund. `ptUnitFactor` in `tv-enrichment.js` rechnet `pt_*` beim Einlesen ×100, wenn
  die Notierung Pence ist und das Ziel 0,3–5 % des Kurses beträgt (`tv_data.pt_unit_factor` = 100). Alle Nutzer (Monitor,
  Auto-Rotation, QE, Kursziel-Map, PTØ%) lesen damit stimmige Werte; Altbestand korrigiert der nächste Bucket-Refresh.
  **Field discipline:** in `tv-enrichment.js` the `TV_COLUMNS` array and the `COL`
  index-map must stay in matching order — a new field means adding it to *both*
  (same position) and mapping it in `buildUpdates()`.
- **TradingView-News** (`news-headlines.tradingview.com/v2/headlines`, inoffiziell, ohne
  Key, kein CORS-Header): `lib/tv-news.js`, Detail-Tab „News" neben ROIC. Die Sprache
  wählt die Quellen: `lang=de` liefert dpa-AFX inkl. „ANALYSE-FLASH", `lang=en` Dow Jones
  und `tradingview_analyst_updates`; NYSE:BMI ist unter `de` leer. Deshalb XETR → `de`,
  sonst `en`. `parseAnalystHeadline` erkennt Hoch-/Abstufung, Kursziel, Erstbewertung und
  Bestätigung (rein, für den Monitor-Lauf wiederverwendbar). Beide Quellen laden getrennt
  (`company_news`, `tv_news`, nicht-aufzählbar, je 30 min Cache); `mergeNews` mischt nur
  zur Anzeige. TV-Titel öffnen seit 22.12.2026 einen ChatGPT-Chat statt der Google-News-Suche, das Icon führt zur Quelle:
  `lib/headline-prompt.js` (`headlineUrl`) verlangt seit 28.12.2026 (Vorgabe David) nur noch eine kompakte Inhaltsanalyse in Bullets, ohne Einordnung und ohne App-Daten; mit Link zur Quelle (`url`),
  bei unzugänglichem Artikel hergeleitet aus Sekundärquellen und so gekennzeichnet. Gilt überall: News-Tab und
  Analysten im Detail-Sheet, Portfolio › Info, Markets › News, Briefing (Live-Schlagzeilen, News mit Bezug, Scout › Heute). ROIC-Meldungen behalten ihren Originallink.
  Prog.-Tab: Verteilung aus `tv_data` plus Aktionen aus demselben Feed (`tvOnly`, ohne ROIC).
- **Lang & Schwarz** (`www.ls-tc.de`, the Trade-Republic venue): live **EUR**
  intraday quotes. Bulk-Abrufe (LS-Kurse, TR-Check) laufen in Wellen von
  `NET_BATCH` (6) parallel, nicht nacheinander — sequenziell kostete ein Lauf
  über 30 Titel rund 12 s. Die **Instrument-ID wird wiederverwendet**
  (`tr_check.ls_id` oder `ls_quote.instrument_id`); ohne sie zahlt jeder Titel
  eine zusätzliche ISIN-Suche, also die doppelte Anzahl Proxy-Runden. Search: `/_rpc/json/.lstc/instrument/search/main` (WITH
  `.lstc`); chart: `/_rpc/json/instrument/chart/dataForInstrument` (NO `.lstc`,
  `series=intraday`|`history`). Any non-default UA works (`Mozilla/5.0`). Returns
  `[ts, price]` only — no OHLC, no volume. It is NOT IP-blocked; earlier 403/502s
  were wrong paths.
- **StockTwits** (`api.stocktwits.com/api/2/`): public, no key.
  `symbols/{SYM}/sentiment.json` returns a ~60-day daily bull/bear series in
  percent — this is the only usable sentiment source. The **message stream**
  (`streams/symbol/{SYM}.json`) is **not**: `entities.sentiment` is `null` on
  virtually every message because users rarely tag posts. `trending/symbols.json`
  also carries `exchange`, `symbol_mic`, `isin`, `cusip` and a `trends.summary`
  blurb, so the adapter needs no external exchange lookup.
- **TwelveData** (`api.twelvedata.com`): `time_series` gives OHLC + volume, but is
  **US-only on the free tier** (≈8 req/min, 800 credits/day). Key in localStorage
  `discovery_twelvedata_key`; the public `demo` key only serves AAPL. Verified
  against a live call: a non-US symbol answers `404 "available starting with the
  Grow or Venture plan"` — there is no free workaround.
- **Yahoo quoteSummary** (`/v10/finance/quoteSummary/{SYM}?modules=financialData`):
  Analysten-Kursziele als **Fallback**, wenn TV für einen Titel keins hat — als
  Einzige mit `numberOfAnalystOpinions`. Verlangt **Cookie + Crumb**
  (`fc.yahoo.com` → `/v1/test/getcrumb`); ohne beides kommt `401 Invalid Crumb`,
  gemessen für US- wie Nicht-US-Titel und mit mehreren User-Agents. Läuft
  deshalb **nicht** über die scrape-proxy (die reicht nur den Body durch, kein
  `Set-Cookie`), sondern über die eigene Funktion
  `netlify/functions/yahoo-analyst.js`, die den Dreischritt serverseitig macht
  und den Crumb 30 min cacht. Kursziele stehen in `financialCurrency`.
- **SEC EDGAR** (seit 19.12.2026, `ui/lib/sec-filings.js` rein, Abruf `tools/monitor-report/sec.mjs` im Monitor-Lauf):
  `www.sec.gov/files/company_tickers.json` (Ticker → CIK, TV-Punkt → SEC-Bindestrich, `secTicker`) und
  `data.sec.gov/submissions/CIK##########.json` (`filings.recent` als Spalten-Arrays: `form`, `filingDate`,
  `acceptanceDateTime`, `items` „2.02,9.01“, `accessionNumber`, `primaryDocument`). Kostenlos, ohne Schlüssel, höchstens
  10 Abrufe/s, **User-Agent Pflicht** (ohne passenden UA 403; Repo-Variable `SEC_USER_AGENT`), **kein CORS** → nur in Actions.
  Ziel: US-Titel aus der Watchlist plus ★-Depot, Formen 8-K/6-K. Bericht-Block `sec_filings` (Meldungen der letzten
  3 Tage, `label` deutsch aus `SEC_ITEMS`, `tone` neg/key) und im analyst-Blob `sec.by_key` (60 Tage, ≤ 8 je Titel).
  Die App hängt sie als nicht-aufzählbares `sec_filings` an (`attachAnalystEvents`) und zeigt sie im News-Tab über den News
  (`renderSecBlock`, aufgeklappt bei Warnzeichen/wichtig).
- **Yahoo chart v8** (`query1.finance.yahoo.com/v8/finance/chart/{SYM}`): the
  free OHLC source for **non-US** titles (`range=2y` ≈ 507 daily bars, enough for
  swing zones AND the bias-history WARMUP). No key, no quota. Two hard rules:
  send the full browser headers (`Origin`/`Referer` on finance.yahoo.com) or
  Yahoo answers **429**; and the `quote` arrays carry `null` holes on holidays —
  `Number(null)` is `0`, so filter them *before* any numeric coercion or you get
  phantom price-0 zones. Symbol needs the exchange suffix (`SAP.DE`), which the
  adapters already store as `yahoo_symbol`.

## Frontend Conventions
- **Vollbild für Grafiken** (seit 20.12.2026, `ui/lib/fullscreen.js`, gestartet in `init()`): ein Knopf (Lucide maximize) kommt per
  MutationObserver automatisch in jede Grafik aus `TARGETS` (alle Zoom-Scatter, EPS-Karte, Setup-Matrix, Sub-Sektor-Heatmap,
  Signal-Matrix, Cluster-Rad, Sektor-Map-Baum, Markets-Treemap, Vergleichs-Treemap). Vollbild = die Karte selbst wird `.is-fs`
  (`position:fixed`), bleibt im DOM ihres Modals, Klicks laufen weiter; nach jeder Neuzeichnung setzt das Modul es über den
  gemerkten Schlüssel wieder. Escape beendet nur das Vollbild. d3-Treemaps hören auf `discovery:fs` und zeichnen in Bildschirmhöhe
  neu. Neue Grafik: Selektor in `TARGETS` eintragen. Portfolio (Shadow DOM) hat ein eigenes Vollbild (`fsHtml`, `#pf-fs`) und
  stellt auf dem Desktop (≥ 1024 px) Gesamt + Treemap mitlaufend links neben die Karten (`.pf-duo`, Karten einspaltig).
- **Fenster am Handy** (seit 28.12.2026, David): Unter 768 px beginnen alle `.modal-overlay`-Fenster oben, das ✕ sitzt so in Höhe der Topbar und nie über `#view-select`. Zusätzlich verwirft
  `lib/tap-guard.js` (`initTapGuard`) den Rest eines Tipps, wenn sich dabei die oberste Ebene unter dem Finger geändert hat. Grund: ✕ schließt auf `pointerup`, danach schickt der Browser noch
  mousedown/click an das Element darunter. Neue Fenster als direktes Kind von `body` einhängen, sonst erkennt der Schutz sie nicht.
- **Sektor-Map-Kopf** (seit 20.12.2026, Mira): Erklärtext hinter ⓘ in der Statuszeile (`.smap-help`), Sektor-Outlook als
  einklappbare Karte im Look des Cluster-Rads (`data-sm-out`, localStorage `discovery_smap_out`, Klasse `smap-outcard`, die der
  Klick-Router des Cluster-Rads ausnimmt). Hypothesen-Kopf zeigt Viktors Trend-Urteil als Pille, die Baumzeile „Trend widerspricht“.
- **Modal-Breiten auf dem Desktop** (seit 14.12.2026, Block am Ende von `styles.css`, ab 1024 px): kleine Dialoge `min(820px, 80vw)`,
  Inhalts-Modals (Monitor, Markets, Briefing, Vergleich, Screener, Alerts, Export …) `min(1600px, 94vw)`; Portfolio und Watch Ranges
  (Shadow DOM) bis 1180/1280 px, Portfolio-Karten dann zweispaltig. Neue Inhalts-Modals dort in die Liste aufnehmen.
- **LS = EUR:** Lang & Schwarz quotes are always EUR (the price you'd pay on TR).
  The Price/Standard views convert via the USD/EUR toggle (`convFactor` /
  `convFromEur` in `candidate-list.js`). **Fremdwährungen (SEK, GBX, …)** laufen
  app-weit über `eurBasisFactor(c)` aus `lib/eur-basis.js`: `eur_basis.f`, sonst LS-Kurs/TV-Schluss.
  Liste, Detail (`displayInfo`, Basis EUR, Knopf schaltet auf USD), Kerzen (`barsF`, inkl.
  `barsUnitAdj` für GBP/GBX), Range und Alerts nutzen genau diese Stelle. Ohne beides bleibt der
  Titel nativ. Marktkapitalisierung und FCF bleiben nativ. `loadEurBasis` in `app.js` holt fehlende
  Basen im Hintergrund beim Laden des Buckets und beim Öffnen eines Titels. Live EUR/USD comes from the
  TV forex scanner (cached in localStorage), with a manual fallback in Settings.
- **TR tradability:** `tr-check.js` checks Trade-Republic via LS ISIN search
  (green = listed on LS ⇒ very likely on TR). The TR cell copies the ISIN to the
  clipboard for pasting into the TR app.
- **Exchange codes:** normalise every exchange through
  `exchange-map.js` `normalizeExchange()` (German regional venues → XETR). Single
  source of truth — don't hand-map exchanges elsewhere.

## Specs (docs/)
Deeper specs live in `docs/` — read the relevant one before (re)implementing a
score/signal: the TV scoring specs (`tvtrend*`, `tvfinancialhealth*`,
`tventryprices*`), and the newer feature handovers
(`SWING_CHECK_HANDOVER.md`, `BREAKOUT_PROBABILITY_SPEC.md`,
`BREAKDOWN_PROBABILITY_SPEC.md`, `FORECAST_SPEC.md`). `discovery-workspace-spec.md` has the original
product spec. `ANALYST_BACKTEST.md`: Event-Studie zu Analystenmeldungen, starke Tagesreaktion,
keine verlässliche Nachdrift, deshalb kein Analystensignal in Score und Alarmen.

## GitHub Actions
- Adapters run on schedule (daily at 6 AM UTC)
- UI deploys to GitHub Pages on push to main
- `dossier.yml` erzeugt Google-Doc-Dossiers je Watch-Ticker (Spalte „Doc“ in der Meta-Ansicht → `dossier-trigger` → Action → `tools/dossier/run.mjs`, Playwright gegen die eigene App). Setup und Ablauf: `docs/DOSSIER.md`.
- **AI Research im Dossier:** Artefakt „Dossier Research" (https://claude.ai/artifact/HtGSH28Lkng8zC9t3swEXn) listet die Docs im Dossier-Ordner (Google-Drive-Konnektor), Prompts liegen editierbar in dessen Datenbank (`prompts`, Standard in `defaults`). Auswahl → geplante Aufgabe „Discovery Research" → Netlify `research` (eigener Schlüssel `RESEARCH_TOKEN`): GET liefert die Platzhalter-Werte (`promptVars` aus `ui/lib/research-prompt.js`, fairer Kurs aus `tv-reverse-dcf.js` — die Funktion importiert beide direkt aus `ui/lib`), POST schreibt `candidate.research[key] = {label, md, at}` (neuer Lauf ersetzt den alten) und stösst ein Dossier-Update an. `run.mjs` setzt daraus den Abschnitt „AI Research" (`tools/dossier/md-docx.mjs`). Der Text lebt im Blob, deshalb übersteht er jedes Dossier-Update. Details: `docs/DOSSIER.md`.
- **Börsenkalender** (`ui/lib/market-calendar.js`, seit 18.12.2026, rein): NYSE- und Xetra-Feiertage nach Regel (Ostern,
  n-ter Wochentag, Ersatztage), frühe US-Schlüsse, `usTradingDay` (Handelstag der Schlusskurse, ohne Feiertage),
  `priceTiming(now, day)` → `{us: close|intraday, eu: close|next_day, ok}` (US bis 20 min nach Schluss intraday, Europa ab
  8:50 Uhr Berlin im Folgetag) und `nyseTradingDaysBetween`.
- `monitor-report.yml` (werktags 22:13 UTC, Nachzügler Di–Sa 00:43 und 03:43 UTC; seit 11.12.2026 überspringt sich ein geplanter Lauf, wenn der Handelstag schon erfolgreich berichtet ist, `already-done.mjs` — seit 18.12.2026 zählt dafür nur ein Lauf mit sauberen Kursen, `priceTiming`; der Bericht trägt `price_timing`, das Doc warnt bei `ok:false`, ein unsauberer Lauf überschreibt nie einen sauberen Bericht desselben Tages (`cleanReportExists`) und misst keine Tagessieger; der Handelstag überspringt NYSE-Feiertage — GitHub startete die Läufe zuletzt 8–13 h zu spät; „Marktbriefing werktags“ stösst ihn zusätzlich selbst an, wenn um 7:07 Uhr noch kein frischer Bericht in Drive liegt) schreibt den **Monitor-Bericht** über
  Watchlist + Archiv (nur diese beiden, dedupliziert, Watch gewinnt, **ETFs raus**) —
  `tools/monitor-report/run.mjs` (I/O) + `report.mjs` (reine Logik). Seit Okt. 2026
  **ohne Sektor-Gliederung**: der Sektor steht nur als Feld am Titel. Erst entsteht
  ein Bericht-Objekt (`buildReport`, Schema `discovery-monitor-2.0`: `field_guide`,
  `breadth`, `indices` (Leitindizes/Zins/Rohstoffe/FX aus `BENCHMARKS` in `run.mjs` plus
  die Branchen aus `INDEX_GROUPS`, beides über `fetchIndexRows`), `headlines` = automatische Textbausteine, `earnings_next_7d`,
  `movers_1d`/`movers_volume`/`movers_1w`, `signals`, `stocks`) — `signals.sma200_far_above`/`sma200_far_below` listen je 10 Titel mit dem weitesten Abstand über/unter der SMA200, `stocks` und `watch_setups` tragen `dist_sma200_pct`, daraus rendert `renderHtml` die
  lesbare Kurzfassung — Doc und JSON laufen so nie auseinander. In den Drive-Ordner
  `MONITOR_FOLDER_ID` (Standard wie `INDICES_FOLDER_ID`): „Discovery Monitor" (Doc)
  und „Discovery Monitor.json" (kompakte Tagesfassung für die KI-Auswertung via
  `slimReport`: Signal-Listen auf 8 gekürzt, Earnings ohne Kennzahlen, `stocks` nur für Tages-Movers und Ausreisser —
  das volle JSON wären bei ~470 Titeln ~380 KB) plus „Discovery Monitor –
  vollständig.json", alle in place überschrieben; „Discovery Monitor – Prompt.md" (aus `tools/monitor-report/PROMPT.md`,
  KI-neutraler Auswertungsprompt für Claude/Gemini); im Unterordner „Monitor Archiv"
  je Tag Doc + vollständiges JSON. TV-Daten holt die Action für alle Titel frisch, die
  Kandidaten-Blobs beschreibt sie **nicht**. Der Vortagszustand (Score-Tagesreihe je
  Titel) liegt im Blob **`monitor`** — ohne ihn gäbe es für Archiv-Titel keine Deltas. Seit 22.12.2026 nach **Handelstag**
  beschriftet (`snapshot_label: 'trading_day'`, `tools/monitor-report/snapshots.mjs`): Einträge ab dem aktuellen Handelstag
  (auch ein Bucket-Refresh mitten im US-Handel) fallen vor der Rechnung weg, der Vortag ist immer der letzte berichtete Schluss.
  **Analysten (Block `analyst`, Blob `analyst`, Logik `ui/lib/analyst-events.js`):** Konsens
  aller Titel gegen den Vortag (`consensus_shifts`, aus dem Scanner) und neue Rating-Meldungen
  für Augen-Titel plus Tages-Movers (`actions`, `clusters`, je Titel eine Proxy-Runde über
  `fetchTvNews`). `since` = letzter Lauf; ein zweiter Lauf am selben Handelstag behält das
  Fenster. Der Blob hält 180 Tage je Titel. Schlägt der Abruf fehl, erscheint der Bericht
  mit `analyst.available:false`. Scanner: `recommendation_buy` = nur Strong Buy, `_over` = Buy,
  `_under` = Sell, `_sell` = Strong Sell, `mark` 1 bis 3 (Gewichte 1/1,5/2/2,5/3). Nicht im
  Score: Der Backtest zeigt keine verlässliche Nachdrift (`docs/ANALYST_BACKTEST.md`).
  Spalte **„Ana"** (Standard nach „Dauer", danach seit 04.12.2026 **„PTØ%"** und **„Fair%"**: Analysten-Konsensziel bzw. Reverse-DCF nur als Abstand zum Kurs, LS sonst TV-Schluss, grün = Ziel über dem Kurs, rot = darunter, Zelle leicht getönt; Sortierschlüssel `tv_pt`/`tv_fair` wie in der Trade-Ansicht): Saldo der letzten 30 Tage aus diesem Blob
  (`netBalance`, nicht-aufzählbar als `analyst_30d`, `loadAnalystEvents` in `app.js`).
- **Tagesauswertung „Marktbriefing“:** Claude-Artefakt https://claude.ai/artifact/KH7R1DGvxGsoyHbSemtmLY
  (db-Collection `briefings`, Dokument-ID = Handelstag) **und** in der App über den
  Slot „Briefing“ ganz rechts in der unteren Menüleiste (`#nav-briefing`; der Bucket „Watch + Archiv“
  heisst dort kurz „All“) (`components/market-briefing-modal.js`, liest den Blob
  **`market`** — read/write wie `review`, 30 Briefings, neueste zuerst). Das Artefakt
  lässt sich nicht einbetten (claude.ai sendet `frame-ancestors 'self'`), deshalb rendert
  die App dieselben Daten selbst. Symbole im Modal öffnen das Detail-Sheet (Watch/Archiv
  → „Watch + Archiv“, sonst der eigene Bucket), beim Schliessen kehrt das Modal zurück
  (`returnToMonitor`). Deep Links: `#briefing` öffnet das Modal, `#s=SYMBOL[:BÖRSE]` das
  Detail-Sheet (`handleBriefingHash` in `app.js`; das Artefakt verlinkt Symbole so), `#list=SYMBOL[:BÖRSE],…` die Liste
  nur mit diesen Titeln (höchstens 50, für Links aus dem Claude-Chat; Fehlende nennt der Hinweis).
  Indexkacheln (Modal und Artefakt): zwei feste Viererreihen S&P 500 · Nasdaq · HXR · SOX /
  DAX · KOSPI · VIX · Brent, je Label / Tagesveränderung / absoluter Stand; HXR kommt aus
  `indices.sectors`, der Rest aus `indices.benchmarks`. Darunter je drei stärkste und
  schwächste Branchen.
  **Drei Arten** (Feld `kind`, Reiter Tag / Woche / Watchlist in Modal und Artefakt):
  `daily` (Tagesbriefing, Standard), `preview` (Wochenvorschau, Felder zusätzlich
  `week_label, themes[{text}], calendar[{date,weekday,items[{time?,text}]}]`, earnings mit
  `watch:true` für Watchlist-Titel) und `watch` (Watchlist-Rückblick:
  `week_label, stats{n,up,down,median_1w,median_1m,above_sma200_pct}`, `top/flop` mit
  `perf_1w/perf_1m/reason`, `news[{symbol,exchange,name,perf_1w,headline,text,url}]`,
  `technik`, `earnings`, dazu der KI-Wochenausblick `outlook{text, candidates[{symbol,exchange,
  name,setup,chance(hoch|mittel|gering),potential_pct,target,stop,risk_pct,catalyst,reason}],
  risks[{symbol,exchange,name,text}]}`). Grundlage dafür ist `watch_setups` in „Discovery
  Monitor – vollständig.json“ (je Watch-Titel nächster Widerstand/Unterstützung aus
  `computePriceClusters` mit Abstand in %, 52W-Hoch-Abstand, `computeUpsidePotential`,
  Analystenziel-Abstand, Trend-Radar, Score/Bias, aktive Signale). **„Watch“ im Briefing heisst
  nur die mit dem Augen-Knopf markierten Titel** (`watch_flag` am Kandidaten; im Monitor-JSON
  `eye: true` an jedem Titel-Eintrag, `universe.eye` = Anzahl). `watch_setups` enthält nur diese.
  **Ranking + Lernschleife (seit Nov. 2026):** `ranking[{rank,symbol,exchange,name,score,base,adj,
  chance,setup,potential_pct,target,stop,risk_pct,crv,catalyst,note,factors}]` rankt ALLE
  Augen-Titel für die kommende Woche: Basis-Score aus `tools/market-briefing/watch_rank.py rank`
  (Faktoren trend/bias/quality/breakout/crv/sma/delta, Gewichte aus der Artefakt-Datenbank
  `watch_method/current`), dazu KI-Korrektur `adj` ±15 mit Begründung; Chance hoch ≥ 70,
  mittel ≥ 50. `review{available, prev_day, summary, hit_rate_pct, spearman, top_third_avg,
  bottom_third_avg, items[{rank,symbol,…,perf_1w,verdict,why}], lessons[{text}],
  weight_changes[{factor,old,new,reason}]}` prüft das Ranking der Vorwoche (`watch_rank.py
  review`: Rangkorrelation, Drittel-Vergleich, Faktor-Korrelation → Gewichtsvorschlag, je Woche
  höchstens ±0,02 je Faktor); `method{version,weights,penalties,rules[{text}]}` ist der Stand
  nach dem Check. Die Methode lebt in `watch_method/current` (+ `watch_method/v<N>` als Historie)
  — so korrigiert sich die Einschätzung Woche für Woche, ohne den Aufgaben-Prompt anzufassen.
  **Scout (`kind: scout`, nur App, Reiter im Briefing):** `week_label, title, lead, items[{symbol,exchange,
  name,category,thesis,catalyst,counter}], fazit, sources`. Der Inbox-Knopf öffnet das Prüffenster der
  Chat-Alternativen (`openImportCheck` in `app.js`, Quelle `ai-scout`); Titel im Workspace zeigen ihren Bucket.
  **Rankings (`kind: ranking` und `rotation`, nur App):** Monitor-Reiter „Rankings“ (`rankings-panel.js`, Umschalter Live · KI-Ranking · Tagessieger): die fünf Listen **technisch live** aus den Kandidaten des aktiven
  Buckets (`liveRankings` in `lib/rankings-filter.js`, ohne KI, 8 je Liste; bei „Watch + Archiv" nur die Watchlist,
  Perzentile über beide; Tippen öffnet das Detail-Sheet); das KI-Wochenranking vom Sonntag (neuester Eintrag des
  market-Blobs) steht im Unterreiter „KI-Ranking“. Der Monitor-Reiter „Rotation“ zeigt seit Nov. 2026 den Tagesbericht der Auto-Rotation (siehe „Auto-Rotation“); die KI-Vorschläge `kind: rotation` vom Sonntag zeigt die App nicht mehr an. `ranking`: `title, lead, lists{momentum|solid|growth|pullback|breakout:
  {question, items[{rank,symbol,exchange,name,eye?,score,note,lists[]}]}}`; `push.mjs` ergänzt `prev_rank` und
  `has_prev`. `rotation`: `title, lead, promote[…], demote[…]` mit denselben Feldern. Das Briefing-Modal blendet
  beide Arten aus.
  Modal und Artefakt setzen über jedes Briefing ein nummeriertes Inhaltsverzeichnis mit
  Sprungknöpfen (`addToc`; Knöpfe statt `#`-Links, weil der Hash in der App Deep Links trägt).
  Im market-Blob je Art und Tag ein Eintrag (30 je Art); im
  Artefakt doc_id = Tag (daily), `preview-<Tag>` bzw. `watch-<Tag>`. Deep Link
  `#briefing=preview|watch` öffnet den Reiter.
  **Automatisch (geplante Aufgaben):** ~~„Marktbriefing werktags“ Di–Sa 7:07 Uhr~~ (seit 21.12.2026 ersetzt durch Gretas
  Markttag-Eintrag 14:45 Uhr, siehe „Markttag-Ampel“; der oben beschriebene Ablauf auf „Go“ gilt nur noch für alte Einträge), „Wochenvorschau Montag“ Mo 7:08 Uhr, „Watchlist-Wochenrückblick
  und -ausblick“ So 9:34 Uhr (liest „Discovery Monitor – vollständig.json“, filtert `eye == true`,
  Prognose-Check → Methode anpassen → Ranking).
  Jede überspringt einen Eintrag, der im Artefakt schon steht.
  Nur für die App, ohne Artefakt: „Discovery Scout“ Sa 10:41 Uhr, „Discovery Rankings“ So 11:23 Uhr, „Discovery Rotation Archiv/Watchlist“ So 11:47 Uhr; alle drei lesen „Discovery Rankings.json“ und speichern über `market-briefing.yml`.
  **Tagessieger (`kind: picks`, nur App, seit Nov. 2026):** geplante Aufgabe „Discovery Tagessieger“ Mo–Fr 7:39 Uhr. Liest
  `daily_picks` aus „Discovery Rankings.json“ (technische Vorauswahl, **nur Watchlist**, 15 Titel, höchstens 4 je Sektor:
  `dailyPickPool` in `lib/rankings-filter.js`, Gate SMA50 drüber, RSI 40–78, Bias > −20, ≥ 1 Mrd. USD; Score aus
  `PICK_WEIGHTS`), recherchiert News/Termine und wählt **5 Tagessieger**. Eintrag: `day, trading_day, title, lead,
  picks[{rank,symbol,exchange,name,close,score,setup,catalyst,risk,reason}], pool` (pool = `daily_picks.pool` 1:1, mit
  `factors` je Titel). `push.mjs` hält 260 Einträge dieser Art und lässt andere Blob-Felder stehen. **Treffer-Check und
  Lernschleife** (`lib/daily-picks.js`) laufen im Monitor (`dailyPicksCheck` in `run.mjs`): je Pool-Titel `perf_1d`/
  `perf_5d` gegen `close` nachtragen, `reviewPicks` (Tagessieger vs. übriger Pool, Spearman je Faktor; seit 19.12.2026 zusätzlich `top_score` = je Tag gleich viele Titel nur nach Pool-Score und `ai_vs_score_5d` = Tagessieger minus diese Gruppe, im Treffer-Check als vierte Kachel), `nextMethod`
  zählt Handelstage nach NYSE-Kalender und erkennt Aktiensplits (`splitCheck`: ≥ 30 % nahe einem Split-Verhältnis und
  > 15 Punkte neben TVs bereinigter Performance → TV-Wert `split_adj`, ohne passenden Vergleich fällt der Titel raus `split`),
  passt die Gewichte höchstens alle 5 Handelstage um ±0,02 an (ab 30 Messungen) → market-Blob `picks_method`
  {version, weights, updated_day, history, last_changes}; `daily_picks.review`/`.method` stehen auch in Rankings.json.
  App: Monitor-Reiter „Rankings“, Unterreiter „Tagessieger“ (`components/daily-picks-panel.js`: heute · Treffer-Check · Bestenliste · Verlauf),
  Abzeichen (Lucide-Pokal, `pick-badge`) neben dem Symbol in Watch und „Watch + Archiv“ für die neuesten 5
  (`daily_pick`, nicht-aufzählbar, `loadDailyPicks` in `app.js`). Keine Kauf- oder Verkaufsempfehlung.
  **Ablauf auf „Go“:** „Discovery Monitor.json“ aus Drive lesen, Nachrichten des
  Handelstags recherchieren, Briefing-JSON bauen (`day, title, lead, data_note?,
  indices{benchmarks,sectors}` 1:1 aus dem Monitor, `breadth{advancers,decliners,
  median_chg_1d,median_perf_1w,above_sma200_pct,big_moves}, drivers[{text}],
  top/flop[{symbol,exchange,name,sector,chg_1d,perf_1w,reason}],
  volume[{symbol,exchange,name,rel_vol,chg_1d,earnings?}] (optional, 1:1 aus `movers_volume`: Vielfaches des 10-Tage-Schnitts, nachrichtlich),
  earnings[{date,weekday,symbol,exchange,name,focus}],
  analyst[{symbol,exchange,name,label,dir,firm,rating,target,text}] (optional, auch im Watch-Rückblick),
  technik[{symbol,exchange,name,signal,dir,text}], fazit, sources[{title,url,date}]` —
  je Eintrag genau EIN Symbol), dann (1) ins Artefakt schreiben (ArtifactData `set`) und
  (2) `gh workflow run market-briefing.yml -f payload="$(cat briefing.json)"` →
  `tools/market-briefing/push.mjs` schreibt in den market-Blob (Upsert je Tag;
  `-f delete_day=JJJJ-MM-TT` löscht). Für andere KIs liegt der Prompt als
  „Discovery Monitor – Prompt.md“ im Drive-Ordner.
- **Markttag-Ampel** (seit 21.12.2026, Ziel 4 „Ist heute ein guter Einstiegstag?“; Logik `ui/lib/market-day.js` rein, I/O
  `tools/market-day/run.mjs`, Workflow `market-day.yml` werktags 12:45 und 13:45 UTC, gerechnet wird nur bei New York 8:15–9:25,
  einmal je NYSE-Handelstag): regelbasiert, **ohne KI**, nur aus eigenen Daten — Watchlist + Archiv (TV-Daten holt der Lauf seit
  24.12.2026 selbst frisch, also US-Vortagesschluss; der Bucket-Refresh startet bei GitHub oft erst danach oder mitten im US-Handel), S&P 500 / Nasdaq 100 über SMA20/50/200, VIX, US-Futures ES/NQ (TV-Scanner Markt `futures`, über die
  scrape-proxy) und Momentum-Einstieg der Watchlist. Bausteine (`MD_PARTS`): Indextrend 30 · Marktbreite 25 (Anteil über SMA50,
  Gewinner/Verlierer) · Volatilität 15 · Vorbörse 15 · Volumen 5 (Anteil Gewinner unter V/Ø30d > 100 %) · Einstiege 10 (ME
  stark/gut); fehlende Bausteine werden herausgerechnet, unter 50 von 100 Punkten keine Ampel. Grün ≥ 65 „Einstiegstag“ · gelb ≥ 45
  „selektiv“ · rot „abwarten“; Deckel VIX ≥ 30 → rot, beide Indizes unter SMA200 → höchstens gelb.
  **Ampel v2** (seit 21.12.2026 nach kritischer Prüfung, Datenabruf gemeinsam für Lauf und Live in `ui/lib/market-day-data.js`):
  Gewichte Indextrend 30 · Marktbreite 30 · Volatilität 15 · Vorbörse/Indextag 10 · Volumen 5 · Einstiege 10. Indextrend je Index
  graduell (Abstand SMA200 −3 % → 0, +5 % → voll, dazu über SMA50/SMA20 und SMA50-Steigung über 20 Tage aus Yahoo ^GSPC/^NDX, weil der
  Scanner keine zurückliegenden SMA liefert). Marktbreite und Volumen aus dem **ganzen US-Markt** (Scanner `america`, Aktien ab 2 Mrd. USD,
  Hauptlisting, ein Abruf, `fetchMarketRows`/`marketBreadthOf`); die Breite des eigenen Bestands bleibt in `breadth` als Ersatz und für
  Rückenwind/Gegenwind. Volumen = Anteil der volumengewichteten Bewegung nach oben (relatives Volumen × Kursbewegung, live auf den Tag
  hochgerechnet). Einstiege als Anteil der Watchlist (12 % → voll). VIX-Halbierung nur bei Sprung ≥ 10 % und VIX ≥ 18 oder ≥ +2 Punkten.
  Fehlen ≥ 15 Punkte, höchstens gelb (`quality`, Karte zeigt „Daten x %“). `trend` = Score gegen 5 und 20 Handelstage zuvor (Karte
  „5 T ±n · 20 T ±n“). Gewichte und Schwellen sind Ausgangshypothesen, die Festlegung folgt nach Teil-Backtest und Messung (AP6). Dazu `reasons` (drei Zeilen aus den
  Bausteinen), Earnings ★/Auge ≤ 5 Tage, beste Sektoren des Vortags, ME-Titel stark/gut und `check` (Vortages-Ampel gegen den S&P 500:
  grün ≥ 0 %, rot ≤ 0 %, gelb ±1 %) samt `hit_rate`. Speicher: market-Blob `market_day.days` (30, neueste zuerst; der Lauf liest
  frisch und ersetzt nur dieses Feld). Von Hand: `force` (Fenster ignorieren), `dry` (nur Log). Schwellen in `MD`. Dazu `movers`
  (Top/Flop des Vortags ab 1 Mrd.), `setups_total` und je ME-Titel `crv`. Keine Kauf- oder Verkaufsempfehlung.
  **Reiter** (seit 23.12.2026, Mira): „Heute“ · „Woche“ · „Watch“ (vorher „Watchlist“, lief am Handy in „Scout“) · „Scout“ · „Team“, Breite nach Inhalt. **App: Briefing › „Heute“** (seit 21.12.2026, ersetzt den Reiter „Tag“; `renderToday` in `market-briefing-modal.js`, CSS `.mt-*`):
  je Tag (`todayDays`: Vereinigung aus `market_day.days` und Gretas `kind: daily`) Ampel-Karte (Punkt, Urteil, Punkte, Uhrzeit,
  Vortag ✓/✗ und Trefferquote, Gründe, Gretas lead), sechs Bausteine als Balken, „Heute im Blick“ (Gretas `agenda` + Earnings
  ★/Auge ≤ 5 T, höchstens 6), Einstiegskandidaten (ME stark/gut mit Sub-Sektor und Thesen-Pfeil aus `deskBadge`, CRV, Earnings-Punkt),
  **Tagessieger** (seit 22.12.2026, `picksBlock`: Eintrag `kind: picks` desselben Tages aus dem market-Blob, je Titel Rang · Symbol · Setup · Score, darunter die Begründung zweizeilig, Auslöser/Risiko im Tooltip; `todayDays` hängt ihn als `picks` an den Tag), Rückenwind/Gegenwind (Sektoren des Vortags mit Thesen-Pfeil; seit 21.12.2026 aus dem ganzen US-Markt ab 2 Mrd. USD, börsenwertgewichtete Tagesveränderung je Sektor ab 10 Titeln, Einzelwerte ±15 % gekappt — `sectorWind` über dieselbe Scanner-Abfrage `fetchMarketRows`, `MARKET_COLS` um `sector` und `market_cap_basic` ergänzt, kein Zusatzabruf; eigener Bestand nur als Ersatz, `breadth.sector_src`), „News mit Bezug“ (Gretas `news`: `tag` = These oder `symbol`) und
  zugeklappt „Gestern in Kürze“ (alte Tagesbriefings mit ihrem Inhalt, neue Tage aus Indizes/Breite/`movers` der Ampel). Ohne
  Inhaltsverzeichnis. Die App lädt den market-Blob über `loadMarket` (ganzer Blob) und reicht `getDesk` (Sektor-Desk) durch.
  **Ampelpunkt** am Briefing-Knopf der unteren Leiste (`setBriefingDot` in `app.js`, `.nav-ampel`), nur für die Ampel von heute.
  **Live-Ampel** (seit 21.12.2026, `ui/lib/market-day-live.js`, nur im Browser, keine Netlify-Function, nichts gespeichert): Solange
  Briefing › Heute den heutigen Tag zeigt und der US-Handel läuft (`usSession`: NYSE-Handelstag, 9:30 Uhr bis `nyseCloseMinutes` New York),
  rechnet `computeLiveDay` dieselbe Ampel neu (`marketDay` mit `session: true`): Indizes/VIX und die Tageswerte von Watchlist + Archiv frisch
  aus dem TV-Scanner (ein Abruf für Indizes plus einer je Markt, je 400 Titel), ME-Titel wie in der Tabelle (`momentumEntry`). Statt
  „Vorbörse“ zählt „Indextag“ (Mittel S&P 500/Nasdaq 100: −1 % → 0, +0,5 % → voll, `MD.session`); die Farbe wechselt erst `MD.hyst` = 3 Punkte
  hinter der Schwelle (`lightOf(score, prev)`). Takt: Modal prüft jede Minute, rechnet höchstens alle 15 min (`LIVE_EVERY_MS`), nur bei
  sichtbarem Fenster; ⟳ rechnet sofort. Anzeige siehe „Drei Ampeln“;
  Bausteinbalken (seit 23.12.2026 kein eigener Abschnitt mehr, sondern zugeklappt als „Wie gerechnet?“ unten in der Ampel-Karte, `.mt-calc`, Zustand `CALC_OPEN`; die Marktdaten-Kacheln zeigen dieselben Bausteine farbig) zeigen den Live-Stand mit Marke für den Morgenwert (`.mt-part__mark`), Rückenwind/Gegenwind dann „heute (live)“, dazu
  „Live-Schlagzeilen“ zu S&P 500, Nasdaq 100 und DAX (`loadLiveIndexNews` in `app.js`, Feed wie Markets › News, 30 min Cache, ohne KI). Die
  gemessene Ampel (Trefferquote) bleibt die von 14:45 Uhr.
  **Vorläufige Ampel** (seit 22.12.2026, `usSession().phase`: `pre` ab 6:00 Berlin bis zur Eröffnung · `live` · `post` Schlussstand, automatisch nur
  einmal; nur an NYSE-Handelstagen): Briefing › Heute zeigt den heutigen Tag auch ohne Ampel von 14:45 (`todayDays(…, today)`), Stand
  „vorläufig“ mit ⟳. Grundlage sind dieselben 100 Punkte (Trend, Breite, Volumen vom letzten US-Schluss, Futures und VIX aktuell, Einstiege aus dem
  gespeicherten Stand). Nichts wird gespeichert, die gemessene Ampel und ihre Trefferquote bleiben unverändert.
  **Drei Ampeln** (seit 22.12.2026 abends): Leiste `phaseStrip` (`.mt-segs`) **Asien/Europa | US-Vorbörse | US-Börse**, die massgebliche umrandet;
  darunter gross nur diese (`ampelCard`): vor der Eröffnung die gemessene, sonst die vorläufige; ab der Eröffnung die der US-Börse mit Abstand zur
  Vorbörse. Vergangene Tage zeigen die gemessene ohne Leiste. **Asien/Europa** ist eine eigene Ampel (`abroadOf` → `res.abroad`, in allen Phasen, ein
  Abruf mehr) aus `ui/lib/market-world.js`: Asien 8 (Nikkei 225, KOSPI) · Europa 12 (DAX, Euro Stoxx 50) · DAX-News 5 (`newsMood`: Wortregel über bis zu
  6 DAX-Schlagzeilen von heute, ohne KI, ab 2 Meldungen), auf 0–100 normiert, gleiche Schwellen; sie zählt **nicht** zur US-Ampel (vorher flossen die
  Bausteine in die vorläufige ein). Ein Index zählt nur mit Kurs von heute (`time_business_day`), sonst blass mit Datum (`worldBlock`). Gewichte ungemessen.
  **US-Marktdaten** (`dataBlock`, `.mt-data`): acht Kacheln mit den Eingaben der Rechnung (S&P 500/Nasdaq 100 bzw. Futures · VIX · Trend = mittlerer Abstand zur
  SMA200 · Gewinner · Breite über SMA50 · Volumen aufwärts · Einstiege); Farbe = Beitrag zur Ampel, bei den Indizes das Vorzeichen.
  **Kacheln** (seit 22.12.2026): Indizes, VIX, Futures und Weltmärkte sind Links in den TradingView-Chart (`tileLink`, Extern-Symbol, Ticker aus
  `MD_TICKERS`/`WORLD`). Die übrigen springen in die App (`data-mt-go` → `goFromBriefing` in `app.js`): Trend → Monitor-Karte Trend (ungefiltert; aus
  Inbox/Export wechselt die App nach „Watch + Archiv“) · Gewinner → Markets › Markt, Quelle Markt · Breite/Volumen/Einstiege → eigene Titel in der Tabelle
  (`res.own` aus `computeLiveDay`: über SMA50 · 20 im Plus mit höchstem rel. Volumen · ME stark/gut). Das Briefing wartet solange im Hintergrund
  (`parkModal`) und kommt nach dem Schliessen zurück.
  **Reihenfolge ab der Eröffnung** (`renderToday`): Ampel · US-Marktdaten · Rückenwind/Gegenwind (live) · Markt-Schlagzeilen · Asien/Europa und Punkte
  (nach Europas Schluss getauscht), dann „Fester Tagesstand“ (`.mt-split`): Termine · Einstiegskandidaten (ohne Live-Kurse) · Tagessieger · „Zu deinen
  Titeln und Thesen“ (Gretas `news`, Uhrzeit = `saved_at`) · Gestern in Kürze. Ab der Eröffnung ersetzt die **Live-Zusammenfassung**
  (`ui/lib/market-summary.js`, `liveSummary`, Regeln ohne KI) Gretas `lead` und die Gründe; ohne Live-Daten bleiben die Gründe der gemessenen Ampel.
  **AP6 · Erfolgsmessung** (seit 21.12.2026, Jonas): **Teil-Backtest** `tools/backtest/ampel.mjs` (Trend + VIX mit `marketDay`,
  Yahoo, 5/9 Jahre, Ergebnis `docs/AMPEL_BACKTEST.md`: kein Renditesignal, aber Risikofilter). **Signal-Journal** `ui/lib/signal-journal.js`
  im Monitor-Lauf (`signalJournal` in `tools/monitor-report/run.mjs`, nur bei `price_timing.ok`): je Handelstag Morgen-Ampel aus
  `market_day.days` (Basis Vortagesschluss S&P 500) und ME-Stufen der Watchlist zum Schluss (`momentumEntry`, Kontext wie die App) mit
  Schlusskursen; nachgemessen nach 1/5/21/63 NYSE-Handelstagen (`journalMeasure`, erster Lauf nach Fälligkeit) gegen S&P 500 und übrige
  Watchlist. Journal im monitor-Blob (`journal`, 90 Einträge, `saveState` reicht es durch), Auswertung `journalSummary` im market-Blob
  `signal_measure` (zusammen mit `desk_review` geschrieben). Noch keine Anzeige in der App.
  **Greta** stösst seit 22.12.2026 um 8:45 Uhr New York (meist 14:45 Berlin) zuerst `market-day.yml` an (`dry=false`, ohne `force`; der GitHub-Zeitplan startete bis zu 8 h zu spät und
  damit ausserhalb des Rechenfensters, er bleibt nur Reserve) und ergänzt dann (geplante Aufgabe „Greta · Markttag: Termine und News“, vorher „Marktbriefing werktags“
  7:07) einen Eintrag `kind: daily` mit `title, lead, agenda[{time|date, text, symbol?, exchange?}], news[{tag|symbol+exchange,
  headline, date (Erscheinungstag JJJJ-MM-TT), source, url}], sources` – kein Rückblick mehr, das Artefakt „Marktbriefing“ bekommt keine Tagesbriefings mehr. Sie stösst
  den Monitor-Bericht an, wenn seit gestern 20 Uhr kein erfolgreicher Lauf da ist.
- **Themen-Signal** (seit 23.12.2026, Viktor/Jonas/Greta; `tools/theme-signal/`, Workflow `theme-signal.yml` freitags früh, Reserve samstags; Methode und
  Rückblick in `docs/THEMEN_SIGNAL.md`): misst wöchentlich je Thema aus Business Focus (216 Schlüssel) Kurs und Geschäft eines Titelkorbs gegen den Markt
  (USA + Europa ab 1 Mrd. USD, TV-Scanner direkt). Zeichen `up` · `down` · `biz` (Kurs schwach, Geschäft stark) · `px` (umgekehrt) · `flat`, dazu Stabilität
  aus 400 Stichproben. Körbe: ETF-Bestände (`ETFS` in `sources.mjs`, iShares-CSV und State-Street-XLSX, bei Ausfall gilt der letzte Bestand 60 Tage) voll,
  Textsuche halb; Themen je Titel aus `company_profile` der eigenen Titel, sonst `focus-base.json` (neu erzeugen mit `build-focus-base.mjs`, etwa alle drei
  Monate oder nach Änderungen am Themenkatalog). Stand im monitor-Blob, Feld `themes` {current, journal, summary, last, etf}; der Monitor-Lauf reicht es in
  `saveState` durch (**nicht entfernen, sonst ist das Journal weg**) und schreibt Gretas Prüfliste als `sector_desk.theme_check` in „Discovery Rankings.json“.
  **Nicht im Score**, bis das Journal nach 63 Handelstagen einen Nutzen zeigt.
  **App: Themen-Radar** (seit 23.12.2026 abends, `ui/components/theme-radar.js`): zugeklappte Karte in Monitor › Sektor-Map über dem Sektor-Outlook, Listen
  Prüfliste · Rückenwind · Gegenwind, nur stabile Themen; ab 3 Themen desselben Sub-Sektors eine Sammelzeile (Median); „These“ springt zum Sub-Sektor. Quelle ist
  der market-Blob, Feld `theme_signal` (`appBlock` in `lib.mjs`, ~6 KB), den der Wochenlauf schreibt; ein Lauf mit zu kleinem Abstand holt einen fehlenden Block nach. Lokal: `NO_STORAGE=1 STATE_FILE=/tmp/s.json FORCE=1 node tools/theme-signal/run.mjs`.
- **Live-Dynamik** (seit 23.12.2026, Viktor/Mira; `ui/lib/live-dynamics.js`, nur im Browser, nichts gespeichert): zwei Werte je Aktie aus dem
  TV-Scanner — `dist` = (Kurs − `VWAP|5`) ÷ `ATR` und `rel` = `relative_volume_intraday|5` ÷ Median des Marktes am selben Tag (US: 1.500 größte
  Hauptlistings, sonst je Börse die 200 größten; 1 = Markt normal). **`VWAP` ohne Zeitraum ist nur (H+T+S)/3**, nie verwenden; LS-Kurse nicht mit dem
  15 min verzögerten VWAP verrechnen. Schwellen `DYN` (auffällig 1,5× · neutral ±0,05 · klar ±0,2 ATR) stammen von einem ruhigen Tag (22.12.2026),
  Nachprüfung durch Jonas offen. Gültigkeit `ttlMs`: im Handel 15 min, sonst 2 h, am Wochenende die Sitzung; je Markt ein Abruf je 400 Titel plus einer
  für den Median. Bewusst **nicht** im ME verrechnet.
  **Spalte „Dyn“** (`dyn`, `dynCell`; Live-Layout nach LSΔ, Standard aus): Pfeil = Lage zum VWAP, Balken = Volumen; Sortierung `dynSort` = Richtung ×
  Volumen. Lädt über `scheduleDyn` nur, solange sie sichtbar ist. Spalten mit `after` in `STD_COLUMNS` setzt `resolveLayout` auch in gespeicherten
  Layouts hinter die genannte Spalte statt ans Ende.
  **Dynamik** (`components/dynamics-bands.js`, Fassung 3 seit 26.12.2026, Vorgabe David; Karte und Fahrplan sind entfallen): ein Punkteband je Gruppe (Punkt = Titel nach
  Tagesveränderung, Strich = einfacher Durchschnitt, blasser Strich = voriger Stand desselben Tages, beschriftet = Ausreisser), Umschalter **Sektoren | Themen** (gemerkt in
  `discovery_dyn_mode`). Gruppen in `lib/dyn-groups.js`: 12 Sektorzeilen (kleine TV-Sektoren zusammengelegt, Rüstung und Immobilien einzeln, darunter Sub-Sektoren ab 5 Titeln) und
  20 Themenfelder als Bündel der Business-Focus-Schlüssel (`THEME_FIELDS`; neues Thema dort einsortieren). Schwellen `DG`, nicht im Rückblick geprüft.
  **LS-Kurse (seit 28.12.2026, Vorgabe David; geht den Kursangaben darunter vor):** Die Bänder samt Ausreissern rechnen mit Lang & Schwarz (`lib/ls-dynamics.js`, `loadDynamicsLs` in `app.js`), Tagesveränderung
  gegen den LS-Vortag in EUR. Netlify-Funktion `ls-quotes.js` holt bis 60 Titel je Aufruf (30 parallel; Eingabe LS-ID oder ISIN), die App lädt Pakete zu 48: erst eines allein mit den wichtigsten Titeln je
  Zeile, dann drei gleichzeitig, jedes zeichnet neu (gemessen: 530 Titel in rund 6 s, erstes Bild nach 1–2 s). Unabhängig vom Live-Schalter, automatisch höchstens alle 15 min und nur, wenn seitdem gehandelt
  wurde (`isStale`). Letzter Stand je Gerät in localStorage `discovery_dyn_ls`, dient auch als blasser Vergleichsstrich (≥ 45 min früher). Kurse gehen zusätzlich in `c.ls_quote` im Speicher, nicht in die Blobs.
  „Trends jetzt“ braucht Volumen und bleibt beim TradingView-Stand; den zeigen auch die Bänder, wenn LS nichts liefert. ⟳ lädt beides.
  **Zeitstände:** STATE-Blob `dynamics` {stands}, seit 26.12.2026 mit Tagesveränderung (`chg`), Handelstag, `slot`. Automatisch **15 und 20 Uhr Berlin**: Netlify-Funktion
  `dynamics-cron.js` → `repository_dispatch` → `dynamics.yml` (GitHub-Zeitplan nur Reserve, das Skript prüft Fenster `slotOf` und Dubletten `slotDone` selbst; verspätete Läufe tragen
  ihre echte Uhrzeit). Die App zeigt den jüngsten Stand und holt Kurse nur über ⟳ (`loadDynamicsStand`). **Vor der US-Eröffnung** gilt für US-Titel `premarket_change` von heute
  (`pre`, `preMarketDay`), sonst stünde um 15 Uhr der Vortag; Titel mit älterem Handelstag fallen weg (`currentOnly`). „Trends jetzt“ nutzt denselben Stand (`trendsOf`), vorbörsliche
  Titel zählen dort mit Volumen 1. Test `node tools/dynamics/test.mjs`. Reine Anzeige, zählt nicht in Score oder Rotation.
- **Marktüberblick** (seit 28.12.2026, Vorgabe David; `lib/market-bullets.js` rein, Test `tools/market-bullets/test.mjs`): **in der Ampel-Karte** (`overviewHtml`, keine eigene Karte; nur bei pausierter
  Ampel `overviewCard`) je Region USA, Europa, Asien ein Fazit und zwei Stichpunkte: **Themen** (mehrere, mit Komma, neue ohne Kennzeichen; Ländernamen deutsch und je Land einmal, `mergeThemes`) und **Technik** (Kurse, Futures, Breite, Volumen, Jahreshoch, SMA200).
  Ohne KI, lädt **nur auf Knopfdruck** (⟳ der Ampel bzw. „Marktüberblick erstellen“, rund 15 Proxy-Runden, `loadMarketBullets` in `app.js`), letzter Stand in localStorage `discovery_market_bullets`.
  Er ersetzt am jüngsten Tag Gründe, Live-Zusammenfassung und Gretas Lead (dieser steht unter „Mehr zur Ampel“); eine Begrenzung der Ampel steht als Satz darüber.
  „Deckel: …“ zeigt die App nie roh: `plainCap`/`plainReason` übersetzen auch gespeicherte ältere Tage; `reasonsOf` und die Rechnung sind unverändert.
  **Themen** `lib/news-themes.js`: bekannte per Wortliste `KNOWN` (je Region ab 2 Meldungen), neue per Häufung gegen die ältere Strecke derselben Feeds (`NTH`: 24 h, ab 3 verschiedene
  Meldungen, 2 Quellen, 4-fach). Rückblick: `tools/market-bullets/screen.mjs <Ordner> [--drop=chips,trade]`.
  **Wöchentliche Pflege** (Vorgabe David): Der Monitor-Lauf schreibt `news_theme_check` in „Discovery Rankings.json“ (`tools/market-bullets/weekly.mjs`: Kandidaten der letzten 7 Tage, Treffer
  der gepflegten Themen, Meldungen ohne Thema). Greta gibt sonntags im Eintrag `kind: hypo` die ganze Liste `news_themes` zurück, `push.mjs` prüft sie (`validateThemes`: höchstens 20, jedes Wort
  mindestens 4 Zeichen, jedes Thema trifft eine Beispiel-Schlagzeile). Die App nimmt die jüngste Liste (`customThemes`) vor `KNOWN`, ohne neue Veröffentlichung.
- **Zeitplan der Regionen, Indexzeile, neue Themen fett** (seit 30.12.2026, Vorgabe David; geht der Beschreibung darüber vor; Test `node tools/market-bullets/schedule.test.mjs`): Direkt unter der Ampel steht immer eine
  Indexzeile (`indexStrip`, auch bei zugeklapptem Überblick und pausierter Ampel): ein Abruf (`fetchBulletQuotes`), höchstens alle 15 min und bei jedem Wechsel im Zeitplan. Welche Kurse und in welcher Reihenfolge die
  Regionen stehen, sagt `regionPlan` (`lib/market-schedule.js`); offen ist nur die oberste Region, von Hand Geöffnetes gilt bis zum nächsten Wechsel (`REG_OPEN`). Blass = Börse zu. In `market-open.js` endet Asien
  seitdem mit Hongkong, Xetra schließt am letzten Handelstag des Jahres um 14:00 (`xetraCloseMinutes`).
  **Fett** ist nur ein neues Thema: heute oder am vorigen Handelstag aufgetaucht, in den fünf Handelstagen davor unter zwei Meldungen (`isNewTheme`). **Gretas Texte** je Region stehen im Eintrag `kind: daily`, Feld
  `regions` (`lib/region-notes.js`: Lage, Trendthema, Folge, `neu`), gelten nur am Tag des Eintrags und ersetzen dort die Zeile „Themen“; `push.mjs` prüft sie und nimmt alte Begriffe aus der Fettung (`pruneNew`).
  Aufgabentext: `docs/GRETA_REGIONEN.md`.
  **News-Liste** (seit 30.12.2026, geht älteren Angaben zu `loadLiveIndexNews` vor): lädt die ersten zwei Regionen im Zeitplan (`NEWS_FEEDS`: S&P 500, Nasdaq | DAX | Nikkei, KOSPI, Hang Seng, Shanghai), bis zu fünf
  Meldungen der ersten, dann die der zweiten, zusammen acht (`newsBySchedule`); wechselt der Zeitplan, lädt sie neu. Themen-Feeds zusätzlich KOSPI deutsch und Shanghai englisch; Taiwan hat keinen Feed, Indien ist bewusst nicht dabei.
- **Marktüberblick, Stichpunkt „Heute“** (seit 30.12.2026, Vorgabe David; geht den Beschreibungen darüber vor; `lib/day-lines.js` rein, Test `node tools/market-bullets/day-lines.test.mjs`): je Region oben die Botschaften des Tages
  als kurze Zeilen mit Uhrzeit, ohne Link. Je Tagesabschnitt der Börse (`SLOTS`, Ortszeit) eine deutsche Meldung von Reuters oder dpa-AFX, dazu höchstens zwei englische ab zwei Quellen zum selben Thema oder Ereignis (`EVENTS`),
  übersetzt in `loadMarketBullets`. Zeilen bleiben bis zum nächsten Handelstag der Region; hat der erst eine Zeile, steht die letzte des Vortags darüber. Aus den Feeds gerechnet, nichts gespeichert. Neues Ereignis: Zeile in
  `EVENTS`. „Themen“ steht jetzt immer da, Gretas Trendthema und Folge kommen dazu, ihre Lage steht unter „Mehr zur Ampel“ (`gretaPlace`).
- **Marktregime** (seit 26.12.2026, Vorgabe David; `lib/market-trend.js` rein, Abruf `fetchTrends` in `market-day-data.js`: ein Yahoo-`spark`-Abruf für sieben Indizes, 3 h je Gerät):
  Briefing › Heute, zugeklappt drei Felder USA · Europa · Asien, offen je Index Linie gegen SMA200, Regime (Bulle/Bär/seitwärts wie `trend200.js`) und Trend-Ampel (`lightAt` mit
  Schwelle 0,4 % statt 0,8 %). `turn` = die Ampel zeigt gegen das Regime. **Markttag-Ampel:** Drehen S&P 500 und Nasdaq 100 beide nach unten, höchstens gelb (`turnCap`), im Lauf wie live;
  nach oben hebt nichts an. Rückblick `node tools/backtest/market-trend.mjs`: Risikohinweis, kein Renditesignal.
- **Panel „Marktlage“ entfallen** (28.12.2026, David; geht allen älteren Beschreibungen vor): keine Kurskacheln und kein eigener Kursabruf (`QUOTES`, `loadMarketQuotes`) mehr. Reihenfolge im Reiter Ampel:
  Ampel samt Marktüberblick · **News** (`newsFold`, zugeklappt) · Marktregime · Rückenwind/Gegenwind · Tagesbewegung. Der **VIX-Balken** steht unter „Mehr zur Ampel“ und ersetzt dort die VIX-Kachel.
  Darunter seit 28.12.2026 der **Volumen-Balken** (`volBar`, ersetzt die Kachel; Wert `vol_up_pct`, Mitte 45–55 % nur Anzeige, Ampel-Schwellen unverändert `MD.volUp`) mit i-Knopf auf den
  Glossar-Eintrag `marktvolumen` (`onGlossary`). Der **Marktüberblick** ist einklappbar (`data-mt-ov`), ausgeliefert offen, Zustand je Gerät in localStorage `discovery_mt_overview`.
- **Briefing › Heute, Aufbau** (seit 25.12.2026, geht älteren Beschreibungen vor): Ampel kompakt mit „Mehr zur Ampel“ · **Marktlage** zugeklappt (`marketBlock`:
  eine Zeile mit farbigem Feld je Kurs), offen zwei Reihen zu vier Kursen (S&P 500, Nasdaq, S&P-/NQ-Future | DAX, Stoxx 50, Nikkei, KOSPI; blass = nicht vom
  aktuellen Tag), VIX als Balken, darunter die News · **Marktregime** zugeklappt (`trendBlock`) · **Rückenwind/Gegenwind** zugeklappt (`windBlock`) · **Trends jetzt** als eigener Abschnitt vor der Dynamik (Trend antippen =
  Haupttabelle) · „Termine, Kandidaten und mehr“. **Datum überall Pflicht:** Abschnitt, Kurs (`day` aus
  `time_business_day`), Meldung (`n.date`, sonst Tag des Eintrags) und These. Offene Abschnitte merkt `FOLDS` für die Sitzung.
  **News und Datum (seit 26.12.2026):** Die Markt-Schlagzeilen laden eigenständig (`runNews`, Zustand `NEWS`), nicht mehr nur mit der Live-Ampel, also auch am
  Wochenende und an Feiertagen: höchstens alle 15 min, ⟳ lädt am 30-min-Zwischenspeicher vorbei (`loadLiveIndexNews({force})`, die jüngsten 8 der letzten
  3 Tage statt „heute nach UTC“). Kopf „News · geladen …“. Liegt der jüngste Eintrag vor heute, nennt die Datumszeile den heutigen Tag und dahinter den Stand.
- **Detail-Sheet › Entry, ein Urteil** (seit 30.12.2026, Vorgabe David; Schlüssel bleibt `trade`; geht allen älteren Beschreibungen von Entry/„Trade“, Reiter-Score und Kandidaten vor): Die Handelsregel führt, nichts
  anderes im Reiter fällt ein eigenes Urteil. Karte: Urteil · Einstiegsbereich · Satz · Zeile „Titel“ mit Score · Kriterien. **Einstiegsbereich** = `range` {lo, hi, empty} aus `tradeRule` (nur go/maybe/early): dieselben Schwellen als Preis
  (oben Wochengrenze, unten SMA200 bzw. 3M-Mitte), kein neues Signal. **Ring** = `met`/5 der Bedingungen (`dots`), Farbe vom Urteil; Karte und Spalte „Regel“ zeigen dieselben fünf Punkte. Das Urteil gilt für den TV-Schluss; weicht der
  LS-Kurs ab, sagt das ein Hinweis (`entryRange().live`), kein zweites Urteil. Chart `components/entry-chart.js`: ein grüner Bereich, Unterstützung/Widerstand (`chartRange`, samt Alarm) neutral grau. Kacheln: Stopp −15 % (ab Kurs, sonst
  ab Obergrenze) · Größe · Luft. **Entfallen:** Kauf-/Verkaufszonen (`lib/entry-zones.js` gelöscht), ME, CRV, Order-Marken, Swing-Zonen; „Score, ME und TW“ steht im Reiter Trend unter „Rücksetzer (ME)“. Ansicht „Score“: Regel statt ME (ME bleibt im
  Spalten-Editor wählbar). **Monitor › Rankings › Kandidaten** = `ruleSetups` in `app.js` (günstig/möglich, dann Score); `watchSetups` (ME) nur noch für die Markttag-Ampel. Ranking-Matrix und Live-Liste „Einstieg“ nutzen weiter den ME.
- **Kaufzone** (seit 30.12.2026, Vorgabe David; geht dem „Einstiegsbereich“ im Absatz darüber vor; `lib/buy-zone.js` rein, Test `node tools/buy-zone/test.mjs`): Der grüne Bereich im Reiter Entry ist nicht mehr die umgerechnete Regelgrenze (war
  oft 20–40 % breit), sondern ein schmales Band, in dem sich Unterstützungen aus sechs Methoden treffen: Wendepunkte · steigende SMAs · Volumenprofil · Anchored VWAP · üblicher Rücksetzer des Titels · Fibonacci. Höchstens 0,9 ATR und 5 % breit,
  höchstens 4,5 ATR bzw. 18 % unter dem Kurs, Schwellen in `BZ` (gesetzt, nicht im Rückblick geprüft). Die Handelsregel führt weiter: `range` aus `tradeRule` ist nur noch die Grenze, in der die Zone liegen darf (`limit`); wait/mid/mom → graue
  „vorgemerkte Zone“, Messer und kein Trend → keine. `entryZone` in `candidate-detail.js` rechnet in die Anzeige-Währung, Herleitung (`zoneWhy`) unter dem Chart, Glossar-Eintrag `kaufzone`. Braucht Tageskerzen, deshalb nur im Detail-Sheet, keine
  Tabellenspalte. Die Kachel „Frühe Drehung“ in Monitor › Umbrüche samt Messung ist am selben Tag wieder entfernt worden (David: trägt nicht).
- **Chartformationen** (seit 30.12.2026, Vorgabe David nach einem Trendfolge-Buch; `lib/chart-patterns.js` rein, Anzeige `components/pattern-chart.js` + `patternAcc` in `candidate-detail.js`, Test `node tools/chart-patterns/test.mjs`):
  Reiter Entry, Zeile „Chartformation“: Trendkanal, Dreieck (symmetrisch/auf-/absteigend), Keil, Flagge, Wimpel, V, Tasse (mit Henkel), Rounding Bottom aus den 180 Tageskerzen, höchstens zwei je Titel. Je Formation Kauf-/Verkaufsmarke,
  rechnerisches Ziel, Bestätigung oder Umkehr gegen die Lage zur SMA200, Fehlausbruch. Schwellen `CP`, gesetzt, nicht im Rückblick geprüft. Reine Anzeige; nur die untere Linie eines steigenden oder waagerechten Kanals
  (`channelFloor`) zählt als siebte Methode `chan` in der Kaufzone (geht „sechs Methoden“ darüber vor; „Trendlinien“ heißt dort jetzt „Durchschnitte“).
- **Trendstärke, Quote, Trendbreite** (seit 30.12.2026, Vorgabe David; `lib/trend-strength.js`): fünf Phasen nach Abstand zur SMA200 mit der Investitionsquote aus dem Buch (Reiter Trend `phaseAcc`, je Leitindex im Marktüberblick) und
  Index gegen Anteil der mitlaufenden Aktien (Konvergenz/Divergenz, nur USA und Europa; ersetzt „x % der Aktien darüber“ unter Technik). Reine Anzeige, die Quote ist keine Empfehlung.
- **Formation und Trendbreite sichtbar** (seit 31.12.2026, Vorgabe David; geht den Ortsangaben in den zwei Punkten darüber vor; `lib/pattern-overlay.js` rein, Test `node tools/chart-patterns/overlay.test.mjs`): Die maßgebliche
  Formation (`best`) liegt dünn in Akzentfarbe mit Namen in der Grafik der aufgeklappten Karte, im Entry-Chart und im 1J-Chart; sie dehnt nie die Preisachse. Im 1J-Chart (auch Vollbild) eigene Farbe `--form`, weil die SMAs blau sind, mit Fläche und Namen über `components/formation-primitive.js`. Knopf „Form.“ in der Zoom-Zeile des 1J-Charts schaltet alle drei
  (`discovery_chart_form`, je Gerät). In der Karte folgt der Umrechnungsfaktor dem gemessenen Verhältnis LS zu Kerzen (`cardFormation`), weil sich der Wechselkurs über die Strecke verschiebt. Spalte **„Formation“** (`formation`, hinter
  „Setup“, in Standard sichtbar, in Live wählbar, nicht in Karten): sortiert frische Ausbrüche nach oben zuerst, Spaltenfilter nach Formationsart; ohne aktuelle Kerzen „—“. **Ampel:** Trendbreite und Trendstärke je Region stehen immer
  sichtbar unter der Indexzeile (`strengthBlock`), nicht mehr im Marktüberblick; Quelle Marktregime und Marktlage, ohne Knopfdruck.
- **Formationen-Nachtlauf** (seit 31.12.2026, Vorgabe David; `tools/formations/run.mjs`, `formations.yml` werktags 22:52 UTC, Test `node tools/formations/test.mjs`): holt je Titel aus Watchlist und Archiv zwei Jahre Tageskerzen
  (Yahoo direkt, ersatzweise Proxy, US-Titel zuletzt TwelveData, höchstens 60 je Lauf), schreibt die volle Analyse in den Blob `bars` und an den Titel `formation` (`lib/formation-store.js`) samt `line`. Liste, Filter, Karte und Signal lesen
  `formationOf(c)`: jüngere Quelle gewinnt, bei gleichem Tag die Kerzen. Räumt Kerzen gelöschter Titel auf. Andere Rechnung in `chart-patterns.js`: `FO_VERSION` hochzählen.
- **GD-Kreuzung als Alarm** (`ma_cross`, seit 30.12.2026): Alert-Fenster, Gruppe „GD-Kreuzungen“. `from` = Seite bei der Anlage, feuert beim Wechsel (Kurs erst ab `MA_BAND` 1 % jenseits). Rechnet mit `q.sma20/50/200`; die älteren
  `ma20/50/200_below` rechnen seit 31.12.2026 auch auf dem Server mit SMA. `status-logic.js` in `ui/lib` und `netlify-backend` gleich halten. Push seit 31.12.2026 aktiv (`MA_CROSS_PUSH`). SMA-Werte frischt nur Bucket-Refresh, Rotation und die App auf, der Kurs kommt alle 20 min.
- **Börsenfeiertage im Monitor-Bericht** (seit 26.12.2026): `tv_data.bar_day` (Scanner-Spalte 151 `time_business_day`, Handelstag des letzten Kurses). Liegt er vor
  dem Handelstag, war die Heimatbörse zu: `chg_1d` zählt als 0, der Titel fehlt unter den Tages- und Volumen-Movers (`closed` in `buildReport`), `breadth.exchange_closed`
  zählt sie, `stocks[].exchange_closed` markiert sie. Anlass: 24.12.2026, 89 Europa-Titel trugen die Bewegung vom 23.12. doppelt.
- **Index-Auflösung** (`tv-indices.js`, seit 26.12.2026): Alt-Präfix-Treffer der Art fund/stock/dr zählen für Index-Einträge nicht (`NOT_INDEX`, Spalte `type`); am
  Xetra-Feiertag traf NASDAQ:DAX sonst einen US-ETF (DAX 44,07). Nur die ETF-Stufe (`etfCandidatesFor`) nimmt Fonds.
- **Monitor auf neue Indikatoren** (seit 25.12.2026, geht älteren Beschreibungen vor): Reiter Dynamik startet mit der **Landkarte** (`components/score-map.js`:
  Score × Substanz, Farbe TW, stark ab 67, ohne Tabelle), direkt darunter der Filter **Nach Handelsregel** (`tradeRule` je Titel, Feld antippen filtert alles). Signal-Spalten: Score, Subst, ME, 200er,
  TW, MACD, SMA×, RSI, S200. Rankings (`lib/monitor-rankings.js`): beide stark · Score · Substanz · Einstieg, 10 je Liste, 3 je Sektor. Score alt, PCHS, Trend-Radar,
  Bias und Health zeigt der Monitor nicht mehr. CSS-Klassen der Regelliste heissen `mrl-*` (`rl-*` gehört dem Detail-Sheet und den Rankings).
- **KI-Kennzeichnung und Börsenstatus** (seit 27.12.2026, Vorgabe David): Inhalte der KI-Rollen tragen das Label „KI“ (`aiFlag` in `lib/ai-flag.js`, Lucide sparkles,
  Farbe `--ai`): Kopf von Woche/Watch/Scout-Woche/alten Tagesbriefings, Gretas Termine, Lead und News in Heute, Tagessieger, Team-Karten, Hypothese und Trend-Check in der
  Sektor-Map, Gretas Einordnung im Themen-Radar. Regelbasiertes (Ampel, Analysten-Scout, Themen-Signal) trägt keins. Neuer, noch nicht geöffneter KI-Eintrag = Punkt am
  Reiter (`aiDot`, Fächer `AI_SLOTS`: daily · preview · watch · scout · team · smap) und an Briefing/Monitor der unteren Leiste (`setAiDots` in `app.js`); gesehen je Gerät in
  localStorage `discovery_ai_seen` (Stempel Art · Tag · `saved_at`, ein neuer Lauf am selben Tag zählt neu). Neue KI-Art: Fach in `AI_SLOTS`, Label im Render.
  **Börsenstatus** (`lib/market-open.js`): `marketStatus` je Region USA (NYSE) · Europa (Xetra) · Asien (Tokio, ohne Feiertagskalender außer 31.12.–3.1.). Briefing › Heute zeigt
  im Kopf das heutige Datum und darunter eine Statuszeile (`statusLine`). **Ampel pausiert** (keine Karte) am Wochenende und wenn alle drei Regionen geschlossen sind
  (`paused`). Ist nur die NYSE zu, liefert `liveSession` in `app.js` die Phase `abroad`: Die Karte zeigt dann die Ampel Asien/Europa (`abroadCard`, `res.abroad`).
  Titel im Marktbriefing höchstens zwei Zeilen (`.mb-title` line-clamp, Tippen zeigt alles, voller Titel im Tooltip).
  **Themen-Radar › Gretas Einordnung:** Gretas Sonntagseintrag (kind hypo) trägt optional `themes[{key, label, verdict, text}]` zur Prüfliste; `gretaThemes` in
  `dashboard-modal.js` nimmt den jüngsten, die Zeile zeigt das Urteil als Pille, aufgeklappt die Begründung.
- **Briefing › Team** (seit 18.12.2026, fünfter Reiter, `#briefing=team`; Logik `ui/lib/team.js`, Anzeige `renderTeam` in
  `market-briefing-modal.js`): ein Verlauf über alle Ergebnisse der Rollen aus `docs/TEAM.md` (Greta, Viktor, Jonas, Mira), neueste
  zuerst, Filter je Rolle, oben „Offene Vorschläge“ der letzten 14 Tage, unten die Teamaufstellung mit Zeitplan (`TEAM`, bei neuen
  Routinen dort pflegen). Quelle ist der market-Blob: die bekannten Arten (`KIND_OWNER`: daily/preview/scout/hypo → Greta,
  trend/picks/ranking/watch → Viktor) und die Art **`team`** `{kind:'team', day, member, routine, title, lead, status ok|befund|fehler,
  findings[{text, level hoch|mittel|info}], proposals[{what, why, evidence, risk, effort}], unchecked[{text}]}` – je Tag und Rolle
  ein Eintrag (`push.mjs`: Schlüssel `team:<day>:<member>`, 240 Einträge, `validateTeam`). Jonas und Mira schreiben ihn über
  `market-briefing.yml` (einzige Schreib-Ausnahme ihrer Routinen), Viktor beim Trend-Check, wenn er einen Vorschlag hat. Karten mit
  eigenem Reiter (Tag, Woche, Watchlist, Scout) springen per „Öffnen“ dorthin.
- **Scout › Social Media (Reddit)** (seit 18.12.2026): Der Monitor-Lauf schreibt in „Discovery Rankings.json“ `focus` (★-Depottitel =
  `in_portfolio` oder Merkliste-Stück, und Augen-Titel; `buildFocus`) und `social` (`tools/ai-scout/social.mjs`: ApeWisdom
  `/api/v1.0/filter/all-stocks/page/<n>`, kostenlos, ohne Schlüssel, Reddit-Erwähnungen 24 h, nur US-Ticker; je Fokus-Titel
  mentions/Vortag/Tendenz, dazu `trending` und `rising`; Fehler kosten nur den Block). Greta ergänzt samstags Tonlage und Gründe per
  Websuche und speichert im Scout-Eintrag `social {summary, focus[{symbol, exchange, name, star, eye, mentions, trend, tone, hype_risk,
  text, url}], trending[…], source_note}`; die App zeigt ihn im Wochen-Scout vor „Neue Titel“ (Depot zuerst, dann Watch, dann Trending).
- **Rankings-Filter (`ui/lib/rankings-filter.js`, reine Logik; `tools/monitor-report/rankings.mjs` reicht sie nur weiter):** Das Bias (`computeBias`, −100…+100) ist Kennzahl `bias`: Gewicht in allen fünf Listen, Filter Momentum und Ausbruch nur mit Bias > 0, Rücksetzer ohne Bias ≤ −60. Der Monitor-Lauf schreibt zusätzlich „Discovery Rankings.json“ in denselben Drive-Ordner. **Strikte Trennung:** `rankings.*` (momentum, solid, growth, pullback, breakout) enthalten nur den Watch-Bucket, `rotation.promote` nur das Archiv, `rotation.demote` nur die Watchlist ohne Augen- und Depot-Titel (Depot live aus der Merkliste, `fetchMerklisteEntries`; ist sie nicht lesbar, bleibt `demote` leer). Je Liste Ausschlussfilter, dann Score aus Perzentilen über Watch + Archiv, höchstens `CONFIG.candidates` Titel und `CONFIG.sectorCap` je Sektor. Finanzwerte (`sector == 'Finance'`) haben eigene Filter, weil FCF und Reverse-DCF dort wenig aussagen. Börsenwert grob nach USD umgerechnet (`USD_PER`), nur für Mindestgrössen. Die Auswahl steht mit dem Filter fest (12 je Liste und Richtung, je Firma ein Listing); die Wochen-KI bewertet sie nur. `known_symbols` listet alles aus Watch, Archiv und Inbox für den Scout.
- **AI Research aus der App:** ✨-Modal → Bereich „AI Research ins Dossier“ (Checkboxen, nichts vorausgewählt) → `candidate.research_request` → geplante Aufgabe „Discovery Research (App-Warteschlange)“ alle 2 h (muss in der Cloud-Umgebung **„netlify-blobs“** laufen — die Standard-Umgebung sperrt das Netlify-Backend) → `research` (`?queue=1`, `?catalog=1`, POST mit `failed`). Die Funktion akzeptiert dafür neben `x-research-token` auch `x-discovery-secret`. Details: `docs/DOSSIER.md`.
- `indices-snapshot.yml` schreibt täglich (21:47 UTC) die Tabellen des Markets-Reiters „Indices“ als Google Sheet „Indices Snapshot“ (Blätter „Branchen“ und „Länder“) in den Drive-Ordner „Wertpapiere“ — `tools/indices-snapshot/run.mjs`, nutzt `ui/lib/tv-indices.js` (`fetchIndexRows`) über die scrape-proxy und dieselben Google-Secrets wie das Dossier. Die Datei wird in place überschrieben; Ordner per Variable `INDICES_FOLDER_ID`. Eine neue Index-Gruppe in `INDEX_GROUPS` wird automatisch als weiteres Blatt übernommen.

## Bucket-Refresh (`refresh-buckets.yml`, werktags 06:47 und 11:53 UTC)
`tools/refresh-buckets/run.mjs` holt für **alle** Titel in Watchlist und Archiv (ETFs eingeschlossen, jeder Bucket für
sich) frische TV-Daten (`fetchTVEnrichment` über die scrape-proxy, gebündelt je Markt) und LS-Kurse (`fetchLsPrice`
aus `netlify-backend/.../lib/ls-quote.js`, **direkt** von ls-tc.de, Wellen von 6, Fehlversuche einmal nachgeladen) und
schreibt beides per `bulk_update_candidates` (nur die TV-Felder aus `buildUpdates` plus `ls_quote` im Format von
`fetchLsQuote`). Ohne Kurs bleibt der alte `ls_quote`. Die LS-Instrument-ID kommt aus `tr_check.ls_id` oder
`ls_quote.instrument_id`, sonst über die ISIN. Abbruch nur ohne jede TV-Antwort. Von Hand: Eingaben `dry` (nur holen
und zählen) und `buckets`. Gleiche Concurrency-Gruppe `monitor-report` wie Auto-Rotation und Monitor-Bericht.
Netlify-Kosten je Lauf: die TV-Proxy-Aufrufe je Markt plus ein `bulk_update` je 40 Titel; LS läuft ohne Proxy.

## Auto-Rotation (`auto-rotation.yml`, werktags 21:37 UTC, vor dem Monitor-Bericht)
Backend-Aufrufe von Auto-Rotation und Monitor-Bericht laufen seit 19.12.2026 über `tools/lib/fetch-retry.mjs` (3 Versuche,
Pausen 5/15 s): Verbindungsfehler immer, sonstige Netzfehler und 502/503/504 nur bei `IDEMPOTENT_OPS` (read, write,
bulk_update …), nie bei `move_candidates`/`delete_candidates`. Anlass: Ausfall des Laufs vom 18.12. durch „fetch failed“.
**Version 6 (seit 25.12.2026, Vorgaben David).** `tools/auto-rotation/run.mjs` (I/O) + `select.mjs` (reine Logik, `RULES`) + `hard-filter.mjs`; Test
`node tools/auto-rotation/test.mjs`. Massgeblich sind nur **Score** und **Substanz** (`newScores`), getrennt, kein Mischwert. Bias, alter Score, Health,
Trend-Radar, Ausbruch-Setup und die Inbox-Pflichten ATH/Monatsplus/Finanzlage sind raus.
- **Obergrenzen** (`RULES.caps`): 600 Titel in der App (Watchlist + Archiv + Inbox + Export, ohne Papierkorb), 130 Watchlist, 40 Augen. Höchstwerte, kein Soll.
  ETFs und geschützte Titel zählen mit, werden aber nie bewegt oder gelöscht.
- **Freie Watchlist-Plätze** 40/30/30 %: `both` (beide ≥ 67, geordnet nach dem schwächeren Wert) · `momentum` (Score ≥ 50, Substanz > 20 oder fehlend) ·
  `substance` (Substanz ≥ 50, Score > 20). Bestand bleibt bis zum doppelten Platzrang, sehr starke Neue (bestes Viertel) haben Vorrang, leere Plätze gehen an die anderen.
- **Schutz:** Stern (Merkliste oder `in_portfolio`), **von Hand** gesetztes Auge, Alarm. **Auge-Herkunft** `watch_src`: `manual` | `auto`, ohne Feld = von Hand. Von Hand
  gesetzte zählen zuerst, den Rest bis 40 füllt der Lauf aus der Watchlist nach dem schwächeren der beiden Werte (ohne Stern-Titel) und nimmt ihn wieder weg.
  Von Hand entfernt (`watch_off_at`) = 30 Tage kein automatisches. Automatische Augen schützen nicht, zählen aber in Briefing und Wochenranking als „Watch“.
- **Inbox, harte Prüfung:** TradingView-Daten samt Score · Fokus (Mega-Cluster in `focus.json`, ohne Sub-Sektoren aus `exclusions.json`) · LS per ISIN bestätigt. Unklares wartet
  in der Inbox, nach 5 Tagen Papierkorb. Bestanden → Watchlist oder Archiv. `exclusions.json` gilt für alle Buckets, geschützte werden nur gemeldet.
- **Sperrliste** (`exclusions.json`, seit 30.12.2026 erweitert, Vorgabe David: keine Titel zu Schifffahrt, Raffinerie, Öl und Gas, kein Fox): `groups` = Sub-Sektoren, `names` = Muster auf den Firmennamen (falsch
  einsortierte Firmen wie Saipem, Rohstofffonds, einzeln gesperrte Firmen), `symbols` = Kürzel ohne TV-Daten. Gilt auch für ETFs und schon am Eingang: `tools/lib/exclusion-gate.mjs` prüft alle Adapter, `ai-scout` und
  `upgrade-scout` filtern selbst. Von Hand Hinzugefügtes entfernt der nächste Lauf, ausser es ist geschützt. Sofort anwenden: `purge-excluded.yml` (ohne `confirm=1` nur Anzeige). Bewusst nicht nach Business-Focus-Themen gesperrt
  (träfe WD-40, FUCHS u. a.). Test `node tools/auto-rotation/exclusions.test.mjs`.
- **Über 600:** Der schwächste Titel ausserhalb der Watchlist geht (gemessen am besseren der beiden Werte), nicht aber heute Abgestiegene, Titel ohne Daten und Zurückgeholte (30 Tage).
- **Papierkorb → Friedhof** (`netlify/functions/lib/trash.js`, Ops `trash_candidates`, `restore_candidates`, `bury_trash`): Alles Gelöschte, auch von Hand in der App, liegt 14 Tage im
  Blob `trash` (Monitor › Rotation, „Zurückholen“), danach nur mit minimalen Daten im Blob `graveyard` (Monitor › Rotation › Friedhof seit 02.01.2027, `lib/graveyard.js`; Zurückholen legt den Titel neu in die Inbox). `append_candidates` überspringt Papierkorb und Friedhof
  91 Tage lang, `blocked` (Sub-Sektor, Fokus, LS, von Hand gelöscht) dauerhaft; von Hand hinzufügen geht immer. In der App nie `deleteCandidate(s)` nutzen, sondern `trashCandidates`.
- **Rückhol-Scan** (seit 02.01.2027, Vorgabe David; `tools/restore-scan/`, `restore-scan.yml` sonntags 05:23 UTC, Test `node tools/restore-scan/test.mjs`): prüft wöchentlich den Papierkorb, mit dem ersten Lauf im Kalendermonat auch den Friedhof (ein leerer zählt nicht).
  Zurück darf nur, was nicht `blocked` ist, aktuelle Daten hat, Sperrliste, Fokus und Lang & Schwarz besteht, kein fallendes Messer ist und Score und Substanz ≥ 67 oder einen Wert ≥ 80 hat (`RESTORE` in `pick.mjs`), höchstens 20 je Quelle. Unabhängig von Score, Substanz und Messer genügt ein Kurssprung (`surge`, David): Papierkorb ≥ +15 % in der Woche, Friedhof ≥ +30 % im Monat, eigenes Kontingent von 20. Papierkorb →
  Archiv bzw. Watchlist, Friedhof → Inbox, beide 30 Tage vor der Obergrenze geschützt (`restored_at`). Bericht `auto_rotation.restores` im market-Blob (12 Läufe), in der App im Änderungsprotokoll unter „Zurückgeholt“ (`restoreChanges`, Filter zeigt immer alle Läufe). Von Hand: Eingaben `dry`, `grave`.
- **Knopf „Jetzt rotieren“:** `dossier-trigger` mit `{mode:'rotate'}` → `repository_dispatch` `rotate`; es gilt der gespeicherte Modus. Der Reiter fragt alle 20 s nach dem neuen Bericht.
- **Abbruch ohne Änderung:** Merkliste oder Papierkorb nicht lesbar, < 70 % TV-Daten oder Scores, LS für > 30 % nicht abrufbar.
- **Modus** im market-Blob (`auto_rotation.mode`, Schalter im Reiter): `dry` schreibt nur den Bericht. Workflow von Hand: `dry` (Standard), `no_report` (nur Log), `set_mode`, `symbols`.
- **Bericht:** `auto_rotation.reports` (30, je scharfem Lauf einer, `selection` nur im neuesten), ohne KI, `rotationTabHtml` in `rankings-panel.js` zeigt nur Version ≥ 6.
  **Änderungsprotokoll** (`rotationChanges`, `logHtml`): jede automatische Änderung eine Zeile (Symbol · Weg · Score/Substanz · Grund), Filter nach Art, je Lauf oder über alle scharfen Läufe.
  Gleiche Concurrency-Gruppe wie der Monitor-Bericht, weil beide den market-Blob schreiben.

## Analysten-Scout (`upgrade-scout.yml`, werktags alle 2 h 07:17–23:17 UTC, Sa/So 12:17)
`tools/upgrade-scout/run.mjs` (I/O) + `ui/lib/upgrade-scout.js` (reine Logik) finden Titel über frische Analystenmeldungen,
auch solche, die noch nicht in der App sind. Kein Kaufsignal (`docs/ANALYST_BACKTEST.md`: keine verlässliche Nachdrift),
sondern ein Fundort für die Inbox; ob ein Titel bleibt, entscheidet die Auto-Rotation.
- **Quellen:** marktweiter TradingView-News-Feed ohne `symbol`, gefiltert nach Anbieter: `lang=en&provider=tradingview_analyst_updates`
  (US) und `lang=de&provider=dpa_afx` (ANALYSE-FLASH, Deutschland). Gemessen: immer nur die neuesten 200 Einträge, keine Seiten
  (`to/before/cursor/offset/page` wirken nicht); TradingView deckt damit ≈ 7 h ab, dpa ≈ 20 h. Deshalb der Zwei-Stunden-Takt;
  `feeds.<key>.gap` im Bericht = ältester Eintrag jünger als der neueste des Vorlaufs (es kann etwas fehlen). Dow Jones bringt
  marktweit fast nur Earnings-Tabellen und ist nicht dabei. Parser: `parseAnalystHeadline` aus `tv-news.js`; „assumes coverage“ zählt
  als `assume` (Analystenwechsel, kaum Gewicht).
- **Yahoo** `upgradeDowngradeHistory` (nur US, ≤ 60 Titel) ist Gegencheck für die Häufung über 14/90 Tage, geholt über
  `/api/yahoo-analyst` mit `{"symbol", "history": true}` (Antwortfeld `history`, 180 Tage kompakt). Direkt aus der GitHub
  Action gibt Yahoo keinen Crumb heraus (gemessen 0/8), von Netlify und lokal schon; `NO_STORAGE=1` fragt direkt. Es hinkt
  dem Feed ein bis zwei Tage hinterher; deutsche Titel kennt es nicht (404).
- **Signal** (`signalsOf`): Auslöser in den letzten 3 Tagen (Hochstufung, Empfehlungsliste, positive Erstbewertung) oder
  Kursziel-Häufung (≥ 2 Häuser positiv in 14 Tagen). Punkte je Haus (gewichtigste Meldung je Haus), Häufungs-Bonus, Gegenwind
  aus Abstufungen. Gewichte in `SCOUT_RULES`.
- **Bewertung:** frische TV-Daten für alle Signal-Titel, Score wie die Auto-Rotation (`rowOf` aus `tools/auto-rotation/select.mjs`).
  Urteil `verdictOf` gegen die Schwelle = schwächster Score der Gruppe „Momentum“ im neuesten Rotationsbericht (ab Version 6, sonst fest 60/50): `stark` (≥ Schwelle) ·
  `knapp` (≤ 8 darunter) · `schwach` · `klein` (< 1 Mrd. USD) · `ohne Daten`.
- **Blobs** (STATE, nur read/write): `scout` = `mode` (seit 18.11.2026 immer scharf, nur `off` hält an), `pushed_keys`
  (Titel → letzter Inbox-Zeitpunkt, 14 Tage), `feeds{key:{newest}}`, `reports` (14 Tage,
  je Berliner Tag einer, jeder Lauf schreibt ihn fort: `items` ≤ 40, `known`, `warnings` = frische Abstufungen auf
  Watchlist-Titeln, `pushed`) – klein, die App liest ihn. `scout_events` = gesammelte Ereignisse (30 Tage, ohne
  Bestätigungen, mit `url` zur TV-Meldung) – gross, nur die Action liest ihn. Ohne lesbaren scout-Blob kein Lauf; den Modus
  liest der Lauf vor dem Schreiben frisch, damit ein Umschalten in der App nicht verloren geht.
- **Bestand neu bewertet** (`knownUpdates`, Bericht `known` ≤ 60): je Titel aus Watchlist, Inbox und Archiv eine Zeile mit der
  gewichtigsten Meldung der letzten 4 Tage, aus den Scout-Ereignissen plus dem analyst-Blob (Spalte „Ana“); Dubletten je Haus
  binnen 18 h. Reiner Coverage-Wechsel („assumes“) allein zählt nicht. Reihenfolge Watchlist · Inbox · Archiv, Auge zuerst.
- **App:** Briefing › Scout, Umschalter **Heute** (dieser Bericht, `renderScoutDay` in `market-briefing-modal.js`) · **Woche**
  (KI-Scout vom Samstag). Ganz oben in Heute das **Analysten-Mapping** (seit 23.11.2026, Zoom-Scatter): x = %S200
  (`s200` im Bericht, sonst aus dem Workspace-Titel), y = +% Kursziel (`target_gap` aus der Meldung, sonst Konsens:
  `analyst_upside` bzw. TV-PTØ des Workspace-Titels); Farben Neue Titel · Bestand ↑ · Bestand ↓; Ausreisser am Rand
  gekappt (`MAP_CLAMP`). `briefingCandidates` in `app.js` liefert dafür `s200` und `pt_up` mit. Heute: Hinweis „alle neuen Titel gehen automatisch in die Inbox“ (kein Schalter mehr), „Neue Titel“ (stark/knapp offen,
  schwach und klein eingeklappt, Inbox-Knopf → Prüffenster mit Quelle `analyst-scout`) und „Bestand neu bewertet“. Jede Zeile wie
  die News im Detail-Sheet: Headline → ChatGPT (`headline-prompt.js`), Icon → TradingView-Meldung; darunter der TV-Schlusskurs in der
  Währung des Titels und der Abstand des genannten Kursziels (`target_gap`, nur bei passender Währung, `targetGap`).
- **Inbox (Standard, seit 18.11.2026):** **alle** neu gefundenen Titel (jedes Urteil, ETFs ausgenommen) gehen ohne Prüfung über
  `append_candidates` in die Inbox (Quelle `analyst-scout`, Signal `analyst_upgrade`), je Titel höchstens einmal in 14 Tagen
  (`pushed_keys`, sonst hängte jeder Lauf die Quelle erneut an). Watchlist- und Archiv-Titel nicht. Die Auto-Rotation entscheidet,
  der Inbox-Rest fliegt freitags raus. Anhalten: Workflow-Eingabe `set_mode=off`, wieder an mit `live`; `FORCE_MODE=dry` für einen
  Probelauf von Hand.
- Lokal testen: `NO_STORAGE=1 DISCOVERY_BACKEND_URL=<scrape-proxy-Ersatz> OUT_FILE=report.json node tools/upgrade-scout/run.mjs`.

## Neue Quellen für die Inbox (seit 23.11.2026)
- **Screener Studio → Auto:** jedes Preset hat den Schalter „Auto: werktags 2× in die Inbox“ (`auto_override`, gilt auch
  für eingebaute Screens; ⟳ im Preset-Menü). Der Adapter `tradingview-screener` führt alle Auto-Presets aus, Logik in
  `ui/lib/screen-runner.js` (Studio und Adapter identisch). Neu: Feld gegen Feld (Wert = Feldname, z. B. `SMA50`;
  der Scanner kann das nativ), Markt „Europa (alle)“ (`MARKET_GROUPS` in `tv-fields.js`, Endpoint `global` +
  `is_primary`; im Länder-Endpoint ist `is_primary` für XETR false und taugt nicht), Mega-Cluster im Sektor-Menü
  (`mega`), Heimatbörsen-Filter `exchange in_range` je Land. Neue Built-ins je US/EU: Minervini Stage 2, Growth +
  Momentum, Earnings-Gap (PEAD), RS-Leader Mid-Cap, Ausbruch + Rücksetzer; Volume Spike DE ist jetzt EU. Eingebaute
  Presets folgen immer der ausgelieferten Definition (`reconcileBuiltins`), nur `auto_override` bleibt.
- **Adapter `sector-rotation`** (werktags 21:07 UTC): stärkste Branchen je Region → Leader. **`ark-holdings`**
  (werktags 12:23 UTC): tägliche ARK-Käufe. **`yahoo-growth`**: fünf Yahoo-Screener. Details in `adapters/ADAPTERS.md`.
  Leere Läufe beendet `_run.js` ohne Backend-Aufruf (das Backend lehnt leere Listen mit 400 ab).
- **Analysten-Scout:** zusätzlich `week_ranking` (beste Signal-Titel der letzten 7 Tage nach Score), Briefing › Scout ›
  Heute, Abschnitt „Ranking 7 Tage“.
- **KI-Wochen-Scout (Weg A, geplante Aufgabe „Discovery Scout“ Sa 10:41):** Der Monitor-Lauf schreibt `scout_pool` in
  „Discovery Rankings.json“ (`tools/ai-scout/lib.mjs` `buildScoutPool`: Trend-/Rally-Presets US+EU, ohne
  `known_symbols`, bis 120 Titel mit Kennzahlen und Screen-Treffern). Die Aufgabe wählt daraus plus Websuche mindestens
  20 Titel (`items[]` mit `cluster`, `from_pool`). `push.mjs` prüft beim Speichern (`kind: scout`) jedes Symbol über den
  TV-Scanner (US-Titel notfalls an NASDAQ/NYSE/AMEX gesucht) und legt die bestätigten ohne Prüffenster in die Inbox
  (Quelle `ai-scout`); Ergebnis als `entry.inbox` {added, merged, skipped, missing}, im Scout-Reiter als Hinweis.
  `SCOUT_INBOX=0` schaltet die Übernahme ab.

## Alerts (`check-alerts`, alle 20 min, 7–21 UTC)
Die App ist die einzige Quelle für Levels und Alarme (`range_override`, `range_alarm`, `wr_sup_/wr_res_<id>`).
`check-alerts` importiert dafür `ui/lib/range-levels.js`, `range-alarm.js` und `eur-basis.js` direkt, die Rechnung
kann also nicht auseinanderlaufen.
- **Alarm vs. Bruch:** Alarm feuert bei Berührung des Levels (Push „erreicht"). Bruch = > 0,5 % jenseits
  (`rangeView`): zweiter Push „gebrochen", danach stehen die Alarme auf den neuen Levels. Gleicher Bruch
  höchstens alle 24 h (Blob `discovery-range-breaks`, der erste Lauf merkt sich nur den Stand). Fällt
  beides in einen Lauf, geht nur der Bruch-Push raus. Zwischen Level und 0,5 % bleibt der Alarm stehen.
- **Manuelle Levels:** gelten in Liste, Chart und Alarm, bis sie reissen. Dann löscht `check-alerts` die Seite aus
  `range_override`, es gilt wieder auto (auch ohne Alarm, deshalb prüft der Lauf alle Titel mit `range_override`).
  Gesetzt werden sie im Alert-Fenster (`trigger-modal.js`, Knöpfe Support/Resistance über dem Preisfeld, Feld leer
  = auto mit Alarm) oder im Range-Modal. Löschen eines Range-Alarms im Alert-Fenster nimmt beide Seiten und `range_alarm`.
- **Ausschläge:** Preisalarme prüfen alle LS-Kurse seit dem letzten Lauf (`wickHits`), ein Alarm nur Kurse nach
  seinem `created_at`. **LS-Zeitstempel sind Berliner Ortszeit, nicht UTC** (`berlinOffsetMs`).
- **Währung:** `toEur` rechnet SEK/GBX über `eurBasisFactor`; ohne Basis `null` statt Heimatwährung gegen EUR.
- `watch-alarms.js` und `tools/watch-ranges/alarm_sync.py` gehören zum alten Artefakt-Abgleich und sind
  nicht mehr die Quelle: Läuft der Abgleich noch, überschreibt `check-alerts` ihn im nächsten Lauf.

## Netlify Setup
Deploy `netlify-backend/` directory. Set environment variables:
- `DISCOVERY_SECRET` – shared secret for API auth

## Development Gotchas

### Netlify deploys cost credits — batch changes
Never deploy speculatively. Diagnose locally first, then merge all Netlify-touching changes into one commit before pushing. Every push to `netlify-backend/` or `netlify.toml` that triggers a deploy burns a credit.

### Netlify Functions v2 sharp edges
- Return `new Response(body, { status, headers })` — not `{ statusCode, headers, body }` (that's v1 format)
- A `204` response **must** have a null body; sending any body causes Netlify's CDN to strip response headers (including CORS). Use `200` with a null body for OPTIONS preflights.
- Set CORS headers in **both** the function response and `netlify.toml` `[[headers]]` — one covers direct function invocations, the other covers CDN edge routing.
- `[[headers]]` `for` patterns must match the actual request path. `/.netlify/functions/*` and `/api/*` are different paths; add both if you alias functions.

### Cloud environments get blocked by consumer-facing websites
GitHub Actions (Azure) and Netlify Functions (AWS) are on well-known cloud IP ranges. Consumer sites often block them. Before writing any scraper, verify the target allows automated access from cloud IPs — or find an official API / primary-source feed that does.

### Inspect real API responses before writing parsing logic
Never assume field names, nesting depth, or data formats. Fetch one live response, log it verbatim, and read it before writing any parser. Wrong assumptions compound: each fix that's based on another guess adds another debug cycle.

### CI cache optimizations aren't always worth it
Optional CI caches (`cache: 'npm'`) fail when lock files are missing or in unexpected paths. If the cache isn't already working, remove it — the time saved rarely justifies the debugging overhead for infrequent scheduled jobs.

### CI workflow viewers show the YAML at run-trigger-time
When a GitHub Actions run shows an outdated workflow definition, that's expected — the UI shows the YAML as it was when the run was triggered, not the current file. Verify the current branch has your changes and wait for a new run.

### No paid API plans — ever
Never propose or implement adapters that require a paid subscription or API key purchase. Only use free tiers (no credit card), public/unauthenticated endpoints, or official free developer APIs. If a data source requires payment, find an alternative primary source that exposes the same underlying data for free.

### Diagnose before you assume it's a bug
Unexpected behaviour (e.g. an item "disappearing" after an action) is often intended behaviour with a missing UX affordance (a toast, a redirect, a drawer close). Check the intended flow first before writing fix code.

## Git Workflow

### Always promote finished work to `main` yourself — don't ask
The user has given standing permission to push to `main`. When a unit of work is complete and verified, promote it without asking. Full sequence each time:
1. Commit on the feature branch (`claude/<...>`).
2. Push the feature branch.
3. Merge the feature branch into `main` (resolve conflicts; verify the merge didn't silently drop changes — a parallel `main` once dropped a column + a function that were re-added in the same region).
4. Push `main`.
5. Fast-forward the feature branch back to `main` so the next round starts clean.

Pushing to `main` triggers both deploys (GitHub Pages UI + Netlify backend), so batch Netlify-touching changes first (see "Netlify deploys cost credits").
