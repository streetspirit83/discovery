#!/usr/bin/env node
/**
 * make-blank.mjs — erzeugt aus diesem Repo eine **Blanko-Fassung** der Discovery App für andere Nutzer.
 *
 * Fasst das Live-Repo NICHT an: kopiert alle eingecheckten Dateien nach <ziel>, entfernt dort alles, was an
 * David gebunden ist (Merkliste, ntfy-Topic, Drive-Ordner, Repo-/App-URLs, Android-App-ID, Ausschlussliste),
 * macht die geplanten Actions abschaltbar (Variable DISCOVERY_ENABLED) und legt SETUP.md + README.md an.
 * Jede Ersetzung muss genau greifen – sonst bricht das Skript ab (so fällt auf, wenn sich der Code verschoben hat).
 *
 *   node tools/template/make-blank.mjs /tmp/discovery-blank
 */
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = resolve(process.argv[2] || '/tmp/discovery-blank');
// Öffentliches Vorlage-Repo, auf das SETUP.md / AI_SETUP.md verweisen (Export-Workflow setzt es aus vars.TEMPLATE_REPO).
const TEMPLATE_REPO = process.env.TEMPLATE_REPO || 'streetspirit83/discovery-blank';

/* Nicht in die Blanko-Fassung */
const SKIP = [
  /^tools\/template\//,
  /^\.github\/workflows\/export-template\.yml$/,
  /__pycache__\//,
  /\.pyc$/,
];

