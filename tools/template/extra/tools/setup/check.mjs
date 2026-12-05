#!/usr/bin/env node
/**
 * check.mjs — prüft, ob eine Discovery-Instanz vollständig eingerichtet ist.
 *
 *   node tools/setup/check.mjs --backend https://mein-discovery.netlify.app --secret <DISCOVERY_SECRET> \
 *        [--ui https://<name>.github.io/<repo>/] [--repo <name>/<repo>] [--topic <ntfy-Topic>]
 *
 * Alternativ über Umgebungsvariablen DISCOVERY_BACKEND_URL, DISCOVERY_SECRET, DISCOVERY_UI_URL, GH_REPO, NTFY_TOPIC.
 * Ändert nichts, liest nur — einzige Ausnahme: mit --topic geht eine Test-Push-Nachricht an ntfy. Gibt je Punkt ✓ / ✗ / – (übersprungen) mit einem Hinweis zur Behebung aus.
 */
import { execSync } from 'node:child_process';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
const BACKEND = (arg('backend') || process.env.DISCOVERY_BACKEND_URL || '').replace(/\/$/, '');
const SECRET = arg('secret') || process.env.DISCOVERY_SECRET || '';
const UI = arg('ui') || process.env.DISCOVERY_UI_URL || '';
const REPO = arg('repo') || process.env.GH_REPO || '';
const TOPIC = arg('topic') || process.env.NTFY_TOPIC || '';

let fails = 0;
const ok = (m) => console.log(`✓ ${m}`);
const bad = (m, fix) => { fails++; console.log(`✗ ${m}\n    → ${fix}`); };
const skip = (m) => console.log(`– ${m}`);

async function post(path, body, secret = SECRET) {
  const res = await fetch(`${BACKEND}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
    body: JSON.stringify(body),
  });
  let json = null; try { json = await res.json(); } catch { /* kein JSON */ }
  return { status: res.status, json };
}

console.log('Discovery Setup-Check\n');

/* 1. Backend */
if (!BACKEND || !SECRET) {
  bad('Backend-URL oder Secret fehlt', 'Aufruf mit --backend <Netlify-Adresse> --secret <DISCOVERY_SECRET>');
} else {
  try {
    const r = await post('/api/storage', { op: 'read', blob_type: 'inbox' });
    if (r.json == null) bad(`Netlify-Projekt ist privat oder Adresse falsch (HTTP ${r.status}, keine JSON-Antwort)`, 'Netlify → Projekt → „Make public“ (bzw. Project configuration → General → Visitor access → Project visibility: Public)');
    else if (r.status === 401) bad('Backend erreichbar, Secret falsch', 'DISCOVERY_SECRET in Netlify und hier vergleichen; nach Änderung in Netlify neu deployen');
    else if (r.status === 404) bad('Backend antwortet 404', 'Netlify-Deploy prüfen: Basisordner netlify-backend, Deploy erfolgreich?');
    else if (r.json?.ok) ok(`Backend + Secret ok (Inbox: ${r.json.data?.candidates?.length ?? 0} Titel)`);
    else bad(`Backend-Fehler (HTTP ${r.status})`, 'Netlify → Deploys → Function-Logs „storage“ ansehen');
    const wrong = await post('/api/storage', { op: 'read', blob_type: 'inbox' }, 'falsch-' + Date.now());
    if (wrong.status === 401) ok('Backend lehnt falsches Secret ab');
    else bad('Backend nimmt jedes Secret an', 'Umgebungsvariable DISCOVERY_SECRET in Netlify setzen und neu deployen');
  } catch (e) {
    bad(`Backend nicht erreichbar (${e.message})`, 'Netlify-Adresse prüfen (https://…netlify.app, ohne /api am Ende)');
  }

  /* 2. Datenquelle über den Proxy */
  try {
    const r = await post('/api/scrape-proxy', {
      url: 'https://scanner.tradingview.com/america/scan', method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { symbols: { tickers: ['NASDAQ:AAPL'] }, columns: ['close'] },
    });
    if (r.json?.ok && r.json.status === 200) ok('Datenabruf über den Proxy (TradingView) ok');
    else bad(`Proxy liefert keine Daten (HTTP ${r.status}/${r.json?.status ?? '?'})`, 'Netlify → Function-Logs „scrape-proxy“ ansehen');
  } catch (e) { bad(`Proxy-Fehler (${e.message})`, 'Netlify-Deploy prüfen'); }
}

/* 3. Push-Nachrichten (ntfy) */
if (!TOPIC) skip('Push nicht geprüft (--topic <dein ntfy-Topic> schickt eine Test-Nachricht)');
else {
  try {
    const res = await fetch('https://ntfy.sh/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: TOPIC, title: 'Discovery: Test-Push', message: 'Wenn du das liest, kommen deine Alarme an. ✓', priority: 4 }),
    });
    if (res.ok) ok(`Test-Push an „${TOPIC}“ gesendet — ist er auf dem Handy angekommen?`);
    else bad(`ntfy antwortet HTTP ${res.status}`, 'Topic-Name prüfen (nur Buchstaben, Ziffern, - und _)');
  } catch (e) { bad(`ntfy nicht erreichbar (${e.message})`, 'Internetverbindung prüfen'); }
}

/* 4. Oberfläche */
if (!UI) skip('Oberfläche nicht geprüft (--ui https://<name>.github.io/<repo>/)');
else {
  try {
    const res = await fetch(UI);
    const html = await res.text();
    if (res.ok && /Discovery/i.test(html)) ok(`Oberfläche erreichbar: ${UI}`);
    else bad(`Oberfläche antwortet HTTP ${res.status}`, 'Repo → Settings → Pages → Source „GitHub Actions“, dann Workflow „Deploy to GitHub Pages“ starten');
  } catch (e) { bad(`Oberfläche nicht erreichbar (${e.message})`, 'GitHub Pages aktivieren (SETUP.md, Schritt 4)'); }
}

/* 5. GitHub-Secrets/Variablen (nur mit gh CLI) */
let gh = false;
try { execSync('gh auth status', { stdio: 'ignore' }); gh = true; } catch { /* kein gh */ }
if (!gh || !REPO) skip('GitHub-Secrets nicht geprüft (braucht gh CLI und --repo <name>/<repo>)');
else {
  const names = (cmd) => { try { return execSync(`${cmd} -R ${REPO}`, { encoding: 'utf8' }).split('\n').map((l) => l.split('\t')[0]); } catch { return []; } };
  const secrets = names('gh secret list');
  for (const s of ['DISCOVERY_BACKEND_URL', 'DISCOVERY_SECRET']) {
    if (secrets.includes(s)) ok(`GitHub-Secret ${s} gesetzt`);
    else bad(`GitHub-Secret ${s} fehlt`, `gh secret set ${s} -R ${REPO}`);
  }
  const vars = names('gh variable list');
  if (vars.includes('DISCOVERY_ENABLED')) ok('Automatik eingeschaltet (DISCOVERY_ENABLED)');
  else skip(`Automatik noch aus — einschalten mit: gh variable set DISCOVERY_ENABLED -b true -R ${REPO}`);
}

console.log(fails ? `\n${fails} Punkt(e) offen.` : '\nAlles eingerichtet. Jetzt in der App unter Einstellungen Backend-URL und Secret eintragen.');
process.exit(fails ? 1 : 0);
