/**
 * Marktdaten für die Sektor-Map (seit 14.12.2026): Sektor- und Sub-Sektor-Performance aus dem ganzen Markt statt aus den
 * eigenen Titeln, plus Branchen-ETF als Benchmark.
 *
 * 1. **Markt (TV):** dieselbe Quelle und Rechnung wie der Markets-Reiter „Markets (TV)“ – TradingView-Scanner je Land in
 *    `MARKETS` (14 Märkte, nur Hauptlistings, Aktien), je Gruppe der börsenwertgewichtete Schnitt mit Kappung auf das
 *    10.–90. Perzentil (ab 5 Werten). Anders als dort wird der Börsenwert über `fundamental_currency_code` grob in USD
 *    umgerechnet (`USD_PER`), damit SEK-/NOK-Titel nicht zehnfach zählen. Gruppen = TV `sector` und `industry`
 *    (= `sector` / `sub_sector` der Kandidaten). Ergebnis nur als Aggregat in localStorage `discovery_sector_market`,
 *    gültig `TTL_MS` (12 h); ein Abruf kostet eine Proxy-Runde je Markt.
 * 2. **ETF:** Branchen-ETF je Sektor bzw. Sub-Sektor (`sectorEtf` aus sector-context.js, US-SPDR/iShares), dazu
 *    MSCI World (URTH) als Weltmarkt. Kurse über `fetchEtfBars` (Yahoo 1 J, eine Runde je ETF und Sitzung).
 *    Daraus 3M/12M und die Entwicklung seit einem Datum (`etfSince`, für die Prüfung früherer KI-Scores).
 */

import { runScreen } from './tv-screener.js?v=20261123a';
import { MARKETS } from './tv-fields.js?v=20261123a';
import { USD_PER } from './rankings-filter.js?v=20261126a';
import { sectorEtf } from './sector-context.js?v=20261205s';
import { fetchEtfBars } from './sector-etf-fetch.js?v=20261205s';

const LS_KEY = 'discovery_sector_market';
export const TTL_MS = 12 * 3600 * 1000;
const COLUMNS = ['sector', 'industry', 'Perf.1M', 'Perf.3M', 'Perf.6M', 'Perf.Y', 'market_cap_basic', 'fundamental_currency_code'];
// d[0]=sector d[1]=industry d[2]=1M d[3]=3M d[4]=6M d[5]=1Y d[6]=mcap d[7]=Währung des Börsenwerts
const PERF = [['p1', 2], ['p3', 3], ['p6', 4], ['py', 5]];
export const WORLD = { sym: 'URTH', label: 'MSCI World (URTH)' };
export const SEP = '\u0001';

/* ── Aggregation ──────────────────────────────────────────────────────────── */

function bounds(vals) {
  if (vals.length < 5) return null;
  const s = [...vals].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
  return { lo: q(0.10), hi: q(0.90) };
}

/** Gruppe → { n, cap (USD), p1, p3, p6, py } (gekappt, börsenwertgewichtet). Zeilen: { w, p1, p3, p6, py }. */
export function aggregate(rows) {
  const out = { n: rows.length, cap: rows.reduce((s, r) => s + (r.w || 0), 0) };
  for (const [k] of PERF) {
    const b = bounds(rows.map((r) => r[k]).filter((v) => v != null));
    let sw = 0, swp = 0;
    for (const r of rows) {
      let p = r[k];
      if (p == null || !(r.w > 0)) continue;
      if (b) p = Math.min(b.hi, Math.max(b.lo, p));
      sw += r.w; swp += p * r.w;
    }
    out[k] = sw > 0 ? +(swp / sw).toFixed(2) : null;
  }
  return out;
}

const fin = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));

/** Scanner-Zeilen aller Märkte → { sectors:{name:agg}, subs:{'Sektor␁Industrie':agg} }. */
export function aggregateScanRows(rows) {
  const bySec = new Map(); const bySub = new Map();
  for (const { d } of rows) {
    const sec = d?.[0]; if (!sec) continue;
    const rate = USD_PER[String(d[7] ?? 'USD').toUpperCase()] ?? null;
    const cap = fin(d[6]);
    const r = { w: rate && cap > 0 ? cap * rate : 0 };
    for (const [k, i] of PERF) r[k] = fin(d[i]);
    if (!bySec.has(sec)) bySec.set(sec, []);
    bySec.get(sec).push(r);
    if (d[1]) {
      const k = `${sec}${SEP}${d[1]}`;
      if (!bySub.has(k)) bySub.set(k, []);
      bySub.get(k).push(r);
    }
  }
  const obj = (m) => Object.fromEntries([...m.entries()].map(([k, v]) => [k, aggregate(v)]));
  return { sectors: obj(bySec), subs: obj(bySub) };
}

