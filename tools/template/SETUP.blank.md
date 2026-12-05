# Discovery App einrichten (ca. 20 Minuten)

Du bekommst eine eigene, komplett getrennte Instanz: eigenes GitHub-Repo, eigene Oberfläche auf GitHub Pages,
eigenes Netlify-Backend mit eigenem Datenspeicher. Alles läuft auf kostenlosen Stufen.

## 1. Repo anlegen
Auf der Vorlage **„Use this template“ → „Create a new repository“** (öffentlich, damit GitHub Pages kostenlos ist).
Name frei wählbar, z. B. `discovery`.

## 2. Backend auf Netlify
1. netlify.com → **Add new site → Import an existing project** → dein neues Repo wählen.
   Die Build-Einstellungen kommen aus `netlify.toml` (Basisordner `netlify-backend`) — nichts ändern.
2. **Site configuration → Environment variables** anlegen:

| Variable | Pflicht | Wert |
|---|---|---|
| `DISCOVERY_SECRET` | ja | ein langes, zufälliges Passwort (z. B. 40 Zeichen) – schützt dein Backend |
| `DISCOVERY_UI_URL` | empfohlen | `https://<dein-github-name>.github.io/<repo>/` – Link in Push-Nachrichten |
| `DISC_NTFY_TOPIC` | für Alarme | ein eigener, schwer erratbarer Name, z. B. `disc-anna-7k2p9x` |
| `GH_REPO`, `GH_DISPATCH_TOKEN` | optional | `<name>/<repo>` + PAT, nur für Google-Doc-Dossiers |
| `MERKLISTE_BLOB_URL` | optional | nur, wer eine eigene Merkliste-App betreibt |

3. **Deploy** auslösen. Deine Backend-Adresse ist danach z. B. `https://mein-discovery.netlify.app`.

## 3. Oberfläche auf GitHub Pages
Im Repo: **Settings → Pages → Source: GitHub Actions**. Dann **Actions → „Deploy to GitHub Pages“ → Run workflow**.
Die App liegt danach unter `https://<dein-github-name>.github.io/<repo>/`.

## 4. App verbinden
App öffnen → **Einstellungen**: Backend-URL (Netlify-Adresse) und Secret (`DISCOVERY_SECRET`) eintragen.
Optional: TwelveData-Key (kostenlos, US-Kerzen), Claude-API-Key, GitHub-PAT (Adapter per Knopf starten).
Diese Werte bleiben nur auf deinem Gerät — auf jedem Gerät einmal eintragen.

## 5. Automatik einschalten (GitHub Actions)
Repo → **Settings → Secrets and variables → Actions**:

- **Secrets:** `DISCOVERY_BACKEND_URL` (Netlify-Adresse), `DISCOVERY_SECRET` (wie oben).
  Optional: `TWELVEDATA_API_KEY`, `FMP_API_KEY`, `ROIC_API_KEY` (alle mit kostenloser Stufe),
  `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REFRESH_TOKEN` (nur für Drive-Berichte, siehe `docs/DOSSIER.md`).
- **Variable:** `DISCOVERY_ENABLED` = `true`. **Erst damit laufen die geplanten Abläufe** (Adapter, Bucket-Refresh,
  Auto-Rotation, Monitor-Bericht, Analysten-Scout). Ohne die Variable passiert nichts im Hintergrund;
  von Hand starten (Actions → Workflow → Run) geht immer.
- Für Drive-Berichte zusätzlich die Variablen `MONITOR_FOLDER_ID`, `INDICES_FOLDER_ID`, `DOSSIER_FOLDER_ID`
  (ID des jeweiligen Google-Drive-Ordners aus der Adresszeile).

Die **Auto-Rotation** startet im Probelauf (`dry`) und verschiebt nichts. Scharf schalten im Monitor-Reiter „Rotation“.

## 6. Push-Alarme aufs Handy
App **ntfy** (Android/iOS) installieren und dein Topic aus `DISC_NTFY_TOPIC` abonnieren.

## 7. Erste Daten
Actions → z. B. **„Adapter: TradingView Screener“** oder **„Adapter: Yahoo Trending“** von Hand starten —
die Titel landen in der Inbox. Alternativ in der App über „Upload“ eine Liste importieren.

## Anpassen
- Ausgeschlossene Branchen: `tools/auto-rotation/exclusions.json` (startet leer).
- Regeln der Auto-Rotation: `RULES` in `tools/auto-rotation/select.mjs`.
- Technische Doku: `CLAUDE.md` und `docs/`.

Hinweis: Die App ist ein Recherche-Werkzeug, keine Anlageberatung.
