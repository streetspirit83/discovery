/**
 * Marktdaten aus dem TradingView-Scanner für alle 14 Märkte in `MARKETS` (seit 21.12.2026 geteilt): einmal je Sitzung
 * geladen und gemeinsam genutzt von Markets › „Markets (TV)“ (`markets/app.js`) und Markets › „Markt“
 * (`components/market-tv-map.js`). Je Markt nur Hauptlistings (`is_primary`), Dubletten je Firmenname einmal.
 *
 * Spalten (`TVM_COLS`, Index = Position in `d`):
 *   0 Name · 1 Sektor · 2 1W · 3 1M · 4 3M · 5 6M · 6 1J · 7 Börsenwert (Landeswährung) · 8 Industrie · 9 1T · 10 Währung
 * Kosten: eine Proxy-Runde je Markt (14), danach nur Speicher; ⟳ in Markets (TV) lädt neu (`force`).
 */
import { runScreen } from './tv-screener.js?v=20261123a';
import { MARKETS } from './tv-fields.js?v=20261123a';
import { normalizeExchange } from './exchange-map.js?v=20260701b';

export const TVM_COLS = ['description', 'sector', 'Perf.W', 'Perf.1M', 'Perf.3M', 'Perf.6M', 'Perf.Y', 'market_cap_basic', 'industry', 'change', 'fundamental_currency_code'];
export const TVM = { name: 0, sector: 1, pw: 2, pm: 3, pq: 4, ph: 5, py: 6, mcap: 7, industry: 8, pd: 9, ccy: 10 };

let cache = null;       // { at, markets: { slug: { label, rows: [{s, d}] } } }
let inflight = null;

/**
 * Dieselbe Firma auf mehreren Handelsplätzen (Tradegate, Gettex, LS …) nur einmal: nach Firmenname, sonst Börse+Symbol.
 * Manche Plätze führen die Firma unter einem WKN-artigen Symbol, deshalb nicht nach Symbol.
 */
export function dedupeRows(rows) {
  const seen = new Map();
  for (const row of rows) {
    const colon = row.s.indexOf(':');
    const name = (row.d?.[0] ?? '').trim().toLowerCase();
    const exch = colon === -1 ? row.s : normalizeExchange(row.s.slice(0, colon));
    const symbol = colon === -1 ? '' : row.s.slice(colon + 1);
    const key = name || `${exch}:${symbol}`;
    if (!seen.has(key)) seen.set(key, row);
  }
  return [...seen.values()];
}

export const tvMarketCached = () => cache;

/** Lädt alle Märkte (oder liefert den Speicher). `onProgress(done, total)` je fertigem Markt. */
export function loadTvMarket(auth, { force = false, onProgress } = {}) {
  if (cache && !force) return Promise.resolve(cache);
  if (inflight && !force) return inflight;
  const markets = {};
  let done = 0;
  inflight = Promise.allSettled(MARKETS.map(async (m) => {
    try {
      const { rows } = await runScreen({
        market: m.slug, filter: [{ left: 'is_primary', operation: 'equal', right: true }], columns: TVM_COLS,
        sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, count: 10000,
      }, auth);
      markets[m.slug] = { label: m.label, rows: dedupeRows(rows) };
    } catch {
      markets[m.slug] = { label: m.label, rows: [] };
    }
    onProgress?.(++done, MARKETS.length);
  })).then(() => {
    cache = { at: Date.now(), markets };
    inflight = null;
    return cache;
  });
  return inflight;
}
