/**
 * Sektor-Outlook mit KI-Score (seit 14.12.2026) – Logik und Speicher für die Sektor-Map.
 *
 * Ablauf: Die App baut einen Prompt (alle Sektoren, oder ein Sektor mit seinen Sub-Sektoren). Eingaben je Eintrag sind
 * die Marktdaten (TV, alle Titel weltweit) und der Branchen-ETF samt Abstand zum MSCI World (`benchLine` in
 * sector-tree.js), nicht die eigenen Titel. Die KI schreibt je Eintrag einen Ausblick und **zwei Scores 0–100** (3 und
 * 12 Monate) für die erwartete Performance relativ zum Weltaktienmarkt (50 = neutral) und endet mit einem Link
 *   …/discovery/#sscore=3M-12M;<Datum>;<Umfang>;<code>:<score 3M>/<score 12M>,…
 * Ein Link ergibt zwei Läufe (je Zeitraum einer). Das alte Format mit einem Zeitraum (`3M;…;code:score`) gilt weiter.
 * Der Link landet über `parseScoreHash` als **Läufe** in der App (`addRun`). Je Eintrag steht ein kurzer, fester
 * Code (`sectorCode`, FNV-1a über den Baum-Schlüssel Sektor bzw. Sektor␁Sub-Sektor), damit die KI keine Namen in
 * die URL schreiben muss und jedes Gerät die Codes gegen seine eigenen Titel auflöst.
 * Die Scores liegen je Code (`codes`), aufgelöst wird beim Anzeigen gegen den aktuellen Baum. Die Prüfung misst die
 * Entwicklung seit dem Lauf am Branchen-ETF gegen den MSCI World (`realizedSince`, aus den ETF-Kursen am Lauf-Datum);
 * ohne ETF ersatzweise der Median der eigenen Titel (Schlusskurse `closes`, beim Übernehmen gemerkt). Gibt es schon
 * Scores im Umfang, nimmt der nächste Prompt sie samt seitheriger Entwicklung mit und verlangt eine Prüfung.
 *
 * Speicher: localStorage `discovery_sector_outlook` {runs:[…]} (höchstens `MAX_RUNS`), abgeglichen über den STATE-Blob
 * `views` (Feld `sector_outlook`), damit alle Geräte und Browser dieselben Scores sehen.
 */

import { median } from './market-scope.js?v=20261116d';
import { benchLine } from './sector-tree.js?v=20261214b';
import { etfSince, WORLD } from './sector-market.js?v=20261214a';

export const OUT_HORIZONS = [
  { key: '1M', label: '1 Monat', months: 1, acc: 'den nächsten Monat', dat: 'im nächsten Monat' },
  { key: '3M', label: '3 Monate', months: 3, acc: 'die nächsten 3 Monate', dat: 'in den nächsten 3 Monaten' },
  { key: '6M', label: '6 Monate', months: 6, acc: 'die nächsten 6 Monate', dat: 'in den nächsten 6 Monaten' },
  { key: '12M', label: '12 Monate', months: 12, acc: 'die nächsten 12 Monate', dat: 'in den nächsten 12 Monaten' },
];
/** Zeiträume der Sektor-Map: beide werden in einem Lauf bewertet, ein Schalter wechselt die Anzeige. */
export const VIEW_HORIZONS = OUT_HORIZONS.filter((h) => h.key === '3M' || h.key === '12M');
export const APP_URL = 'https://streetspirit83.github.io/discovery/';
const LS_KEY = 'discovery_sector_outlook';
const BLOB = 'views';   // Feld `sector_outlook` im STATE-Blob der Ansichts-Zähler
const MAX_RUNS = 24;   // je Lauf die Schlusskurse der Titel (~12 KB bei „alle Sektoren“)

/** Fester Kurzcode (5 Zeichen, base36) für einen Baum-Schlüssel. */
export function sectorCode(key) {
  let h = 0x811c9dc5;
  for (const ch of String(key)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36).padStart(7, '0').slice(-5);
}

/**
 * `#sscore=3M-12M;2026-12-14;all;ab12c:72/60,…` (neu) oder `#sscore=3M;2026-12-14;all;ab12c:72,…` (alt)
 * → { date, scope, sets:[{ horizon, codes:{code:score} }] } oder null.
 */
