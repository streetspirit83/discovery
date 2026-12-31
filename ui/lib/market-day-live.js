/**
 * Live-Ampel (seit 21.12.2026, Jonas/Viktor/Mira): dieselbe Rechnung wie die Markttag-Ampel (`market-day.js`), aber im
 * Browser während des US-Handels. Kein eigener Server, keine Netlify-Function: Indizes, VIX und die Tageswerte des
 * Bestands kommen frisch aus dem TradingView-Scanner über die scrape-proxy.
 *
 * Kosten je Runde: Scanner-Abrufe für Indizes/VIX, den ganzen US-Markt (Breite, Volumen) und je Markt des Bestands (gut 10
 * Proxy-Runden); die SMA50-Steigung (Yahoo, 2 Runden) nur einmal je Tag.
 * Die App ruft das nur, solange Briefing › Heute offen ist, höchstens alle `LIVE_EVERY_MS`, an NYSE-Handelstagen
 * zwischen 9:30 Uhr und Handelsschluss New York (meist 15:30–22:00 Uhr Berlin, frühe Schlüsse beachtet). Gespeichert wird nichts: Die gemessene Ampel bleibt
 * die von 14:45 Uhr.
 *
 * Seit 22.12.2026 drei Phasen (`usSession().phase`), alle nur an NYSE-Handelstagen: `pre` (6:00 Berlin bis Eröffnung) =
 * vorläufige US-Ampel aus US-Schluss vom Vortag, Futures und VIX; `live` = wie
 * oben; `post` (nach US-Schluss bis Mitternacht New York) = Schlussstand, automatisch nur einmal gerechnet.
 * In jeder Phase dazu `abroad` = eigene Ampel Asien · Europa mit DAX-Schlagzeilen von heute (ein Abruf mehr), ohne Einfluss auf die US-Ampel.
 */
import { copyOf } from './bars-store.js?v=20261231w';
import { marketDay, dedupeUniverse, marketBreadthOf } from './market-day.js?v=20261229c';
import { newsMood } from './market-world.js?v=20261222b';
import { fetchIndices, fetchMarketRows, fetchSlopes, fetchWorld } from './market-day-data.js?v=20261229c';
import { isNyseTradingDay, nyseCloseMinutes } from './market-calendar.js?v=20261230a';
import { EXCHANGE_TO_MARKET, TV_PREFIX_MAP } from './tv-enrichment.js?v=20261226b';
import { normalizeExchange } from './exchange-map.js';

export const LIVE_EVERY_MS = 15 * 60e3;
const ROW_COLS = ['close', 'change', 'SMA50', 'SMA200', 'volume', 'average_volume_30d_calc'];
const CHUNK = 400;

/** New-York-Tag und Minuten seit Mitternacht. */
export function nyClock(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

/** Kalendertag in Berlin (JJJJ-MM-TT). */
export const berlinDay = (d = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date(d));

/** US-Handelstag → { open, day, phase: 'pre'|'live'|'post'|null } */
export function usSession(now = new Date()) {
  const ny = nyClock(now);
  const phase = !isNyseTradingDay(ny.day) ? null : ny.minutes < 9 * 60 + 30 ? 'pre' : ny.minutes < nyseCloseMinutes(ny.day) ? 'live' : 'post';
  return { open: phase === 'live', day: ny.day, phase };
}

async function scan({ backendUrl, secret }, market, tickers, columns) {
  const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/scrape-proxy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
    body: JSON.stringify({
      url: `https://scanner.tradingview.com/${market}/scan`, method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { symbols: { tickers, query: { types: [] } }, columns },
    }),
  });
  const w = await res.json().catch(() => null);
  if (!res.ok || !w?.ok) throw new Error(`Proxy: ${w?.error ?? res.status}`);
  if (w.status !== 200) throw new Error(`TV HTTP ${w.status}`);
  return new Map((JSON.parse(w.body)?.data ?? []).map((r) => [r.s, r.d]));
}

/** Transport über die scrape-proxy → { status, text } (für market-day-data.js). */
function proxyOf({ backendUrl, secret }) {
  return async (url, { method = 'GET', headers = {}, body } = {}) => {
    const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/scrape-proxy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
      body: JSON.stringify({ url, method, headers, body }),
    });
    const w = await res.json().catch(() => null);
    if (!res.ok || !w?.ok) throw new Error(`Proxy: ${w?.error ?? res.status}`);
    return { status: w.status, text: w.body ?? '' };
  };
}

let slopeCache = null;   // { day, slopes } – die SMA50-Steigung ändert sich im Tagesverlauf kaum

