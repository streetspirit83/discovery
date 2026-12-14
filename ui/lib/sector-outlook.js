/**
 * Sektor-Outlook mit KI-Score (seit 14.12.2026) – Logik und Speicher für die Sektor-Map.
 *
 * Ablauf: Die App baut einen Prompt (alle Sektoren, oder ein Sektor mit seinen Sub-Sektoren) für einen Zeitraum
 * (1M/3M/6M/12M). Die KI schreibt je Eintrag einen Ausblick und einen **Score 0–100** für die erwartete Performance
 * relativ zum Weltaktienmarkt (50 = neutral) und endet mit einem Link
 *   …/discovery/#sscore=<Zeitraum>;<Datum>;<Umfang>;<code>:<score>,…
 * Der Link landet über `parseScoreHash` als **Lauf** in der App (`addRun`). Je Eintrag steht ein kurzer, fester
 * Code (`sectorCode`, FNV-1a über den Baum-Schlüssel Sektor bzw. Sektor␁Sub-Sektor), damit die KI keine Namen in
 * die URL schreiben muss und jedes Gerät die Codes gegen seine eigenen Titel auflöst.
 * Zu jedem Lauf merkt sich die App die Schlusskurse der betroffenen Titel (`closes`); daraus misst `realizedSince`
 * später die tatsächliche Entwicklung (Median der Titel). Gibt es schon Scores im Umfang, nimmt der nächste Prompt
 * sie samt seitheriger Entwicklung mit und verlangt eine Prüfung (Verifikation).
 *
 * Speicher: localStorage `discovery_sector_outlook` {runs:[…]} (höchstens `MAX_RUNS`), dazu bestmöglich der
 * STATE-Blob `sector_outlook` (geräteübergreifend, sobald das Backend ihn kennt; sonst still nur das Gerät).
 */

import { median, perfOf } from './market-scope.js?v=20261116d';

export const OUT_HORIZONS = [
  { key: '1M', label: '1 Monat', months: 1, acc: 'den nächsten Monat', dat: 'im nächsten Monat' },
  { key: '3M', label: '3 Monate', months: 3, acc: 'die nächsten 3 Monate', dat: 'in den nächsten 3 Monaten' },
  { key: '6M', label: '6 Monate', months: 6, acc: 'die nächsten 6 Monate', dat: 'in den nächsten 6 Monaten' },
  { key: '12M', label: '12 Monate', months: 12, acc: 'die nächsten 12 Monate', dat: 'in den nächsten 12 Monaten' },
];
export const APP_URL = 'https://streetspirit83.github.io/discovery/';
const LS_KEY = 'discovery_sector_outlook';
const BLOB = 'sector_outlook';
const MAX_RUNS = 24;   // je Lauf die Schlusskurse der Titel (~12 KB bei „alle Sektoren“)

/** Fester Kurzcode (5 Zeichen, base36) für einen Baum-Schlüssel. */
export function sectorCode(key) {
  let h = 0x811c9dc5;
  for (const ch of String(key)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36).padStart(7, '0').slice(-5);
}

