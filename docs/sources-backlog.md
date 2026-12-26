# Quellen-Backlog – Discovery Workspace

Liste der Quellen, die wir als Adapter erschließen wollen. **Kein Quellen-Management im Frontend** (bewusste Entscheidung Phase 1) – jede Quelle ist ein Adapter-Modul in `adapters/`, Keys liegen in GitHub Secrets, Steuerung über Cron/`workflow_dispatch`.

**Legende Parse-Methode** (deterministisch zuerst, AI nur als letzter Fallback):
- `API` = offizielle/inoffizielle JSON-API, direkt mappbar
- `CSV` = Datei-Download, Spalten direkt mappbar
- `HTML` = Scraping mit site-spezifischen Selektoren (cheerio)
- `RSS/Atom` = Feed mit strukturierten Feldern (oft Ticker/CIK/ISIN direkt enthalten)
- `Cashtag` = `$AAPL`-Regex aus Social-Text
- `Dict` = Ticker-Dictionary-Lookup (Firmenname/Symbol gegen Referenzliste)
- `AI` = LLM-Extraktion, **nur** für unstrukturierten Freitext ohne Marker

**Status:** ✅ implementiert · 🔜 als nächstes · 🗓️ geplant · 💡 Idee/zu prüfen

---

## 1. Insider & Politiker-Trades

| Quelle | Typ | Parse | Region | Signal | Auth | Status | Notiz |
|---|---|---|---|---|---|---|---|
| openinsider.com | HTML | HTML | US | `insider_buy` | – | ✅ | Pionier-Adapter |
| SEC EDGAR Form 4 | Tagesindex + TXT/XML | Index | US | `insider_buy` | – (Fair-Access UA-Header) | ✅ | Seit 26.12.2026 im Adapter `openinsider`: `daily-index/…/form.JJJJMMTT.idx` statt EFTS (500er am 23./25.12.). Fehlender Index = 404 oder S3 AccessDenied |
| Capitol Trades | API/HTML | API | US | `congress_trade` | – | 🗓️ | Kongress-Käufe/Verkäufe |
| QuiverQuant | API | API | US | `congress_trade`, `gov_contract` | API-Key | 💡 | Mehrere Alt-Daten-Feeds gebündelt |
| insiderscreener.com | HTML | HTML | EU | `insider_buy` | – | 💡 | EU-Insider-Käufe (DE/FR/etc.) |
| BaFin Directors' Dealings | API/HTML | API | DE | `insider_buy` | – | 💡 | Offizielle DE-Meldungen. Geprüft 26.12.2026: Datenbank genannt, aber keine dokumentierte Schnittstelle oder Export gefunden |

## 2. Trend / Momentum / Screener

| Quelle | Typ | Parse | Region | Signal | Auth | Status | Notiz |
|---|---|---|---|---|---|---|---|
| Börse Frankfurt Trend-Listen | API | API | DE | `trend_breakout` | – | ✅ | Pionier-Adapter (inoffizieller Endpoint) |
| Finviz Screener | HTML | HTML | US | `trend_breakout` | – (Elite für Export) | 🔜 | Sehr flexible Filter, robustes HTML |
| Yahoo Trending Tickers | API | API | global | `trend_breakout` | – | ✅ | `query1.finance.yahoo.com/v1/finance/trending` |
| StockTwits Trending | API | API + Cashtag | US | `social_trend` | – (Rate-Limit) | 🗓️ | Trending-Symbole, deterministisch |
| TradingView Screener | API | API | global | `custom_screen` | – (inoffiziell) | ✅ | Alle Studio-Presets mit Auto-Schalter |
| Sektor-Rotation (TV) | API | API | US/EU | `sector_rotation` | – | ✅ | Stärkste Branchen → Leader |
| Börse Stuttgart / Euronext / LSE Movers | API/HTML | API/HTML | EU | `trend_breakout` | – | 💡 | EU-Abdeckung erweitern |

## 3. ETF / Fonds / Institutionelle Flüsse

| Quelle | Typ | Parse | Region | Signal | Auth | Status | Notiz |
|---|---|---|---|---|---|---|---|
| iShares ICLN Holdings | CSV | CSV | global | `etf_addition`, `etf_weight_increase` | – | ✅ | Pionier-Adapter, Weekly-Diff |
| ARK Daily Holdings | CSV | CSV | US | `etf_addition`, `etf_weight_increase` | – | ✅ | `adapters/ark-holdings.js`, Diff per Actions-Cache |
| iShares – weitere ETFs | CSV | CSV | global | `etf_*` | – | 🗓️ | Generischer iShares-Holdings-Parser, mehrere Fonds konfigurierbar |
| SEC 13F Filings | RSS/Atom + XML | RSS/Atom + Dict | US | `institutional_buy` | – | 💡 | Quartalsweise, Lag, aber starkes Cluster-Signal |
| WhaleWisdom | API/HTML | API | US | `institutional_buy` | API-Key | 💡 | 13F aufbereitet |

