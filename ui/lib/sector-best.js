/**
 * Best Performer einer Branche direkt aus dem TradingView-Scanner (seit 22.12.2026, Sektor-Map-Detail, ohne KI).
 *
 * Je Knoten (Sektor oder Sub-Sektor) zwei Abrufe: USA (NASDAQ/NYSE/AMEX) und Europa (Marktgruppe `europe`, nur Hauptlistings),
 * Aktien ab `BEST_MIN_CAP`. Beide liefern den Börsenwert in USD. Alle Zeiträume kommen in einem Zug, Umschalten kostet nichts;
 * das Ergebnis gilt `TTL_MS` in der Sitzung. Reihenfolge = Performance im gewählten Zeitraum, sonst keine Wertung.
 */
import { runScreen } from './tv-screener.js?v=20261123a';
import { normalizeExchange } from './exchange-map.js?v=20260701b';
import { normCompanyName } from './merkliste-import.js?v=20261202g';

export const BEST_MIN_CAP = 1e9;
export const BEST_HZ = [{ key: 'p1', label: '1M' }, { key: 'p3', label: '3M' }, { key: 'p6', label: '6M' }, { key: 'py', label: '12M' }];
const TTL_MS = 30 * 60 * 1000;
const COLS = ['description', 'country', 'market_cap_basic', 'Perf.1M', 'Perf.3M', 'Perf.6M', 'Perf.Y', 'close', 'SMA200', 'RSI'];
const fin = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));

const cache = new Map();     // Knoten-Schlüssel → { at, rows, missing }
const running = new Map();

/** Scanner-Zeilen → Titel; dieselbe Firma (Name) nur einmal, grösster Börsenwert zuerst. */
export function toBestRows(rows) {
  const seen = new Set();
  const out = [];
  for (const { s, d } of rows) {
    const i = s.indexOf(':');
    const close = fin(d[7]), sma = fin(d[8]);
    out.push({ s, symbol: s.slice(i + 1), exchange: normalizeExchange(s.slice(0, i)) || s.slice(0, i), name: d[0] || s.slice(i + 1), country: d[1] ?? '',
      cap: fin(d[2]), p1: fin(d[3]), p3: fin(d[4]), p6: fin(d[5]), py: fin(d[6]), s200: close > 0 && sma > 0 ? (close / sma - 1) * 100 : null, rsi: fin(d[9]) });
  }
  return out.sort((a, b) => (b.cap ?? 0) - (a.cap ?? 0)).filter((r) => {
    const k = normCompanyName(r.name) || r.s;
    return !seen.has(k) && seen.add(k);
  });
}

export function cachedBest(key) {
  const c = cache.get(key);
  return c && Date.now() - c.at < TTL_MS ? c : null;
}

/** @returns {Promise<{at:number, rows:object[], missing:string[]}>} wirft nur, wenn beide Regionen ausfallen. */
export function loadBest(node, auth) {
  const hit = cachedBest(node.key);
  if (hit) return Promise.resolve(hit);
  if (running.has(node.key)) return running.get(node.key);
  const filter = [
    { left: 'is_primary', operation: 'equal', right: true },
    { left: 'market_cap_basic', operation: 'greater', right: BEST_MIN_CAP },
    { left: 'sector', operation: 'equal', right: node.level === 'sub' ? node.sector : node.name },
    ...(node.level === 'sub' ? [{ left: 'industry', operation: 'equal', right: node.name }] : []),
  ];
  const scan = (market, extra = []) => runScreen({ market, filter: [...filter, ...extra], columns: COLS,
    sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, count: 1000 }, auth);
  const p = Promise.allSettled([
    scan('america', [{ left: 'exchange', operation: 'in_range', right: ['NASDAQ', 'NYSE', 'AMEX'] }]),
    scan('europe'),
  ]).then((res) => {
    if (res.every((r) => r.status === 'rejected')) throw res[0].reason;
    const out = { at: Date.now(), rows: toBestRows(res.flatMap((r) => r.value?.rows ?? [])),
      missing: ['USA', 'Europa'].filter((_, i) => res[i].status === 'rejected') };
    if (!out.missing.length) cache.set(node.key, out);   // Teilausfall nicht festhalten
    return out;
  }).finally(() => running.delete(node.key));
  running.set(node.key, p);
  return p;
}

/** Suchhilfe über den ganzen Workspace: Symbol + Börse, sonst gleicher Firmenname (anderes Listing). */
export function knownFinder(list) {
  const bySym = new Map(); const byName = new Map();
  for (const c of list ?? []) {
    const k = `${String(c.symbol ?? '').toUpperCase()}:${normalizeExchange(c.exchange) || c.exchange}`;
    if (!bySym.has(k)) bySym.set(k, c);
    const n = normCompanyName(c.name);
    if (n && !byName.has(n)) byName.set(n, c);
  }
  const find = (r) => bySym.get(`${r.symbol.toUpperCase()}:${r.exchange}`) ?? byName.get(normCompanyName(r.name)) ?? null;
  find.byId = (id) => (list ?? []).find((c) => c.id === id) ?? null;
  return find;
}

/** Rangliste im Zeitraum `h`; ohne Wert fällt ein Titel raus. `onlyNew` blendet vorhandene Titel aus. */
export function bestRanking(rows, { h = 'p3', find = () => null, onlyNew = true } = {}) {
  return rows.filter((r) => r[h] != null).sort((a, b) => b[h] - a[h])
    .map((r, i) => ({ ...r, rank: i + 1, own: find(r) })).filter((r) => !onlyNew || !r.own);
}
