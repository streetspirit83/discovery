/**
 * Marktdaten je Sektor und Sub-Sektor für Gretas Hypothesen und Viktors Trend-Check (seit 20.12.2026, Jonas).
 *
 * Vorher sahen beide nur die eigenen Titel (Watchlist + Archiv): eine kleine, ausgewählte Stichprobe (Regionalbanken 18 Titel,
 * fast alle im Archiv). Jetzt kommt je Knoten zusätzlich der ganze Markt dazu:
 *   - TradingView-Scanner in den 14 Märkten aus `MARKETS` (Hauptlistings, Aktien), dieselbe Rechnung wie die Sektor-Map
 *     (`aggregate` aus ui/lib/sector-market.js: börsenwertgewichtet, gekappt 10.–90. Perzentil) für 1M/3M/6M/12M,
 *   - Breite: Anteil der Titel ab 500 Mio. USD Börsenwert über SMA50/SMA200 (ungewichtet),
 *   - Branchen-ETF (`sectorEtf`) und MSCI World (URTH) aus Yahoo-Tageskursen: 1M/3M/12M und relativ zum Weltmarkt.
 * Abruf über die scrape-proxy (Action) oder direkt (`direct: true`, lokal). Fehler kosten nur den Block.
 */
import { MARKETS } from '../../ui/lib/tv-fields.js';
import { USD_PER } from '../../ui/lib/rankings-filter.js';
import { aggregate, WORLD, SEP } from '../../ui/lib/sector-market.js';
import { sectorEtf } from '../../ui/lib/sector-context.js';
import { parseYahooChart } from '../../ui/lib/tv-swings.js';

const COLUMNS = ['sector', 'industry', 'Perf.1M', 'Perf.3M', 'Perf.6M', 'Perf.Y', 'market_cap_basic', 'fundamental_currency_code', 'close', 'SMA50', 'SMA200'];
const BREADTH_MIN_USD = 5e8;
const YF_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'application/json,text/plain,*/*', 'Accept-Language': 'en-US,en;q=0.5',
  Origin: 'https://finance.yahoo.com', Referer: 'https://finance.yahoo.com/',
};
const fin = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v));
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

/** Abruf über die scrape-proxy oder direkt → { status, text }. */
function transport(auth) {
  return async (url, { method = 'GET', headers = {}, body } = {}) => {
    if (auth?.direct) {
      const res = await fetch(url, { method, headers, body: body == null ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)) });
      return { status: res.status, text: await res.text() };
    }
    const res = await fetch(`${auth.backendUrl}/api/scrape-proxy`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-discovery-secret': auth.secret },
      body: JSON.stringify({ url, method, headers, body }),
    });
    const w = await res.json();
    return { status: w?.status ?? res.status, text: w?.body ?? '' };
  };
}

/** Scanner-Zeilen → { 'Sektor': agg, 'Sektor␁Industrie': agg } mit Performance und Breite. */
export function aggregateMarket(rows) {
  const groups = new Map();
  for (const d of rows) {
    const sec = d?.[0]; if (!sec) continue;
    const rate = USD_PER[String(d[7] ?? 'USD').toUpperCase()] ?? null;
    const capUsd = rate && fin(d[6]) > 0 ? fin(d[6]) * rate : 0;
    const close = fin(d[8]), s50 = fin(d[9]), s200 = fin(d[10]);
    const r = { w: capUsd, p1: fin(d[2]), p3: fin(d[3]), p6: fin(d[4]), py: fin(d[5]),
      a50: capUsd >= BREADTH_MIN_USD && close && s50 ? close > s50 : null,
      a200: capUsd >= BREADTH_MIN_USD && close && s200 ? close > s200 : null };
    for (const k of [sec, d[1] ? `${sec}${SEP}${d[1]}` : null]) {
      if (!k) continue;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    }
  }
  const share = (list, f) => { const v = list.map(f).filter((x) => x != null); return v.length >= 5 ? Math.round((v.filter(Boolean).length / v.length) * 100) : null; };
  return Object.fromEntries([...groups.entries()].map(([k, list]) => {
    const a = aggregate(list);
    return [k, { n: a.n, cap_bn: Math.round(a.cap / 1e9), p1: r1(a.p1), p3: r1(a.p3), p6: r1(a.p6), py: r1(a.py),
      br50: share(list, (x) => x.a50), br200: share(list, (x) => x.a200) }];
  }));
}

