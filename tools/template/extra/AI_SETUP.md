# Einrichtung mit KI — Anleitung für den Assistenten

> **Für Menschen:** Diese Datei musst du nicht lesen. Gib sie deinem KI-Assistenten (siehe SETUP.md, Weg A).
> **Für die KI:** Du richtest für den Nutzer eine eigene, unabhängige Instanz der Discovery App ein.
> Arbeite die Schritte der Reihe nach ab. Kannst du Befehle ausführen (z. B. Claude Code mit Terminal),
> führe sie selbst aus. Kannst du das nicht (reiner Chat), erkläre jeden Schritt als Klickanleitung und
> warte auf die Rückmeldung des Nutzers, bevor du weitergehst.

## Regeln
- Sprich Deutsch, einfach, ein Schritt nach dem anderen. Sag vor jedem Schritt in einem Satz, was er bewirkt.
- **Passwörter, Tokens und Secrets nie im Chat abfragen oder ausgeben.** Erzeuge das `DISCOVERY_SECRET` lokal
  und schreibe es direkt in Netlify/GitHub (Befehle unten). Im reinen Chat: lass den Nutzer es selbst
  erzeugen (Passwort-Manager oder `openssl rand -hex 24`) und in eine Notiz kopieren — nicht in den Chat.
- Anmeldungen (GitHub, Netlify) macht der Nutzer selbst im Browser.
- Nichts kostet Geld: GitHub Free, Netlify Free, alle Datenquellen ohne Bezahl-Abo. Biete nie Bezahlpläne an.
- Wenn ein Schritt scheitert: Fehlermeldung lesen, Ursache in einem Satz erklären, beheben, weiter.
- Am Ende immer `tools/setup/check.mjs` laufen lassen (Schritt 7).

## Werte, die du sammelst
| Name | Woher |
|---|---|
| `GH_USER` | GitHub-Name des Nutzers (`gh api user -q .login`) |
| `REPO` | Name des neuen Repos, Vorschlag `discovery` |
| `BACKEND` | Netlify-Adresse, z. B. `https://<name>.netlify.app` (Schritt 3) |
| `UI` | `https://<GH_USER>.github.io/<REPO>/` |
| `TOPIC` | ntfy-Topic für Push-Alarme, zufällig: `disc-<GH_USER>-<8 Zufallszeichen>` |

## Schritt 0 — Voraussetzungen
Der Nutzer braucht ein **GitHub-Konto** (github.com/signup) und ein **Netlify-Konto** (app.netlify.com/signup,
am einfachsten „Sign up with GitHub“). Mit Terminal zusätzlich: `gh` (GitHub CLI), `node` ≥ 20, optional
`netlify` (`npm i -g netlify-cli`). Fehlt `gh`: Installation erklären (cli.github.com), dann `gh auth login`.

## Schritt 1 — Eigenes Repo aus der Vorlage
Terminal:
```bash
gh repo create <REPO> --template {{TEMPLATE_REPO}} --public --clone
cd <REPO>
```
Chat: github.com/{{TEMPLATE_REPO}} → grüner Knopf **„Use this template“ → „Create a new repository“** →
Name `discovery`, **Public**, „Create repository“.

## Schritt 2 — Secret erzeugen
Terminal: `SECRET=$(openssl rand -hex 24)` — nur in der Shell-Variable halten, nicht ausgeben.
Chat: Nutzer erzeugt ein Passwort mit ≥ 40 Zeichen (nur Buchstaben und Ziffern) und legt es in einer Notiz ab.

## Schritt 3 — Backend auf Netlify (Nutzer klickt, du führst)
1. app.netlify.com → **„Add new project“ → „Import an existing project“ → GitHub** → Zugriff erlauben → Repo `<REPO>` wählen.
2. Build-Einstellungen **nicht ändern** (kommen aus `netlify.toml`).
3. Noch auf derselben Seite **„Add environment variables“** öffnen und eintragen:
   - `DISCOVERY_SECRET` = das Secret aus Schritt 2
   - `DISCOVERY_UI_URL` = `<UI>`
   - `DISC_NTFY_TOPIC` = `<TOPIC>`
4. **„Deploy“**. Nach 1–2 Minuten steht oben die Adresse (`https://….netlify.app`) → das ist `BACKEND`.
5. **Projekt öffentlich machen — Pflicht.** Neue Netlify-Konten legen Projekte *privat* an (nur mit Netlify-Login
   erreichbar). Dann kommen weder die App noch GitHub an das Backend. Nach dem ersten erfolgreichen Deploy auf
   **„Make public“** klicken (alternativ: Project configuration → General → Visitor access → Project visibility →
   Public). Im selben Dialog kann man das Projekt umbenennen — das ändert die Adresse, also danach `BACKEND` neu notieren.
   Sicher bleibt es trotzdem: Ohne das Secret beantwortet das Backend keine Anfrage.

Hat der Nutzer die Variablen erst nach dem Deploy gesetzt: **Deploys → „Trigger deploy“ → „Deploy project“**.
Mit Netlify-CLI geht Punkt 3 auch so (nach `netlify login` und `netlify link` im Repo-Ordner):
```bash
netlify env:set DISCOVERY_SECRET "$SECRET"
netlify env:set DISCOVERY_UI_URL "<UI>"
netlify env:set DISC_NTFY_TOPIC "<TOPIC>"
```
Danach im Browser einmal **Deploys → „Trigger deploy“**, damit die Werte gelten.