export function parseScoreHash(hash) {
  let txt = String(hash ?? '');
  try { txt = decodeURIComponent(txt.replace(/%(?![0-9a-f]{2})/gi, '%25')); } catch { /* bleibt roh */ }
  const m = /(?:[#&\s`/]|^)sscore=([^&#\s)\]>"'`]+)/i.exec(txt);
  if (!m) return null;
  let raw = m[1];
  try { raw = decodeURIComponent(raw); } catch { /* bleibt roh */ }
  const [hz, date, scope, list] = raw.split(';');
  const hzs = String(hz ?? '').toUpperCase().split(/[-+ ]/).map((k) => OUT_HORIZONS.find((h) => h.key === k)?.key ?? null);
  if (!list || !hzs.length || hzs.some((h) => !h)) return null;
  const sets = hzs.map((horizon) => ({ horizon, codes: {} }));
  for (const part of list.split(',')) {
    const [code, vals] = part.split(':');
    if (!/^[0-9a-z]{5}$/.test(code ?? '')) continue;
    String(vals ?? '').split('/').forEach((val, i) => {
      const v = Number(String(val).replace(',', '.'));
      if (sets[i] && String(val).trim() !== '' && Number.isFinite(v)) sets[i].codes[code] = Math.max(0, Math.min(100, Math.round(v)));
    });
  }
  const used = sets.filter((x) => Object.keys(x.codes).length);
  if (!used.length) return null;
  return { date: /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') ? date : null, scope: scope || 'all', sets: used };
}

/** Wie viele Codes eines Laufs im Baum vorkommen (für die Rückmeldung beim Übernehmen). */
export function countKnown(codes, keys) {
  const all = new Set([...keys].map(sectorCode));
  const n = Object.keys(codes).filter((c) => all.has(c)).length;
  return { known: n, unknown: Object.keys(codes).length - n };
}

/** Median (Kurs heute / Kurs damals − 1) der eigenen Titel, in %. */
function ownSince(run, items) {
  const vals = [];
  for (const c of items ?? []) {
    const then = run?.closes?.[c.id];
    const now = Number(c?.tv_data?.close);
    if (then > 0 && now > 0) vals.push((now / then - 1) * 100);
  }
  return vals.length ? { pct: median(vals), n: vals.length } : null;
}

/**
 * Tatsächliche Entwicklung eines Knotens seit dem Lauf: Branchen-ETF (sonst Median der eigenen Titel) und relativ zum
 * MSCI World → { pct, rel, world, src } oder null. `etf` = { sym } oder null.
 */
export function realizedSince(run, node, etf = null) {
  const day = run?.date ?? String(run?.at ?? '').slice(0, 10);
  const world = etfSince(WORLD.sym, day);
  const e = etf ? etfSince(etf.sym, day) : null;
  if (e != null) return { pct: e, rel: world != null ? e - world : null, world, src: etf.sym };
  const own = ownSince(run, node?.items);
  if (own) return { pct: own.pct, rel: world != null ? own.pct - world : null, world, src: `${own.n} Titel` };
  return null;
}

/** Urteil über einen Score und die seitherige Entwicklung (relativ zum MSCI World, sonst absolut). */
export function verdict(score, realized) {
  const r = realized?.rel ?? realized?.pct;
  if (score == null || r == null) return null;
  if (score >= 55) return r > 0 ? 'hit' : r < -2 ? 'miss' : 'open';
  if (score <= 45) return r < 0 ? 'hit' : r > 2 ? 'miss' : 'open';
  return Math.abs(r) <= 3 ? 'hit' : 'open';
}

export const VERDICT_LABEL = { hit: 'bestätigt', miss: 'verfehlt', open: 'offen' };

/* ── Speicher ─────────────────────────────────────────────────────────────── */

/* Ältere Läufe trugen `scores` je Baum-Schlüssel und einen Schlüssel als `scope`: auf Codes umstellen. */
function norm(r) {
  if (!r || r.codes) return r;
  const codes = {};
  for (const [k, v] of Object.entries(r.scores ?? {})) codes[sectorCode(k)] = v;
  const { scores, ...rest } = r;
  return { ...rest, codes, scope: !r.scope || r.scope === 'all' || /^[0-9a-z]{5}$/.test(r.scope) ? (r.scope || 'all') : sectorCode(r.scope) };
}
/* Fällt das Schreiben in localStorage aus (Speicher voll, gesperrt), gelten die Läufe dieser Sitzung aus dem Speicher
   und gehen trotzdem an den Server – vorher gingen sie dann still verloren. */
let memRuns = null;
function readLocal() {
  let local = [];
  try { const j = JSON.parse(localStorage.getItem(LS_KEY) ?? 'null'); if (Array.isArray(j?.runs)) local = j.runs.map(norm); }
  catch { /* unlesbar */ }
  return memRuns ? mergeRuns(memRuns, local) : local;
}
function writeLocal(runs) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify({ runs }));
    if (JSON.parse(localStorage.getItem(LS_KEY) ?? 'null')?.runs?.length !== runs.length) throw new Error('nicht gespeichert');
    memRuns = null;
    return true;
  } catch {
    memRuns = runs;   // voll oder gesperrt: in dieser Sitzung aus dem Speicher
    return false;
  }
}
const byTime = (a, b) => String(b.at).localeCompare(String(a.at));
function mergeRuns(a, b) {
  const m = new Map();
  for (const r of [...(a ?? []), ...(b ?? [])].map(norm)) if (r?.id && !m.has(r.id)) m.set(r.id, r);
  return [...m.values()].sort(byTime).slice(0, MAX_RUNS);
}