/* ── 1. Kopieren ─────────────────────────────────────────────────────────── */
if (existsSync(OUT)) {
  for (const e of readdirSync(OUT)) if (e !== '.git') rmSync(join(OUT, e), { recursive: true, force: true });
}
const files = execSync('git ls-files', { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean)
  .filter((f) => !SKIP.some((re) => re.test(f)));
for (const f of files) {
  mkdirSync(dirname(join(OUT, f)), { recursive: true });
  copyFileSync(join(ROOT, f), join(OUT, f));
}

/* ── 2. Gezielte Ersetzungen (müssen greifen) ───────────────────────────── */
const read = (f) => readFileSync(join(OUT, f), 'utf8');
const write = (f, s) => writeFileSync(join(OUT, f), s);
function patch(file, from, to) {
  const src = read(file);
  const hit = typeof from === 'string' ? src.includes(from) : from.test(src);
  if (!hit) throw new Error(`Ersetzung greift nicht mehr: ${file} :: ${from}`);
  write(file, typeof from === 'string' ? src.split(from).join(to) : src.replace(from, to));
}

// App-URL im Browser selbst ableiten (eigene GitHub-Pages-Adresse), überschreibbar per localStorage.
patch('ui/lib/quick-take-prompt.js',
  "const APP_URL = 'https://streetspirit83.github.io/discovery/';",
  "const APP_URL = (typeof localStorage !== 'undefined' && localStorage.getItem('discovery_app_url'))\n" +
  "  || (typeof location !== 'undefined' ? new URL('./', location.href.split('#')[0]).href : '');");
patch('ui/components/markets-modal.js',
  /const MARKETS_URL = 'https:\/\/streetspirit83\.github\.io\/discovery\/markets\/(\?v=[0-9a-z]+)';/,
  "const MARKETS_URL = new URL('../markets/$1', import.meta.url).href;");

// GitHub-Repo für „Adapter starten“: aus <user>.github.io/<repo> ableiten.
patch('ui/lib/adapter-trigger.js',
  "localStorage.getItem('discovery_github_repo') || 'streetspirit83/discovery'",
  "localStorage.getItem('discovery_github_repo') || (() => {\n" +
  "  const m = location.hostname.match(/^([^.]+)\\.github\\.io$/); const p = location.pathname.split('/')[1];\n" +
  "  return m && p ? `${m[1]}/${p}` : '';\n})()");

// Merkliste (Davids Trading-Tagebuch) abklemmen: leeres Portfolio statt Fehler.
patch('ui/lib/merkliste-import.js',
  "const MERKLISTE_BLOB_URL = 'https://merkliste-app.netlify.app/.netlify/functions/blob';",
  "// Optional: Blob-URL einer eigenen Merkliste-Instanz. Leer = kein Portfolio, Stern-Schutz nur über die App.\n" +
  "const MERKLISTE_BLOB_URL = '';");
patch('ui/lib/merkliste-import.js',
  "export async function fetchMerklisteEntries({ backendUrl, secret }) {\n",
  "export async function fetchMerklisteEntries({ backendUrl, secret }) {\n" +
  "  if (!MERKLISTE_BLOB_URL) return { bySym: new Map(), byName: new Map(), byToken: new Map(), tickers: [], savedAt: null };\n");
patch('ui/components/portfolio-modal.js',
  "export const MERKLISTE_URL = 'https://merkliste-app.netlify.app/';",
  "export const MERKLISTE_URL = '';");
patch('ui/components/portfolio-modal.js',
  /(<a class="pm-ico" id="mk" href="\$\{MERKLISTE_URL\}"[^\n]*?<\/a>)/,
  "${MERKLISTE_URL ? `$1` : ''}");
patch('ui/components/candidate-detail.js',
  "const MK_URL = 'https://merkliste-app.netlify.app/';",
  "const MK_URL = '';");

// Backend: alles Persönliche nur noch über Netlify-Umgebungsvariablen.
patch('netlify-backend/netlify/functions/check-alerts.js',
  "process.env.DISC_NTFY_TOPIC || 'disc-alerts-q4w8r2v'",
  "process.env.DISC_NTFY_TOPIC || ''");
patch('netlify-backend/netlify/functions/check-alerts.js',
  "const MERKLISTE_BLOB_URL = 'https://merkliste-app.netlify.app/.netlify/functions/blob';",
  "const MERKLISTE_BLOB_URL = process.env.MERKLISTE_BLOB_URL || '';");
patch('netlify-backend/netlify/functions/check-alerts.js',
  "async function fetchMerklisteMap() {\n",
  "async function fetchMerklisteMap() {\n  if (!MERKLISTE_BLOB_URL) return null;\n");
patch('netlify-backend/netlify/functions/lib/notify.js',
  "export async function sendNtfy(topic, { title, message, pushColor = null, priority = null, click = null, actions = null }) {\n",
  "export async function sendNtfy(topic, { title, message, pushColor = null, priority = null, click = null, actions = null }) {\n" +
  "  if (!topic) { console.warn('[ntfy] DISC_NTFY_TOPIC fehlt – Push übersprungen'); return false; }\n");
patch('netlify-backend/netlify/functions/lib/push-composer.js',
  "export const DISCOVERY_URL = 'https://streetspirit83.github.io/discovery/';",
  "export const DISCOVERY_URL = process.env.DISCOVERY_UI_URL || '';");
patch('netlify-backend/netlify/functions/dossier-trigger.js', "process.env.GH_REPO || 'streetspirit83/discovery'", "process.env.GH_REPO || ''");
patch('netlify-backend/netlify/functions/research.js', "process.env.GH_REPO || 'streetspirit83/discovery'", "process.env.GH_REPO || ''");

// Tools/Actions: keine Davids-Defaults.
patch('tools/dossier/run.mjs', "env('DISCOVERY_UI_URL', 'https://streetspirit83.github.io/discovery/')", "env('DISCOVERY_UI_URL', '')");
patch('tools/diag/startup-bench.mjs', "process.env.DISCOVERY_UI_URL || 'https://streetspirit83.github.io/discovery/'", "process.env.DISCOVERY_UI_URL || ''");
for (const wf of ['dossier.yml', 'monitor-report.yml', 'indices-snapshot.yml']) {
  patch(`.github/workflows/${wf}`, /\s*\|\|\s*'(?:[A-Za-z0-9_-]{20,}|https:\/\/streetspirit83[^']*)'/g, '');
}
patch('android-app/capacitor.config.json', 'streetspirit83.discovery', 'app.discovery.workspace');

// Ausschlussliste leer (persönliche Anlage-Vorlieben).
{
  const f = 'tools/auto-rotation/exclusions.json';
  const j = JSON.parse(read(f));
  if (!j.groups) throw new Error('exclusions.json: Feld groups fehlt');
  j.groups = {};
  write(f, JSON.stringify(j, null, 2) + '\n');
}

/* ── 3. Geplante Actions abschaltbar: laufen erst mit Repo-Variable DISCOVERY_ENABLED=true ── */
const GATE = "    if: ${{ github.event_name != 'schedule' || vars.DISCOVERY_ENABLED == 'true' }}";
for (const wf of readdirSync(join(OUT, '.github/workflows'))) {
  if (wf === 'deploy-pages.yml') continue;               // UI soll sofort deployen
  const f = `.github/workflows/${wf}`;
  const lines = read(f).split('\n');
  if (!lines.some((l) => /^\s*schedule:/.test(l))) continue;
  const out = []; let inJobs = false;
  for (const l of lines) {
    if (/^jobs:\s*$/.test(l)) inJobs = true;
    else if (/^\S/.test(l)) inJobs = false;
    out.push(l);
    if (inJobs && /^  [A-Za-z0-9_-]+:\s*$/.test(l)) out.push(GATE);
  }
  write(f, out.join('\n'));
}