/** Bestand mit frischen Tageswerten: flache Kopien, `tv_data` nur in diesen Feldern überschrieben. */
async function liveUniverse(auth, universe) {
  const groups = new Map();
  for (const c of universe) {
    const ex = normalizeExchange(c.exchange);
    const market = EXCHANGE_TO_MARKET[ex], prefix = TV_PREFIX_MAP[ex];
    if (!market || !prefix) continue;
    if (!groups.has(market)) groups.set(market, []);
    groups.get(market).push([`${prefix}:${c.symbol}`, c]);
  }
  const fresh = new Map();
  let failed = 0;
  await Promise.all([...groups].map(async ([market, rows]) => {
    for (let i = 0; i < rows.length; i += CHUNK) {
      const part = rows.slice(i, i + CHUNK);
      try {
        const data = await scan(auth, market, part.map(([t]) => t), ROW_COLS);
        for (const [t, c] of part) if (data.get(t)?.[0] != null) fresh.set(c, data.get(t));
      } catch { failed += part.length; }
    }
  }));
  const out = universe.map((c) => {
    const d = fresh.get(c);
    if (!d) return c;
    return copyOf(c, { tv_data: { ...c.tv_data, close: d[0], change_1d: d[1], sma50: d[2], sma200: d[3], volume: d[4], average_volume_30d_calc: d[5] } });
  });
  return { universe: out, fresh: fresh.size, failed };
}

/**
 * Live-Ampel rechnen.
 * Vor der Eröffnung (`phase: 'pre'`) bleiben die Titelwerte auf dem gespeicherten Stand. Weltmärkte und `daxNews`
 * (Schlagzeilen {title, date}) ergeben die getrennte Ampel `abroad`.
 * @param {{ auth:{backendUrl,secret}, watch:object[], archive:object[], setups:object[], prevLight?:string|null, now?:Date }} p
 *   `setups` = ME-Titel der Watchlist ({symbol, exchange, level, score}), wie die App sie ohnehin rechnet.
 */
export async function computeLiveDay({ auth, watch = [], archive = [], setups = [], prevLight = null, daxNews = [], now = new Date() }) {
  const base = dedupeUniverse([watch, archive]);
  const proxy = proxyOf(auth);
  const ny = nyClock(now);
  const pre = usSession(now).phase === 'pre';
  const today = berlinDay(now);
  const slopesP = slopeCache?.day === ny.day ? Promise.resolve(slopeCache.slopes)
    : fetchSlopes(proxy).then((sl) => { slopeCache = { day: ny.day, slopes: sl }; return sl; });
  const [indices, rows, slopes, live, world] = await Promise.all([
    fetchIndices(proxy, { futures: pre }),
    fetchMarketRows(proxy).catch(() => null),
    slopesP.catch(() => ({})),
    pre ? { universe: base, fresh: 0, failed: 0 } : liveUniverse(auth, base),
    fetchWorld(proxy, today).catch(() => null),
  ]);
  if (!Object.keys(indices).length && !live.fresh) throw new Error('Keine Live-Daten vom Scanner');
  for (const k of ['SPX', 'NDX']) if (indices[k]) { indices[k].slope50 = slopes?.[k] ?? null; indices[k].trend = slopes?.trend?.[k] ?? null; }
  const frac = (ny.minutes - 570) / (nyseCloseMinutes(ny.day) - 570);
  const market = rows?.length ? marketBreadthOf(rows, { sessionFrac: pre ? 1 : frac }) : null;
  const watchKeys = new Set(watch.map((c) => `${c.symbol}:${c.exchange}`));
  const watchN = base.filter((c) => watchKeys.has(`${c.symbol}:${c.exchange}`)).length;
  const res = marketDay({ universe: live.universe, indices, market, watchN, setups, now, day: ny.day, session: !pre, prevLight: pre ? null : prevLight,
    world, mood: newsMood(daxNews, today, berlinDay) });
  // Eigene Titel hinter den Kacheln „Breite“, „Volumen“ und „Einstiege“ (Schlüssel SYMBOL:BÖRSE), mit denselben Kursen wie die Rechnung.
  const key = (c) => `${c.symbol}:${c.exchange}`;
  const rv = (t) => (t.volume != null && t.average_volume_30d_calc > 0 ? t.volume / t.average_volume_30d_calc : 0);
  const own = {
    above50: live.universe.filter((c) => c.tv_data.sma50 > 0 && c.tv_data.close > c.tv_data.sma50).map(key),
    volUp: live.universe.filter((c) => c.tv_data.change_1d > 0 && rv(c.tv_data) > 0).sort((a, b) => rv(b.tv_data) - rv(a.tv_data)).slice(0, 20).map(key),
    setups: setups.filter((s) => s.level === 'strong' || s.level === 'good').map(key),
  };
  return { ...res, own, world, phase: pre ? 'pre' : usSession(now).phase, live: { fresh: live.fresh, total: base.length, failed: live.failed } };
}
