/**
 * Datenabruf der Markttag-Ampel (seit 21.12.2026, Ampel v2), gemeinsam für den Lauf vor der Eröffnung
 * (`tools/market-day/run.mjs`) und die Live-Ampel im Browser (`market-day-live.js`). Netzwerk nur über einen
 * übergebenen Transport `proxy(url, {method, headers, body}) → {status, text}` (scrape-proxy oder direkt).
 *
 *  - Indizes/VIX/Futures: TV-Scanner, je Markt ein Abruf.
 *  - Ganzer US-Markt: TV-Scanner `america`, Aktien ab 2 Mrd. USD, Hauptlisting, ein Abruf (~1 700 Zeilen, `MARKET_COLS`).
 *  - SMA50-Steigung und Marktregime (`fetchTrends`) von S&P 500 und Nasdaq 100: Yahoo-Tageskurse (^GSPC, ^NDX, 2 Jahre, sonst einzeln 6 Monate), weil der Scanner keine
 *    zurückliegenden SMA-Werte liefert (`SMA50[5]` = null, gemessen 21.12.2026).
 * Fehler kosten nur den jeweiligen Baustein.
 */
import { MARKET_COLS, smaSlope } from './market-day.js?v=20261226e';
import { marketTrend, MT_INDEX } from './market-trend.js?v=20261226e';
import { WORLD, WORLD_COLS, worldRow } from './market-world.js?v=20261222b';

export const MD_TICKERS = {
  SPX: { market: 'america', tickers: ['SP:SPX'] },
  NDX: { market: 'america', tickers: ['NASDAQ:NDX'] },
  VIX: { market: 'america', tickers: ['TVC:VIX', 'CBOE:VIX'] },
  ES:  { market: 'futures', tickers: ['CME_MINI:ES1!'] },
  NQ:  { market: 'futures', tickers: ['CME_MINI:NQ1!'] },
};
const IDX_COLS = ['close', 'change', 'SMA20', 'SMA50', 'SMA200', 'time_business_day'];
const YAHOO = { SPX: '%5EGSPC', NDX: '%5ENDX' };
const YF_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  Accept: 'application/json,text/plain,*/*', Origin: 'https://finance.yahoo.com', Referer: 'https://finance.yahoo.com/',
};

async function scan(proxy, market, body) {
  const r = await proxy(`https://scanner.tradingview.com/${market}/scan`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  if (r.status !== 200) throw new Error(`TV ${market} HTTP ${r.status}`);
  return JSON.parse(r.text)?.data ?? [];
}

/** Indizes (und mit `futures` die US-Futures) → { SPX: {ticker, close, change, sma20, sma50, sma200}, … } */
export async function fetchIndices(proxy, { futures = true, log = () => {} } = {}) {
  const byMarket = new Map();
  for (const [code, { market, tickers }] of Object.entries(MD_TICKERS)) {
    if (!futures && (code === 'ES' || code === 'NQ')) continue;
    if (!byMarket.has(market)) byMarket.set(market, new Set());
    for (const t of tickers) byMarket.get(market).add(t);
  }
  const data = new Map();
  await Promise.all([...byMarket].map(async ([market, set]) => {
    try {
      for (const r of await scan(proxy, market, { symbols: { tickers: [...set], query: { types: [] } }, columns: IDX_COLS })) data.set(r.s, r.d);
    } catch (e) { log(`Scanner ${market}: ${e.message}`); }
  }));
  const out = {};
  for (const [code, { tickers }] of Object.entries(MD_TICKERS)) {
    const t = tickers.find((x) => data.get(x)?.[0] != null);
    if (!t) continue;
    const d = data.get(t);
    out[code] = { ticker: t, close: d[0], change: d[1], sma20: d[2], sma50: d[3], sma200: d[4], day: d[5] ? new Date(d[5] * 1000).toISOString().slice(0, 10) : null };
  }
  return out;
}

/** Weltmärkte (Nikkei 225, KOSPI, DAX, Euro Stoxx 50), ein Abruf → { NI225: {close, change, day, open, fresh}, … } */
export async function fetchWorld(proxy, today) {
  const codes = Object.keys(WORLD);
  const rows = new Map((await scan(proxy, 'global', {
    symbols: { tickers: codes.map((c) => WORLD[c].ticker), query: { types: [] } }, columns: WORLD_COLS,
  })).map((r) => [r.s, r.d]));
  return Object.fromEntries(codes.map((c) => [c, worldRow(rows.get(WORLD[c].ticker), today)]).filter(([, v]) => v));
}

/** Ganzer US-Markt ab 2 Mrd. USD (Hauptlisting, Aktien) → Scanner-Zeilen in `MARKET_COLS`-Reihenfolge. */
export async function fetchMarketRows(proxy) {
  const rows = await scan(proxy, 'america', {
    filter: [
      { left: 'market_cap_basic', operation: 'greater', right: 2e9 },
      { left: 'is_primary', operation: 'equal', right: true },
    ],
    symbols: { query: { types: ['stock'] } },
    columns: MARKET_COLS,
    range: [0, 4000],
  });
  return rows.map((r) => r.d);
}

/** Marktregime und SMA50-Steigung der Indizes aus zwei Jahren Yahoo-Tagesschlüssen, ein Abruf für alle → { SPX: { …marketTrend, slope50 }, … }. */
export async function fetchTrends(proxy, codes = Object.keys(MT_INDEX)) {
  const syms = codes.map((c) => encodeURIComponent(MT_INDEX[c].yahoo)).join(',');
  const r = await proxy(`https://query1.finance.yahoo.com/v8/finance/spark?symbols=${syms}&range=2y&interval=1d`, { method: 'GET', headers: YF_HEADERS });
  if (r.status !== 200) throw new Error(`Yahoo HTTP ${r.status}`);
  const j = JSON.parse(r.text), out = {};
  for (const c of codes) {
    const x = j?.[MT_INDEX[c].yahoo], rows = (x?.timestamp ?? []).map((t, i) => [t, x.close?.[i]]).filter((v) => v[1] > 0);
    const closes = rows.map((v) => v[1]), t = marketTrend(closes, rows.map((v) => new Date(v[0] * 1000).toISOString().slice(0, 10)));
    if (t) out[c] = { ...t, slope50: smaSlope(closes) };
  }
  return out;
}

/** SMA50-Steigung über 20 Handelstage in % je Index → { SPX, NDX } (fehlende = null), dazu `trend` { SPX, NDX } aus `fetchTrends`. */
export async function fetchSlopes(proxy, { log = () => {} } = {}) {
  const trend = await fetchTrends(proxy, Object.keys(YAHOO)).catch((e) => { log(`Marktregime: ${e.message}`); return {}; });
  const out = { trend };
  await Promise.all(Object.entries(YAHOO).map(async ([code, sym]) => {
    if (trend[code]?.slope50 != null) { out[code] = trend[code].slope50; return; }
    try {
      const r = await proxy(`https://query1.finance.yahoo.com/v8/finance/chart/${sym}?range=6mo&interval=1d`, { method: 'GET', headers: YF_HEADERS });
      if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
      const q = JSON.parse(r.text)?.chart?.result?.[0]?.indicators?.quote?.[0];
      out[code] = smaSlope((q?.close ?? []).filter((x) => x != null));
    } catch (e) { log(`Yahoo ${code}: ${e.message}`); out[code] = null; }
  }));
  return out;
}