/* ── 4. Doku und Kommentare: persönliche Links neutralisieren, README + SETUP ── */
const TEXT = /\.(md|js|mjs|json|yml|yaml|py|toml|html|css|txt)$/;
for (const f of files.filter((x) => TEXT.test(x) && !x.endsWith('scrape-proxy.js'))) {
  if (!existsSync(join(OUT, f))) continue;
  const src = read(f);
  const s = src
    .replace(/https:\/\/claude\.ai\/artifact\/[A-Za-z0-9]+/g, '(eigenes Claude-Artefakt)')
    .replace(/streetspirit83\.github\.io\/discovery/g, '<user>.github.io/<repo>')
    .replace(/streetspirit83\/[A-Za-z0-9_-]+/g, '<user>/<repo>')
    .replace(/merkliste-app\.netlify\.app/g, '<merkliste>.netlify.app')
    .replace(/0B_5gQxQZ0ZHQ[A-Za-z0-9_-]+|1V9z1QYbwgWhAx[A-Za-z0-9_-]+/g, '<ordner-id>');
  if (s !== src) write(f, s);
}
// Eigene Dateien der Vorlage (README, SETUP, AI_SETUP, Setup-Check) aus tools/template/extra/ — {{TEMPLATE_REPO}} ersetzt.
const EXTRA = join(ROOT, 'tools/template/extra');
const copyExtra = (rel = '') => {
  for (const e of readdirSync(join(EXTRA, rel), { withFileTypes: true })) {
    const r = join(rel, e.name);
    if (e.isDirectory()) { copyExtra(r); continue; }
    mkdirSync(dirname(join(OUT, r)), { recursive: true });
    write(r, readFileSync(join(EXTRA, r), 'utf8').replaceAll('{{TEMPLATE_REPO}}', TEMPLATE_REPO));
  }
};
copyExtra();

// CLAUDE.md: Einstieg für KI-Assistenten in einer frischen Instanz; Davids Push-Freigabe gilt hier nicht.
patch('CLAUDE.md', '# Discovery Workspace – Claude Code Notes\n',
  '# Discovery Workspace – Claude Code Notes\n\n' +
  '## Neue Instanz einrichten\n' +
  'Will der Nutzer die App einrichten (oder fehlen Backend/Secrets noch), folge **`AI_SETUP.md`** Schritt für Schritt ' +
  'und prüfe am Ende mit `node tools/setup/check.mjs`. Secrets nie im Chat abfragen oder ausgeben.\n');
patch('CLAUDE.md', /### Always promote finished work to `main` yourself — don't ask\n[\s\S]*?(?=\nPushing to `main`)/,
  '### Änderungen an `main`\nVor einem Push auf `main` den Nutzer fragen, ausser er hat das ausdrücklich dauerhaft freigegeben.\n');

// Abschnitt über diesen Generator gehört nicht in die Vorlage.
patch('CLAUDE.md', /\n## Blanko-Vorlage für andere Nutzer[\s\S]*$/, '\n');

/* ── 5. Prüfung: keine Reste ────────────────────────────────────────────── */
const left = execSync(
  `grep -rnIE "streetspirit83|merkliste-app\\.netlify|disc-alerts-q4w8r2v|0B_5gQxQZ0ZHQ|1V9z1QYbwgWhAx" . --exclude-dir=.git || true`,
  { cwd: OUT, encoding: 'utf8' }).trim();
// Erlaubt: Proxy-Allowlist (schadet nicht) — alles andere ist ein Fehler.
const RESIDUE = /streetspirit83|merkliste-app\.netlify|disc-alerts-q4w8r2v|0B_5gQxQZ0ZHQ|1V9z1QYbwgWhAx/;
const bad = left.split('\n').filter((l) => l && !l.includes('scrape-proxy.js') && RESIDUE.test(l.replaceAll(TEMPLATE_REPO, '')));
if (bad.length) { console.error('Persönliche Reste gefunden:\n' + bad.join('\n')); process.exit(1); }
console.log(`Blanko-Fassung: ${files.length} Dateien → ${OUT}`);