export function loadRuns() { return readLocal().sort(byTime); }

/** Neue Läufe speichern (lokal sofort, Blob bestmöglich). */
export async function addRun(run, client = null) {
  const runs = mergeRuns([run].flat(), readLocal());
  const local = writeLocal(runs);
  let remote = null;
  if (client) {
    const ids = [run].flat().map((r) => r.id);
    const merged = await syncRuns(client);
    remote = lastSyncOk && ids.every((id) => merged.some((r) => r.id === id));
  }
  return { runs: loadRuns(), local, remote };
}

/**
 * Mit dem Server abgleichen: Die Läufe liegen im STATE-Blob `views` unter `sector_outlook.runs` (den Blob schreibt nur die
 * App, `view-tracker.js` behält fremde Felder bei; so braucht es kein neues Backend). Zusammenführen, lokal speichern,
 * zurückschreiben, wenn der Server dahinter liegt. Schlägt etwas fehl, bleibt der lokale Stand.
 */
let lastSyncOk = false;
export async function syncRuns(client) {
  lastSyncOk = false;
  if (!client) return loadRuns();
  try {
    const doc = await client.readBlob(BLOB);
    const remote = doc?.sector_outlook?.runs ?? [];
    const merged = mergeRuns(readLocal(), remote);
    writeLocal(merged);
    const remoteIds = new Set(remote.map((r) => r.id));
    if (merged.some((r) => !remoteIds.has(r.id))) {
      const fresh = await client.readBlob(BLOB).catch(() => doc);   // kurz vor dem Schreiben neu lesen (Ansichts-Zähler)
      await client.writeBlob(BLOB, { ...(fresh ?? {}), blob_type: BLOB, updated_at: new Date().toISOString(),
        sector_outlook: { runs: mergeRuns(merged, fresh?.sector_outlook?.runs) } });
    }
    lastSyncOk = true;
    return merged;
  } catch {
    return loadRuns();
  }
}

/** Neuester Score je Code im Zeitraum → { code: { score, run } } (jüngster Lauf gewinnt). */
export function latestScores(runs, horizon) {
  const out = {};
  for (const r of runs ?? []) {
    if (horizon && r.horizon !== horizon) continue;
    for (const [c, v] of Object.entries(r.codes ?? {})) if (!(c in out)) out[c] = { score: v, run: r };
  }
  return out;
}

/** Verlauf eines Knotens (Baum-Schlüssel) im Zeitraum, neueste zuerst. */
export function historyOf(runs, key, horizon) {
  const c = sectorCode(key);
  return (runs ?? []).filter((r) => (!horizon || r.horizon === horizon) && r.codes && c in r.codes).map((r) => ({ run: r, score: r.codes[c] }));
}

/* ── Prompt ───────────────────────────────────────────────────────────────── */

const pct = (v) => (v == null ? 'n/a' : `${v > 0 ? '+' : ''}${v.toFixed(1)} %`);
const de = (iso) => (iso ? `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}` : '');