/* ── Laden mit Cache ──────────────────────────────────────────────────────── */

/** Zwischengespeicherte Marktdaten (auch abgelaufen) oder null: { at, markets, sectors, subs }. */
export function cachedSectorMarket() {
  try {
    const j = JSON.parse(localStorage.getItem(LS_KEY) ?? 'null');
    return j?.sectors ? j : null;
  } catch { return null; }
}
export const isFresh = (m) => !!m?.at && Date.now() - Date.parse(m.at) < TTL_MS;

let running = null;
/**
 * Marktdaten holen (Cache zuerst, außer `force`). onProgress(done, total) während des Ladens.
 * Rückgabe { at, markets, sectors, subs } oder wirft, wenn kein Markt antwortet.
 */
export function loadSectorMarket(auth, { force = false, onProgress } = {}) {
  const c = cachedSectorMarket();
  if (!force && isFresh(c)) return Promise.resolve(c);
  if (!auth?.backendUrl || !auth?.secret) return Promise.resolve(c);
  if (running) return running;
  running = (async () => {
    let done = 0; const rows = []; let ok = 0;
    await Promise.allSettled(MARKETS.map(async (m) => {
      try {
        const r = await runScreen({
          market: m.slug, columns: COLUMNS, count: 10000,
          filter: [{ left: 'is_primary', operation: 'equal', right: true }],
          sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' },
        }, auth);
        if (r?.rows?.length) { rows.push(...r.rows); ok++; }
      } catch { /* Markt fehlt, die übrigen zählen */ }
      onProgress?.(++done, MARKETS.length);
    }));
    if (!ok) throw new Error('keine Marktdaten von TradingView');
    const out = { at: new Date().toISOString(), markets: ok, n: rows.length, ...aggregateScanRows(rows) };
    try { localStorage.setItem(LS_KEY, JSON.stringify(out)); } catch { /* voll */ }
    return out;
  })().finally(() => { running = null; });
  return running;
}

/* ── ETF ──────────────────────────────────────────────────────────────────── */

/** Branchen-ETF zu einem Baum-Knoten (Sub-Sektor mit eigenem ETF vor Sektor-ETF) oder null. */
export function etfOfNode(node) {
  if (!node) return null;
  return node.level === 'sub' ? sectorEtf({ sector: node.sector, sub_sector: node.name }) : sectorEtf({ sector: node.name });
}

const etfCache = new Map();   // sym → { bars } | { error }

/** Kurse der ETFs (plus MSCI World) laden; ruft onEach nach jedem Treffer. Drei parallel. */
export async function loadEtfs(syms, auth, onEach) {
  const list = [...new Set([WORLD.sym, ...syms])].filter((s) => !etfCache.has(s));
  if (!auth?.backendUrl || !auth?.secret || !list.length) return;
  let i = 0;
  const worker = async () => {
    while (i < list.length) {
      const sym = list[i++];
      const r = await fetchEtfBars(sym, auth);
      if (r?.bars?.length) { etfCache.set(sym, r); onEach?.(sym); }
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}

const barsOf = (sym) => etfCache.get(sym)?.bars ?? null;

/** ETF-Performance { p3, py, last } in % aus den Tageskursen (3M = 63 Handelstage, 12M = ganze Reihe). */
export function etfPerf(sym) {
  const b = barsOf(sym);
  if (!b?.length) return null;
  const last = b[b.length - 1].close;
  const at = (n) => b[Math.max(0, b.length - 1 - n)].close;
  return { p3: (last / at(63) - 1) * 100, py: (last / b[0].close - 1) * 100, last };
}

/** Entwicklung eines ETF seit einem Datum (Schluss am oder vor dem Tag) in %, sonst null. */
export function etfSince(sym, iso) {
  const b = barsOf(sym);
  if (!b?.length || !iso) return null;
  const d = String(iso).slice(0, 10);
  if (d < b[0].date) return null;
  let then = null;
  for (const x of b) { if (x.date <= d) then = x.close; else break; }
  const last = b[b.length - 1].close;
  return then > 0 ? (last / then - 1) * 100 : null;
}

export const etfsLoaded = () => etfCache.size;
