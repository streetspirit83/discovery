# Discovery App

Aktien- und ETF-Discovery: sammelt Kandidaten aus vielen Quellen (Screener, Insider-Käufe, Analysten-Hochstufungen,
Trend-Listen), reichert sie mit TradingView-, Lang & Schwarz- und Yahoo-Daten an und zeigt sie in einer schnellen
Web-App mit Watchlist, Monitor-Dashboard, Alarmen und automatischer Rotation.

- Oberfläche: reines HTML/JS ohne Build, gehostet auf GitHub Pages (`ui/`)
- Backend: Netlify Functions + Netlify Blobs (`netlify-backend/`)
- Automatik: GitHub Actions (`.github/workflows/`, `adapters/`, `tools/`)

**Einrichtung: [SETUP.md](SETUP.md)** — Schritt für Schritt, wahlweise mit einem KI-Assistenten, der die Technik
übernimmt ([AI_SETUP.md](AI_SETUP.md)), oder von Hand. Jede Instanz ist komplett eigenständig — eigene Daten, eigene Schlüssel.

Kein Anlageberatungs-Tool; alle Signale sind Recherche-Hilfen.