/**
 * @param {{ scope:'all'|object, nodes:object[], runs?:object[], bench?:(node)=>object, date?:string }} p
 *   scope = 'all' oder der Sektor-Knoten; nodes = die zu bewertenden Knoten (Sektoren, bzw. Sektor + Sub-Sektoren);
 *   bench(node) = { etf, ep, wp } für `benchLine` und die Prüfung (ETF, ETF-Performance, MSCI World)
 */
export function scoringPrompt({ scope, nodes, runs = [], bench = () => ({}), world = null, date = new Date().toISOString().slice(0, 10) }) {
  const isAll = scope === 'all';
  const scopeTok = isAll ? 'all' : sectorCode(scope.key);
  const what = isAll ? 'alle Sektoren des Aktienmarkts' : `den Sektor „${scope.name}“ und seine Sub-Sektoren`;
  const lines = nodes.map((n) => {
    const label = n.level === 'sub' ? `${n.name} (Sub-Sektor von ${n.sector})` : n.name;
    return `${sectorCode(n.key)} | ${label} | ${benchLine(n, bench(n))}`;
  });
  const prev = [];
  for (const h of VIEW_HORIZONS) {
    const latest = latestScores(runs, h.key);
    for (const n of nodes) {
      const l = latest[sectorCode(n.key)];
      if (!l) continue;
      const real = realizedSince(l.run, n, bench(n).etf);
      const seit = real ? `${pct(real.pct)} (${real.src})${real.rel != null ? `, relativ zum MSCI World ${pct(real.rel)}` : ''}` : 'nicht messbar';
      prev.push(`${sectorCode(n.key)} | ${n.name}: Score ${h.key} = ${l.score}, vom ${de(l.run.date ?? l.run.at)} · seitdem ${seit}`);
    }
  }
  const slots = nodes.map((n) => `${sectorCode(n.key)}:50/50`).join(',');
  return [
    `Erstelle einen Outlook für ${what} (Stand ${de(date)}), jeweils für die nächsten 3 Monate und die nächsten 12 Monate.`,
    'Nutze aktuelle Webquellen und nenne je Aussage Quelle und Datum. Antworte auf Deutsch, knapp und konkret.',
    '',
    'Für jeden Eintrag der Liste unten:',
    '– Ausblick: 2–3 Sätze zu Treibern, Risiken und Katalysatoren, kurzfristig (3 Monate) und auf Sicht von 12 Monaten.',
    '– Zwei Scores 0–100 für die erwartete Performance relativ zum breiten Weltaktienmarkt (MSCI World), einer für 3 Monate und einer für 12 Monate: 50 = im Markt, ab 70 = deutliche Outperformance, bis 30 = deutliche Underperformance.',
    'Die Daten je Eintrag sind die börsenwertgewichtete Performance aller Titel der Branche weltweit (TradingView) und der passende US-Branchen-ETF mit Abstand zum MSCI World. Nutze sie als Ausgangslage, nicht als Prognose.',
    world ? `Zum Vergleich ${WORLD.label}: 3M ${pct(world.p3)}, 12M ${pct(world.py)}.` : null,
    ...(prev.length ? [
      '',
      'Es gibt frühere Bewertungen. Prüfe zuerst jede davon gegen die seitherige Entwicklung: bestätigt, verfehlt oder noch offen – und warum? Begründe jede Änderung um mehr als 10 Punkte.',
      ...prev,
    ] : []),
    '',
    'Liste (Code | Name | Daten):',
    ...lines,
    '',
    'Schreibe am Ende eine kompakte Tabelle (Name, Score 3M, Score 12M, Tendenz ↑/→/↓, Kernaussage in einem Satz).',
    `Danach genau diesen Markdown-Link, ersetze nur die beiden Zahlen hinter jedem Code durch deine Scores (erst 3 Monate, dann 12 Monate, ganze Zahlen), ohne Leerzeichen: [Scores in Discovery übernehmen](${APP_URL}#sscore=3M-12M;${date};${scopeTok};${slots})`,
    'Wiederhole denselben Teil ab #sscore= zum Schluss noch einmal allein in einem Codeblock (ohne Link), damit er sich kopieren lässt.',
  ].filter((l) => l != null).join('\n');
}