export async function fetchMarketRows(auth) {
  const get = transport(auth);
  const rows = []; let ok = 0;
  await Promise.allSettled(MARKETS.map(async (m) => {
    try {
      const r = await get(`https://scanner.tradingview.com/${m.slug}/scan`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ columns: COLUMNS, filter: [{ left: 'is_primary', operation: 'equal', right: true }, { left: 'type', operation: 'equal', right: 'stock' }],
          sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, range: [0, 10000] }) });
      const j = JSON.parse(r.text);
      if (j?.data?.length) { rows.push(...j.data.map((x) => x.d)); ok++; }
    } catch { /* Markt fehlt, die übrigen zählen */ }
  }));
  return { ok, rows };
}

/** Tageskurse eines ETF (1 J + Puffer) → [{date, close}] oder null. */
export async function fetchEtfCloses(sym, auth) {
  const get = transport(auth);
  for (let i = 0; i < 2; i++) {
    try {
      const r = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=2y&interval=1d`, { headers: YF_HEADERS });
      if (r.status === 200) {
        const { bars } = parseYahooChart(JSON.parse(r.text));
        if (bars.length) return bars.map((b) => ({ date: b.date, close: b.close }));
      }
    } catch { /* nochmal */ }
    await new Promise((res) => setTimeout(res, 1500));
  }
  return null;
}

/** Performance einer Kursreihe: Handelstage zurück bzw. seit Datum (Schluss am oder vor dem Tag). */
export const perfBack = (bars, n) => (bars?.length > n ? (bars.at(-1).close / bars.at(-1 - n).close - 1) * 100 : null);
export function perfSince(bars, iso) {
  if (!bars?.length || !iso) return null;
  let then = null;
  for (const b of bars) { if (b.date <= iso) then = b.close; else break; }
  return then > 0 ? (bars.at(-1).close / then - 1) * 100 : null;
}

/**
 * Alles für den Sektor-Desk: Marktwerte je Schlüssel und ETF-Reihen.
 * @param {string[]} keys  Knoten (Sektor bzw. Sektor␁Sub-Sektor), für die ETFs gebraucht werden
 * @returns {{ at, markets, market:{key:agg}, etf:{sym:[{date,close}]} }}
 */
export async function loadSectorMarket(auth, keys = []) {
  const { ok, rows } = await fetchMarketRows(auth);
  const market = ok ? aggregateMarket(rows) : {};
  const syms = new Set([WORLD.sym]);
  for (const k of [...keys, ...Object.keys(market)]) {
    const [sector, sub] = k.split(SEP);
    const e = sectorEtf({ sector, sub_sector: sub });
    if (e) syms.add(e.sym);
  }
  const etf = {};
  for (const s of syms) { const b = await fetchEtfCloses(s, auth); if (b) etf[s] = b; }
  return { at: new Date().toISOString(), markets: ok, market, etf };
}

/** Kennzahlen eines Knotens aus Markt und ETF ({ mkt, etf }). */
export function marketOf(data, sector, sub) {
  const key = sub ? `${sector}${SEP}${sub}` : sector;
  const e = sectorEtf({ sector, sub_sector: sub });
  const bars = e ? data?.etf?.[e.sym] : null;
  const world = data?.etf?.[WORLD.sym];
  const p = (b, n) => r1(perfBack(b, n));
  const etf = bars ? { sym: e.sym, p1: p(bars, 21), p3: p(bars, 63), p12: p(bars, 252),
    rel_1m: world ? r1(perfBack(bars, 21) - perfBack(world, 21)) : null,
    rel_3m: world ? r1(perfBack(bars, 63) - perfBack(world, 63)) : null,
    rel_12m: world ? r1(perfBack(bars, 252) - perfBack(world, 252)) : null } : null;
  return { mkt: data?.market?.[key] ?? null, etf };
}
