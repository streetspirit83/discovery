/**
 * Markttag-Ampel (Ziel 4, seit 21.12.2026) — I/O. Logik in ui/lib/market-day.js.
 *
 * Läuft werktags vor der US-Eröffnung (Workflow market-day.yml, zwei Cron-Zeiten 12:45/13:45 UTC; gerechnet wird nur,
 * wenn es in New York zwischen 8:15 und 9:25 Uhr ist, so passt es in Sommer- und Winterzeit). Liest Watchlist und
 * Archiv (TV-Daten vom Bucket-Refresh 11:53 UTC), holt Leitindizes, VIX und US-Futures aus dem TV-Scanner (scrape-proxy),
 * rechnet den Momentum-Einstieg der Watchlist und schreibt das Ergebnis in den market-Blob:
 *   market_day = { days: [ {day, light, label, score, parts, reasons, breadth, indices, earnings, setups, check, …} ] }
 * (30 Tage, neueste zuerst, je New-York-Tag einer). Keine KI, keine Kandidaten-Blobs werden beschrieben.
 *
 * Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET; optional FORCE=1 (Zeitfenster und Handelstag ignorieren),
 *      DRY_RUN=1 (nur rechnen und ausgeben), OUT_FILE (Ergebnis zusätzlich als JSON-Datei).
 */

import { writeFileSync } from 'node:fs';
import { fetchRetry, IDEMPOTENT_OPS } from '../lib/fetch-retry.mjs';
import { marketDay, dedupeUniverse, checkPrev, hitRate } from '../../ui/lib/market-day.js';
import { isNyseTradingDay } from '../../ui/lib/market-calendar.js';
import { momentumEntry, setMomentumContext } from '../../ui/lib/momentum-entry.js';
import { deskOf } from '../../ui/lib/sector-desk.js';

const KEEP = 30;
const FORCE = process.env.FORCE === '1';
const DRY_RUN = process.env.DRY_RUN === '1';

/** Scanner-Ticker je Baustein; der erste mit Daten gewinnt. */
export const MD_TICKERS = {
  SPX: { market: 'america', tickers: ['SP:SPX'] },
  NDX: { market: 'america', tickers: ['NASDAQ:NDX'] },
  VIX: { market: 'america', tickers: ['TVC:VIX', 'CBOE:VIX'] },
  ES:  { market: 'futures', tickers: ['CME_MINI:ES1!'] },
  NQ:  { market: 'futures', tickers: ['CME_MINI:NQ1!'] },
};
const COLUMNS = ['close', 'change', 'SMA20', 'SMA50', 'SMA200'];

const env = (k) => {
  const v = process.env[k];
  if (!v) throw new Error(`Env ${k} fehlt`);
  return v;
};

async function storage(auth, body) {
  const res = await fetchRetry(`${auth.backendUrl}/api/storage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-discovery-secret': auth.secret },
    body: JSON.stringify(body),
  }, { idempotent: IDEMPOTENT_OPS.has(body.op), label: `storage ${body.op}/${body.blob_type ?? ''}` });
  const j = await res.json().catch(() => null);
  if (!res.ok || !j?.ok) throw new Error(`storage ${body.op}/${body.blob_type ?? ''}: ${j?.error ?? res.status}`);
  return j.data;
}

async function scan(auth, market, tickers) {
  const res = await fetchRetry(`${auth.backendUrl}/api/scrape-proxy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-discovery-secret': auth.secret },
    body: JSON.stringify({
      url: `https://scanner.tradingview.com/${market}/scan`, method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { symbols: { tickers, query: { types: [] } }, columns: COLUMNS },
    }),
  }, { idempotent: true, label: `scan ${market}` });
  // scrape-proxy antwortet als { ok, status, body:string, error } (wie tv-indices.js)
  const w = await res.json().catch(() => null);
  if (!res.ok || !w?.ok) throw new Error(`Proxy: ${w?.error ?? res.status}`);
  if (w.status !== 200) throw new Error(`TV HTTP ${w.status}`);
  const rows = JSON.parse(w.body)?.data ?? [];
  return new Map(rows.map((r) => [r.s, r.d]));
}

/** Indizes und Futures: je Markt ein Abruf, Fehler kosten nur den Baustein. */
async function fetchIndices(auth) {
  const byMarket = new Map();
  for (const { market, tickers } of Object.values(MD_TICKERS)) {
    (byMarket.get(market) ?? byMarket.set(market, new Set()).get(market));
    for (const t of tickers) byMarket.get(market).add(t);
  }
  const data = new Map();
  await Promise.all([...byMarket].map(async ([market, set]) => {
    try { for (const [t, d] of await scan(auth, market, [...set])) data.set(t, d); }
    catch (e) { console.warn(`Scanner ${market}: ${e.message}`); }
  }));
  const out = {};
  for (const [code, { tickers }] of Object.entries(MD_TICKERS)) {
    const t = tickers.find((x) => data.get(x)?.[0] != null);
    if (!t) { console.warn(`ohne Daten: ${code} (${tickers.join(', ')})`); continue; }
    const d = data.get(t);
    out[code] = { ticker: t, close: d[0], change: d[1], sma20: d[2], sma50: d[3], sma200: d[4] };
  }
  return out;
}