## Schritt 4 — Oberfläche auf GitHub Pages
Terminal:
```bash
gh api -X POST repos/<GH_USER>/<REPO>/pages -f build_type=workflow
gh workflow run deploy-pages.yml -R <GH_USER>/<REPO>
```
Chat: Repo → **Settings → Pages → Source: „GitHub Actions“**. Dann **Actions → „Deploy to GitHub Pages“ → „Run workflow“**.
Nach ~1 Minute ist die App unter `<UI>` erreichbar.

## Schritt 5 — GitHub-Secrets und Automatik
Terminal:
```bash
gh secret set DISCOVERY_BACKEND_URL -b "<BACKEND>" -R <GH_USER>/<REPO>
printf %s "$SECRET" | gh secret set DISCOVERY_SECRET -R <GH_USER>/<REPO>
gh variable set DISCOVERY_ENABLED -b true -R <GH_USER>/<REPO>
```
Chat: Repo → **Settings → Secrets and variables → Actions**:
- Reiter „Secrets“ → „New repository secret“: `DISCOVERY_BACKEND_URL` = `<BACKEND>`, `DISCOVERY_SECRET` = Secret.
- Reiter „Variables“ → „New repository variable“: `DISCOVERY_ENABLED` = `true`.

Frag, ob der Nutzer US-Kerzencharts möchte: dann kostenlosen Key bei twelvedata.com holen lassen
(Nutzer trägt ihn selbst ein: Secret `TWELVEDATA_API_KEY` und in der App unter Einstellungen). Alles Weitere
(Google-Drive-Berichte, Dossiers) ist optional und steht in `docs/DOSSIER.md` — nur anbieten, wenn gefragt.

## Schritt 6 — Erste Daten
```bash
gh workflow run adapter-tradingview-screener.yml -R <GH_USER>/<REPO>
gh workflow run adapter-yahoo-trending.yml -R <GH_USER>/<REPO>
```
Chat: Actions → Workflow „Adapter – TradingView Screener“ bzw. „Adapter – Yahoo Finance Trending“ → „Run workflow“.
Nach ein paar Minuten liegen Titel in der Inbox.

## Schritt 7 — Prüfen
```bash
node tools/setup/check.mjs --backend "<BACKEND>" --secret "$SECRET" --ui "<UI>" --repo <GH_USER>/<REPO> --topic "<TOPIC>"
```
Alle Punkte ✓ → weiter. Bei ✗ steht der Hinweis zur Behebung direkt darunter.
Ohne Terminal: Nutzer öffnet `<UI>`, trägt Backend-URL und Secret ein (Schritt 8) und meldet, ob die Inbox lädt.

## Schritt 8 — App verbinden (Nutzer macht es selbst)
`<UI>` öffnen → Zahnrad **Einstellungen** → „Backend-URL“ = `<BACKEND>`, „Secret“ = das Secret → Speichern.
Auf dem Handy dasselbe; dort im Chrome-Menü „App installieren“.

## Schritt 9 — Push-Alarme (ntfy)
1. App **ntfy** installieren (Play Store / App Store, kostenlos, kein Konto nötig).
2. In ntfy auf **„+“** → Topic `<TOPIC>` eintragen (exakt wie in Netlify `DISC_NTFY_TOPIC`) → „Subscribe“.
3. Android: ntfy die Benachrichtigungen erlauben und unter Einstellungen des Handys **Akku-Optimierung für ntfy
   ausschalten** — sonst kommen Alarme verspätet oder nur beim Öffnen der App.
4. Test: `node tools/setup/check.mjs … --topic <TOPIC>` schickt eine Test-Nachricht (im Chat: Nutzer öffnet
   `https://ntfy.sh/<TOPIC>` im Browser, tippt „Test“ ins Nachrichtenfeld und sendet).
5. Alarme selbst legt man in der App an (Glocke in der Tabellenzeile). Geprüft wird werktags alle 20 Minuten.
   Das Topic ist wie ein Passwort: Wer es kennt, kann mitlesen — darum zufällig und nicht weitergeben.

## Kosten im Blick (Netlify Free)
Netlify Free hat ein Monatsbudget an Credits; jeder Produktions-Deploy und jeder Backend-Aufruf zieht davon ab.
Ist es aufgebraucht, pausiert das Backend bis zum Monatsende. Normale Nutzung passt hinein. Erkläre dem Nutzer:
Verbrauch unter Netlify → Team → Usage ansehen; den Live-Ticker im Monitor nur bei Bedarf laufen lassen;
nicht ohne Grund ins Repo pushen (jeder Push = neuer Deploy).

## Abschluss
Fasse in 4–5 Zeilen zusammen: App-Adresse, Backend-Adresse (öffentlich gemacht), ntfy-Topic (Test-Push angekommen?), wo das Secret liegt (nur beim Nutzer),
dass die Auto-Rotation im Probelauf startet (Monitor → Reiter „Rotation“ → scharf schalten, wenn gewünscht).
Hinweis: Die App ist ein Recherche-Werkzeug, keine Anlageberatung.