/** `#sscore=3M;2026-12-14;all;ab12c:72,…` → { horizon, date, scope, scores:{code:score} } oder null. */
export function parseScoreHash(hash) {
  const m = /[#&]sscore=([^&#]+)/.exec(String(hash ?? ''));
  if (!m) return null;
  let raw = m[1];
  try { raw = decodeURIComponent(raw); } catch { /* bleibt roh */ }
  const [hz, date, scope, list] = raw.split(';');
  const horizon = OUT_HORIZONS.find((h) => h.key === String(hz ?? '').toUpperCase())?.key;
  if (!horizon || !list) return null;
  const scores = {};
  for (const part of list.split(',')) {
    const [code, val] = part.split(':');
    const v = Number(String(val ?? '').replace(',', '.'));
    if (/^[0-9a-z]{5}$/.test(code ?? '') && Number.isFinite(v)) scores[code] = Math.max(0, Math.min(100, Math.round(v)));
  }
  if (!Object.keys(scores).length) return null;
  return { horizon, date: /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') ? date : null, scope: scope || 'all', scores };
}

/** Codes eines Laufs gegen die Baum-Schlüssel auflösen → { key: score } plus nicht erkannte Codes. */
export function resolveScores(scores, keys) {
  const byCode = new Map([...keys].map((k) => [sectorCode(k), k]));
  const out = {}; const unknown = [];
  for (const [code, v] of Object.entries(scores)) {
    const k = byCode.get(code);
    if (k) out[k] = v; else unknown.push(code);
  }
  return { scores: out, unknown };
}

/** Tatsächliche Entwicklung seit dem Lauf: Median (Kurs heute / Kurs damals − 1) über die Titel, in %. */
export function realizedSince(run, items) {
  const vals = [];
  for (const c of items ?? []) {
    const then = run?.closes?.[c.id];
    const now = Number(c?.tv_data?.close);
    if (then > 0 && now > 0) vals.push((now / then - 1) * 100);
  }
  return vals.length ? { pct: median(vals), n: vals.length } : null;
}

/** Urteil über einen Score und die seitherige Entwicklung. */
export function verdict(score, realized) {
  if (score == null || realized?.pct == null) return null;
  const r = realized.pct;
  if (score >= 55) return r > 0 ? 'hit' : r < -2 ? 'miss' : 'open';
  if (score <= 45) return r < 0 ? 'hit' : r > 2 ? 'miss' : 'open';
  return Math.abs(r) <= 3 ? 'hit' : 'open';
}

export const VERDICT_LABEL = { hit: 'bestätigt', miss: 'verfehlt', open: 'offen' };

/* ── Speicher ─────────────────────────────────────────────────────────────── */

function readLocal() {
  try { const j = JSON.parse(localStorage.getItem(LS_KEY) ?? 'null'); return Array.isArray(j?.runs) ? j.runs : []; }
  catch { return []; }
}
function writeLocal(runs) {
  try { localStorage.setItem(LS_KEY, JSON.stringify({ runs })); } catch { /* voll oder gesperrt */ }
}
const byTime = (a, b) => String(b.at).localeCompare(String(a.at));
function mergeRuns(a, b) {
  const m = new Map();
  for (const r of [...(a ?? []), ...(b ?? [])]) if (r?.id && !m.has(r.id)) m.set(r.id, r);
  return [...m.values()].sort(byTime).slice(0, MAX_RUNS);
}

export function loadRuns() { return readLocal().sort(byTime); }

/** Neuen Lauf speichern (lokal sofort, Blob bestmöglich). */
export async function addRun(run, client = null) {
  const runs = mergeRuns([run], readLocal());
  writeLocal(runs);
  if (client) await syncRuns(client);
  return runs;
}

let blobOk = null;   // null = unbekannt, false = Backend kennt den Blob (noch) nicht
/** Mit dem STATE-Blob abgleichen: zusammenführen, lokal speichern, zurückschreiben, wenn der Blob dahinter liegt. */
export async function syncRuns(client) {
  if (!client || blobOk === false) return loadRuns();
  try {
    const doc = await client.readBlob(BLOB);
    blobOk = true;
    const local = readLocal();
    const merged = mergeRuns(local, doc?.runs);
    writeLocal(merged);
    const remoteIds = new Set((doc?.runs ?? []).map((r) => r.id));
    if (merged.some((r) => !remoteIds.has(r.id))) {
      await client.writeBlob(BLOB, { ...(doc ?? {}), blob_type: BLOB, updated_at: new Date().toISOString(), runs: merged });
    }
    return merged;
  } catch (err) {
    if (/blob|type|400|unknown|invalid/i.test(err?.message ?? '')) blobOk = false;
    return loadRuns();
  }
}

/** Neuester Score je Schlüssel → { key: { score, run } } (jüngster Lauf gewinnt). */
export function latestScores(runs) {
  const out = {};
  for (const r of runs ?? []) for (const [k, v] of Object.entries(r.scores ?? {})) if (!(k in out)) out[k] = { score: v, run: r };
  return out;
}

/** Verlauf eines Schlüssels, neueste zuerst. */
export function historyOf(runs, key) {
  return (runs ?? []).filter((r) => r.scores && key in r.scores).map((r) => ({ run: r, score: r.scores[key] }));
}

/* ── Prompt ───────────────────────────────────────────────────────────────── */

const pct = (v) => (v == null ? 'n/a' : `${v > 0 ? '+' : ''}${v.toFixed(1)} %`);
const de = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

/**
 * @param {{ scope:'all'|object, nodes:object[], horizon:string, runs?:object[], date?:string }} p
 *   scope = 'all' oder der Sektor-Knoten; nodes = die zu bewertenden Knoten (Sektoren, bzw. Sektor + Sub-Sektoren)
 */
export function scoringPrompt({ scope, nodes, horizon, runs = [], date = new Date().toISOString().slice(0, 10) }) {
  const hz = OUT_HORIZONS.find((h) => h.key === horizon) ?? OUT_HORIZONS[1];
  const isAll = scope === 'all';
  const scopeTok = isAll ? 'all' : sectorCode(scope.key);
  const what = isAll ? 'alle Sektoren meiner Watchlist' : `den Sektor „${scope.name}“ und seine Sub-Sektoren`;
  const latest = latestScores(runs);
  const lines = nodes.map((n) => {
    const m1 = median(n.items.map((c) => perfOf(c, 'perf_1m')));
    const m3 = median(n.items.map((c) => perfOf(c, 'perf_3m')));
    const label = n.level === 'sub' ? `${n.name} (Sub-Sektor von ${n.sector})` : n.name;
    return `${sectorCode(n.key)} | ${label} | ${n.n} Titel, Median 1M ${pct(m1)}, 3M ${pct(m3)}`;
  });
  const prev = nodes.map((n) => {
    const l = latest[n.key];
    if (!l) return null;
    const real = realizedSince(l.run, n.items);
    return `${sectorCode(n.key)} | ${n.name}: Score ${l.score} (Zeitraum ${l.run.horizon}, vom ${de(l.run.date ?? l.run.at)})`
      + ` · seitdem tatsächlich ${real ? `${pct(real.pct)} (Median von ${real.n} Titeln)` : 'nicht messbar'}`;
  }).filter(Boolean);
  const slots = nodes.map((n) => `${sectorCode(n.key)}:50`).join(',');
  return [
    `Erstelle einen Outlook für ${what} für ${hz.acc} (Stand ${de(date)}).`,
    'Nutze aktuelle Webquellen und nenne je Aussage Quelle und Datum. Antworte auf Deutsch, knapp und konkret.',
    '',
    'Für jeden Eintrag der Liste unten:',
    `– Ausblick: 2–3 Sätze zu Treibern, Risiken und Katalysatoren ${hz.dat}.`,
    `– Score 0–100 für die erwartete Performance in diesem Zeitraum relativ zum breiten Weltaktienmarkt (MSCI World): 50 = im Markt, ab 70 = deutliche Outperformance, bis 30 = deutliche Underperformance.`,
    ...(prev.length ? [
      '',
      'Es gibt frühere Bewertungen. Prüfe zuerst jede davon gegen die seitherige Entwicklung: bestätigt, verfehlt oder noch offen – und warum? Begründe jede Änderung um mehr als 10 Punkte.',
      ...prev,
    ] : []),
    '',
    'Liste (Code | Name | meine Titel):',
    ...lines,
    '',
    'Schreibe am Ende eine kompakte Tabelle (Name, Score, Tendenz ↑/→/↓, Kernaussage in einem Satz).',
    `Danach genau diesen Markdown-Link, ersetze nur die Zahl hinter jedem Code durch deinen Score (ganze Zahl), ohne Leerzeichen: [Scores in Discovery übernehmen](${APP_URL}#sscore=${hz.key};${date};${scopeTok};${slots})`,
  ].join('\n');
}
