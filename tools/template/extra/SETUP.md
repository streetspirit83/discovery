# Discovery App einrichten — Schritt für Schritt

Du bekommst deine **eigene** Discovery App: eigene Oberfläche, eigenes Backend, eigene Daten. Niemand sonst sieht
deine Titel, und du siehst keine fremden. Alles läuft kostenlos (GitHub Free, Netlify Free).

**Zeitbedarf:** ca. 20 Minuten · **Du brauchst:** einen Computer mit Browser, eine E-Mail-Adresse.

---

## Vorbereitung (5 Minuten, für beide Wege)

1. **GitHub-Konto anlegen:** github.com/signup (kostenlos). Hier liegt der Programmcode deiner App.
2. **Netlify-Konto anlegen:** app.netlify.com/signup → **„Sign up with GitHub“** wählen. Hier läuft dein Backend.
3. Optional fürs Handy: die App **ntfy** (Play Store / App Store) installieren — für Push-Alarme.

---

## Weg A — mit KI (empfohlen)

Eine KI führt dich durch alles und erledigt die technischen Schritte selbst, wo sie kann.

**A1. KI öffnen.** Am besten **Claude Code** (Claude-Desktop-App → Code, oder im Terminal), weil es Befehle
selbst ausführen kann. Ein normaler KI-Chat (Claude, ChatGPT, Gemini) geht auch — dann klickst du selbst
und die KI sagt dir genau, wo.

**A2. Diesen Text in den Chat kopieren:**

> Richte mir die Discovery App ein. Folge Schritt für Schritt der Anleitung in
> https://github.com/{{TEMPLATE_REPO}}/blob/main/AI_SETUP.md
> Ich habe ein GitHub- und ein Netlify-Konto. Frag mich nie nach Passwörtern oder Tokens im Chat.

Kann deine KI keine Webseiten öffnen, lade **AI_SETUP.md** aus der Vorlage herunter und häng die Datei an.

**A3. Mitmachen.** Die KI fragt dich nach deinem GitHub-Namen, bittet dich, dich bei GitHub und Netlify
anzumelden, und sagt dir, wann du im Browser etwas anklicken sollst. Am Ende lässt sie einen Prüflauf laufen,
der jeden Punkt mit ✓ oder ✗ meldet.

**A4. App verbinden und Push-Alarme einrichten** — siehe Schritt 6 und 7 unten. Fertig.

---

## Weg B — von Hand

### Schritt 1 — Eigene Kopie anlegen
1. github.com/{{TEMPLATE_REPO}} öffnen.
2. Grüner Knopf **„Use this template“ → „Create a new repository“**.
3. Name: `discovery` · Sichtbarkeit: **Public** · **„Create repository“**.

### Schritt 2 — Geheimes Passwort erzeugen
Erzeuge ein langes Zufallspasswort (mind. 40 Zeichen, nur Buchstaben und Ziffern), z. B. mit deinem
Passwort-Manager. Speichere es dort als **„Discovery Secret“**. Du brauchst es dreimal.

### Schritt 3 — Backend auf Netlify
1. app.netlify.com → **„Add new project“ → „Import an existing project“ → „GitHub“**.
2. Netlify den Zugriff erlauben und dein Repo `discovery` auswählen.
3. Die Build-Einstellungen **so lassen**.
4. **„Add environment variables“** aufklappen und drei Einträge anlegen:

   | Key | Value |
   |---|---|
   | `DISCOVERY_SECRET` | dein Discovery Secret |
   | `DISCOVERY_UI_URL` | `https://DEIN-GITHUB-NAME.github.io/discovery/` |
   | `DISC_NTFY_TOPIC` | ein ausgedachter, schwer erratbarer Name, z. B. `disc-anna-7k2p9x4q` |

5. **„Deploy“** klicken und 1–2 Minuten warten.
6. **Wichtig — öffentlich machen:** Neue Netlify-Projekte sind zunächst *privat* (nur mit Netlify-Login erreichbar),
   dann kann deine App das Backend nicht erreichen. Klick nach dem Deploy auf **„Make public“**. Findest du den Knopf
   nicht: Project configuration → General → Visitor access → Project visibility → **Public**.
   Keine Sorge: Ohne dein Secret beantwortet das Backend trotzdem keine Anfrage.
7. Oben steht jetzt deine Adresse, z. B. `https://lustiger-name-123.netlify.app` — notieren, das ist deine
   **Backend-Adresse**. (Beim „Make public“ kannst du das Projekt auch umbenennen; dann gilt die neue Adresse.)

### Schritt 4 — Oberfläche einschalten
1. In deinem GitHub-Repo: **Settings → Pages** → bei „Source“ **„GitHub Actions“** wählen.
2. Oben auf **Actions** → links **„Deploy to GitHub Pages“** → rechts **„Run workflow“** → grüner Knopf.
3. Nach ca. 1 Minute ist deine App da: `https://DEIN-GITHUB-NAME.github.io/discovery/`

