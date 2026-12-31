/**
 * Markttag-Ampel (Ziel 4, seit 21.12.2026) — I/O. Logik in ui/lib/market-day.js.
 *
 * Läuft werktags vor der US-Eröffnung (Workflow market-day.yml, zwei Cron-Zeiten 12:45/13:45 UTC; gerechnet wird nur,
 * wenn es in New York zwischen 8:15 und 9:25 Uhr ist, so passt es in Sommer- und Winterzeit). Liest Watchlist und
 * Archiv und holt deren TV-Daten selbst frisch (seit 24.12.2026: der Bucket-Refresh startet bei GitHub oft erst nach der
 * Ampel oder mitten im US-Handel; ohne Antwort gelten die gespeicherten Daten), holt Leitindizes, VIX und US-Futures aus dem TV-Scanner (scrape-proxy),
 * rechnet den Momentum-Einstieg der Watchlist und schreibt das Ergebnis in den market-Blob:
 *   market_day = { days: [ {day, light, label, score, parts, reasons, breadth, indices, earnings, setups, check, …} ] }
 * (30 Tage, neueste zuerst, je New-York-Tag einer). Keine KI, keine Kandidaten-Blobs werden beschrieben.
 *
 * Env: DISCOVERY_BACKEND_URL, DISCOVERY_SECRET; optional FORCE=1 (Zeitfenster und Handelstag ignorieren),
 *      DRY_RUN=1 (nur rechnen und ausgeben), OUT_FILE (Ergebnis zusätzlich als JSON-Datei).
 */

import { withBars } from '../lib/bars.mjs';
import { writeFileSync } from 'node:fs';
import { fetchRetry, IDEMPOTENT_OPS } from '../lib/fetch-retry.mjs';
import { marketDay, dedupeUniverse, checkPrev, hitRate, marketBreadthOf, scoreTrend } from '../../ui/lib/market-day.js';
import { fetchIndices, fetchMarketRows, fetchSlopes } from '../../ui/lib/market-day-data.js';
import { isNyseTradingDay } from '../../ui/lib/market-calendar.js';
import { momentumEntry, setMomentumContext } from '../../ui/lib/momentum-entry.js';
import { deskOf } from '../../ui/lib/sector-desk.js';
import { fetchTVEnrichment, fetchFxRate } from '../../ui/lib/tv-enrichment.js';

const mem = new Map();
globalThis.localStorage ??= { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

/** TV-Daten frisch holen (wie refresh-buckets/Monitor) und über die gespeicherten legen; nichts wird geschrieben. */
async function freshTv(auth, list) {
  const keep = {};
  for (const k of ['log', 'group', 'groupEnd', 'warn', 'info', 'debug']) { keep[k] = console[k]; console[k] = () => {}; }
  try {
    const fx = await fetchFxRate(auth).catch(() => null);
    if (fx) localStorage.setItem('discovery_fx_eurusd_live', String(fx));
    const tv = await fetchTVEnrichment(list, { ...auth, onProgress: () => {} });
    return { list: list.map((c) => (tv.has(c.id) ? { ...c, ...tv.get(c.id) } : c)), n: tv.size };
  } catch (e) {
    return { list, n: 0, error: e.message };
  } finally {
    Object.assign(console, keep);
  }
}

const KEEP = 30;
const FORCE = process.env.FORCE === '1';
const DRY_RUN = process.env.DRY_RUN === '1';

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

/** Transport über die scrape-proxy (gleiches Format wie die App): → { status, text }. */
function proxyOf(auth) {
  return async (url, { method = 'GET', headers = {}, body } = {}) => {
    const res = await fetchRetry(`${auth.backendUrl}/api/scrape-proxy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-discovery-secret': auth.secret },
      body: JSON.stringify({ url, method, headers, body }),
    }, { idempotent: true, label: `proxy ${new URL(url).host}` });
    const w = await res.json().catch(() => null);
    if (!res.ok || !w?.ok) throw new Error(`Proxy: ${w?.error ?? res.status}`);
    return { status: w.status, text: w.body ?? '' };
  };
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

  await withBars((b) => storage(auth, { op: 'read', blob_type: b }), watch, archive);
  const tvW = await freshTv(auth, watch?.candidates ?? []);
  const tvA = await freshTv(auth, archive?.candidates ?? []);
  console.log(`TV frisch: Watchlist ${tvW.n}/${tvW.list.length} · Archiv ${tvA.n}/${tvA.list.length}${tvW.error || tvA.error ? ` · Fehler: ${tvW.error ?? tvA.error} (gespeicherte Daten)` : ''}`);
  const watchList = tvW.list;
  const universe = dedupeUniverse([watchList, tvA.list]);
  setMomentumContext(() => ({ universe, desk: deskOf(market?.briefings ?? []) }));
  const watchKeys = new Set(watchList.map((c) => `${c.symbol}:${c.exchange}`));
  const setups = universe.filter((c) => watchKeys.has(`${c.symbol}:${c.exchange}`)).map((c) => {
    const m = momentumEntry(c);
    return m && !m.proxy && m.level !== 'none' ? { symbol: c.symbol, exchange: c.exchange, name: c.tv_data?.description ?? c.name ?? null,
      sector: c.sector ?? null, sub_sector: c.sub_sector ?? null, level: m.level, score: Math.round(m.score), earn: !!m.earn,
      crv: Number.isFinite(m.crv) ? Math.round(m.crv * 10) / 10 : null } : null;
  }).filter(Boolean);

  const proxy = proxyOf(auth);
  const log = (m) => console.warn(m);
  const [indices, rows, slopes] = await Promise.all([
    fetchIndices(proxy, { log }),
    fetchMarketRows(proxy).catch((e) => { log(`US-Markt: ${e.message}`); return null; }),
    fetchSlopes(proxy, { log }),
  ]);
  for (const k of ['SPX', 'NDX']) if (indices[k]) { indices[k].slope50 = slopes[k] ?? null; indices[k].trend = slopes.trend?.[k] ?? null; }
  for (const [k, v] of Object.entries(indices)) console.log(`Index ${k} ${v.ticker}: Schluss ${v.close} · Δ ${v.change} · SMA20 ${v.sma20} · SMA50 ${v.sma50} · SMA200 ${v.sma200}${v.slope50 != null ? ` · SMA50-Steigung ${v.slope50} %` : ''}${v.trend ? ` · Regime ${v.trend.regime}, Ampel ${v.trend.light}` : ''}`);
  const usMarket = rows?.length ? marketBreadthOf(rows) : null;
  if (usMarket) console.log(`US-Markt: ${usMarket.n} Titel · ${usMarket.above_sma50_pct} % über SMA50 · ${usMarket.advancers}/${usMarket.decliners} · Volumen auf ${usMarket.vol_up_pct} %`);
  const watchN = universe.filter((c) => watchKeys.has(`${c.symbol}:${c.exchange}`)).length;
  const result = marketDay({ universe, indices, market: usMarket, watchN, setups, now, day: ny.day });
  result.trend = scoreTrend(result.score, days.filter((d) => d.day < ny.day));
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