/** New-York-Uhrzeit und -Tag. */
export function nyClock(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short',
  }).formatToParts(now).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute), weekday: p.weekday };
}

async function main() {
  const auth = { backendUrl: env('DISCOVERY_BACKEND_URL').replace(/\/$/, ''), secret: env('DISCOVERY_SECRET') };
  const now = new Date();
  const ny = nyClock(now);
  if (!FORCE) {
    if (!isNyseTradingDay(ny.day)) { console.log(`${ny.day}: kein NYSE-Handelstag – Ende.`); return; }
    if (ny.minutes < 8 * 60 + 15 || ny.minutes > 9 * 60 + 25) { console.log(`New York ${Math.floor(ny.minutes / 60)}:${String(ny.minutes % 60).padStart(2, '0')} – ausserhalb des Fensters 8:15–9:25, Ende.`); return; }
  }

  const [watch, archive, market] = await Promise.all([
    storage(auth, { op: 'read', blob_type: 'watch' }),
    storage(auth, { op: 'read', blob_type: 'archive' }),
    storage(auth, { op: 'read', blob_type: 'market' }).catch(() => null),
  ]);
  const days = market?.market_day?.days ?? [];
  if (!FORCE && days[0]?.day === ny.day) { console.log(`${ny.day}: Ampel steht schon (${days[0].light}) – Ende.`); return; }

  const watchList = watch?.candidates ?? [];
  const universe = dedupeUniverse([watchList, archive?.candidates ?? []]);
  setMomentumContext(() => ({ universe, desk: deskOf(market?.briefings ?? []) }));
  const watchKeys = new Set(watchList.map((c) => `${c.symbol}:${c.exchange}`));
  const setups = universe.filter((c) => watchKeys.has(`${c.symbol}:${c.exchange}`)).map((c) => {
    const m = momentumEntry(c);
    return m && m.level !== 'none' ? { symbol: c.symbol, exchange: c.exchange, name: c.tv_data?.description ?? c.name ?? null,
      sector: c.sector ?? null, sub_sector: c.sub_sector ?? null, level: m.level, score: Math.round(m.score), earn: !!m.earn,
      crv: Number.isFinite(m.crv) ? Math.round(m.crv * 10) / 10 : null } : null;
  }).filter(Boolean);

  const indices = await fetchIndices(auth);
  for (const [k, v] of Object.entries(indices)) console.log(`Index ${k} ${v.ticker}: Schluss ${v.close} · Δ ${v.change} · SMA20 ${v.sma20} · SMA50 ${v.sma50} · SMA200 ${v.sma200}`);
  const result = marketDay({ universe, indices, setups, now, day: ny.day });
  const prev = days.find((d) => d.day < ny.day);
  result.check = checkPrev(prev, indices.SPX?.change ?? null);
  result.hit_rate = hitRate([result, ...days]);

  console.log(`Markttag ${ny.day}: ${result.light} (${result.label}) · Score ${result.score}`);
  for (const p of result.parts) console.log(`  ${p.label.padEnd(12)} ${String(p.points).padStart(5)}/${p.max}  ${p.text}`);
  for (const r of result.reasons) console.log(`  · ${r}`);
  if (result.check) console.log(`  Vortag ${result.check.prev_day} ${result.check.prev_light}: S&P ${result.check.spx_chg} % → ${result.check.hit ? 'getroffen' : 'daneben'}`);
  if (process.env.OUT_FILE) writeFileSync(process.env.OUT_FILE, JSON.stringify(result, null, 2));
  if (DRY_RUN) { console.log('DRY_RUN – nichts gespeichert.'); return; }

  // Frisch lesen und nur das eigene Feld ersetzen (andere Läufe schreiben denselben Blob).
  const cur = (await storage(auth, { op: 'read', blob_type: 'market' })) ?? {};
  const kept = (cur.market_day?.days ?? []).filter((d) => d.day !== ny.day);
  await storage(auth, { op: 'write', blob_type: 'market', blob: {
    ...cur, market_day: { updated_at: now.toISOString(), days: [result, ...kept].slice(0, KEEP) },
  } });
  console.log('gespeichert (market_day)');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