## 4. News / RSS / Filings (Text – ohne AI parsebar)

> **Wichtig:** Diese Kategorie ist **nicht** an AI-Extraktion gekoppelt. Die meisten Finanz-Feeds liefern Ticker/ISIN strukturiert oder als Cashtag/Klammer-Muster. AI nur als Fallback für reinen Freitext.

| Quelle | Typ | Parse | Region | Signal | Auth | Status | Notiz |
|---|---|---|---|---|---|---|---|
| SEC EDGAR Submissions-API (8-K/6-K) | API | API | US | `filing_8k` | – (User-Agent mit Kontakt) | ✅ | Seit 19.12.2026 im Monitor-Lauf (`tools/monitor-report/sec.mjs`, Logik `ui/lib/sec-filings.js`): US-Titel aus Watchlist und Depot, `sec_filings` im Bericht, News-Tab der App. Kein CORS, deshalb nur in der Action. S-1/IPO weiterhin offen |
| Businesswire / GlobeNewswire / PR Newswire | RSS | RSS + Regex/Dict | global | `pr_news` | – | 💡 | Ticker oft in `(NASDAQ: XXX)`-Muster |
| Finnhub Company News | API | API | global | `news` | API-Key (free) | 💡 | Liefert `related`-Ticker-Feld direkt |
| DGAP / EQS Ad-hoc (DE) | RSS | RSS + Dict | DE | `adhoc_news` | – | 💡 | Pflichtmeldungen, Firmenname→Symbol. 19.12.2026: eqs.com/ir-services/eqsnews leitet auf legacy.eqs.com um, Feed nicht belegt, nicht getestet |
| Seeking Alpha RSS | RSS | RSS + Cashtag | US | `analysis` | – | 💡 | Cashtag im Feed |

## 5. Social / Sentiment (Cashtag-parsebar)

| Quelle | Typ | Parse | Region | Signal | Auth | Status | Notiz |
|---|---|---|---|---|---|---|---|
| Reddit (wallstreetbets, stocks, etc.) | API/JSON | Cashtag + Dict | US | `social_trend` | OAuth (free) | 💡 | `$TICKER`-Regex + Erwähnungs-Zählung. **Kein AI nötig** |
| ApeWisdom (Reddit-Erwähnungen, 24 h) | API | API | US | `social_trend` | – | ✅ | Seit 18.12.2026 im Monitor-Lauf (`tools/ai-scout/social.mjs`) → `social` in „Discovery Rankings.json“ → Gretas Scout. Ersetzt für Zählungen die Reddit-OAuth-Idee; Tonlage holt Greta per Websuche |
| StockTwits Symbol-Streams | API | Cashtag | US | `social_trend` | – | 💡 | Native Cashtags |
| X / Twitter Cashtags | API | Cashtag | global | `social_trend` | API-Key (teuer) | 💡 | Nur wenn Budget; sonst skip |

## 6. Analyst / Ratings / Katalysatoren

| Quelle | Typ | Parse | Region | Signal | Auth | Status | Notiz |
|---|---|---|---|---|---|---|---|
| Finnhub Recommendation Trends | API | API | global | `analyst_upgrade` | API-Key (free) | 💡 | Strukturiert |
| FMP Upgrades/Downgrades | API | API | US | `analyst_upgrade` | FMP-Key (vorhanden) | 💡 | FMP-Key liegt schon vor |
| Earnings-Kalender (FMP/Finnhub) | API | API | global | `earnings_soon` | API-Key | 💡 | Als Katalysator-Kontext, nicht als Primärsignal |

---

## Priorisierung (nächste Schritte)

1. **SEC EDGAR Form 4** (RSS/XML) – Primärquelle für US-Insider, ersetzt/ergänzt openinsider, deterministisch.
2. **ARK Daily Holdings** (CSV) – sauberste Flow-Quelle, minimaler Parse-Aufwand.
3. **Finviz Screener** (HTML) – breite US-Momentum-Abdeckung.
4. **Reddit Cashtag-Adapter** – beweist, dass Text-Quellen **ohne AI** funktionieren (Cashtag + Dict).

## Offene Fragen

- **Ticker-Dictionary:** Brauchen wir eine gepflegte Referenzliste (Symbol↔Name↔ISIN) für `Dict`-Parsing? Quelle: SEC company_tickers.json (US, kostenlos), für EU ggf. OpenFIGI/Twelve Data. Als `adapters/_shared/ticker-dictionary.js` + Daten-Snapshot.
- **Rate-Limits / Fair-Access:** SEC verlangt aussagekräftigen User-Agent; Reddit OAuth-App registrieren.
- **Dedup über Notierungen:** US-Listing vs. DE-Listing desselben Konzerns bleibt getrennt (per Spec), ISIN nur als Warnung.