### Schritt 5 — Automatik einschalten
Im Repo: **Settings → Secrets and variables → Actions**.

1. Reiter **„Secrets“** → **„New repository secret“**, zweimal:
   - Name `DISCOVERY_BACKEND_URL`, Wert = deine Backend-Adresse aus Schritt 3
   - Name `DISCOVERY_SECRET`, Wert = dein Discovery Secret
2. Reiter **„Variables“** → **„New repository variable“**:
   - Name `DISCOVERY_ENABLED`, Wert `true`

   Erst damit sammeln die Abläufe im Hintergrund täglich neue Titel, frischen Kurse auf und pflegen die Watchlist.
3. Erste Daten holen: **Actions** → **„Adapter – TradingView Screener“** → **„Run workflow“**. Nach ein paar Minuten
   liegen Titel in deiner Inbox.

### Schritt 6 — App verbinden (gilt auch für Weg A, ebenso Schritt 7)
1. Deine App öffnen: `https://DEIN-GITHUB-NAME.github.io/discovery/`
2. **Zahnrad (Einstellungen)** → „Backend-URL“ = Backend-Adresse, „Secret“ = Discovery Secret → **Speichern**.
3. Auf dem Handy dieselbe Adresse in Chrome öffnen, gleich einstellen, dann im Menü **„App installieren“**.

Die Einstellungen bleiben nur auf dem jeweiligen Gerät — auf jedem Gerät einmal eintragen.

### Schritt 7 — Push-Alarme aufs Handy (ntfy)
1. App **ntfy** installieren (Play Store / App Store, kostenlos, ohne Konto).
2. In ntfy auf **„+“** tippen, dein Topic aus Schritt 3 eintragen (exakt gleich geschrieben) → „Subscribe“.
3. Android: ntfy Benachrichtigungen erlauben und in den Handy-Einstellungen die **Akku-Optimierung für ntfy
   ausschalten** — sonst kommen Alarme verspätet oder erst beim Öffnen der App.
4. Testen: im Browser `https://ntfy.sh/DEIN-TOPIC` öffnen, unten „Test“ eintippen und senden — die Nachricht muss
   aufs Handy kommen.
5. Alarme legst du in der Discovery App an (Glocke in der Tabellenzeile). Geprüft wird werktags alle 20 Minuten.

Dein Topic ist wie ein Passwort: Wer den Namen kennt, kann deine Alarme mitlesen. Darum zufällig wählen und nicht teilen.

---

## Gut zu wissen
- **Netlify-Kosten:** Der kostenlose Plan hat ein monatliches Credit-Budget. Jeder Deploy (also jede Änderung am
  Repo) und jeder Backend-Aufruf zählt. Normale Nutzung passt hinein; den Live-Ticker im Monitor nur bei Bedarf laufen
  lassen. Verbrauch: Netlify → Team → Usage. Ist das Budget aufgebraucht, pausiert das Backend bis zum Monatsende.
- **Auto-Rotation** (wählt täglich die besten 50 Titel für die Watchlist) startet im **Probelauf** und verschiebt
  nichts. Scharf schalten: Monitor → Reiter „Rotation“.
- **Optional:** kostenloser Key von twelvedata.com für US-Kerzencharts (in der App unter Einstellungen und als
  GitHub-Secret `TWELVEDATA_API_KEY`). Google-Drive-Berichte und Dossiers: `docs/DOSSIER.md`.
- **Branchen ausschließen:** `tools/auto-rotation/exclusions.json` (startet leer).
- **Updates:** Deine Kopie ist eigenständig; neue Funktionen der Vorlage kommen nicht automatisch dazu.

## Wenn etwas hakt
| Problem | Lösung |
|---|---|
| App lädt nichts, Prüfung meldet „privat“ | Netlify-Projekt öffentlich machen (Schritt 3, Punkt 6) |
| App zeigt „Backend nicht erreichbar“ | Backend-Adresse ohne `/api` am Ende eintragen; in Netlify unter „Deploys“ prüfen, ob der letzte Deploy grün ist |
| „Unauthorized“ / 401 | Secret in App, Netlify und GitHub vergleichen. Nach Änderung in Netlify: Deploys → „Trigger deploy“ |
| App-Adresse zeigt 404 | Schritt 4 wiederholen (Pages-Quelle „GitHub Actions“, dann Workflow starten) |
| Inbox bleibt leer | Actions → Lauf des Adapters öffnen; rot = Secrets aus Schritt 5 prüfen |
| Keine Push-Nachrichten | Topic in Netlify (`DISC_NTFY_TOPIC`) und in ntfy exakt gleich? Akku-Optimierung für ntfy aus? Nach Ändern der Variable in Netlify: Deploys → „Trigger deploy“ |

Mit Terminal prüft ein Befehl alles auf einmal:
`node tools/setup/check.mjs --backend <Backend-Adresse> --secret <Secret> --ui <App-Adresse> --topic <ntfy-Topic>`

Hinweis: Die App ist ein Recherche-Werkzeug, keine Anlageberatung.
