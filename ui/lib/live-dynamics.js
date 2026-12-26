/**
 * Live-Dynamik je Aktie (seit 23.12.2026, Viktor/Mira): zwei Werte aus dem TradingView-Scanner.
 *   · `dist` = (Kurs − Tages-VWAP) ÷ ATR → Richtung: Wer hat heute die Oberhand?
 *   · `rel`  = Volumen gegen die übliche Menge zur gleichen Uhrzeit, geteilt durch den Median des Marktes am selben Tag
 *              (1 = so viel wie der mittlere Titel, ab `DYN.loud` auffällig). Ohne diesen Bezug wäre an ruhigen Tagen
 *              nichts und an hektischen alles auffällig.
 * Nur `VWAP|5` ist ein echter Tages-VWAP; das Feld `VWAP` ohne Zeitraum ist bloß (Hoch + Tief + Schluss) / 3.
 * Kurse kommen meist 15 min verzögert; ausserhalb des Handels gilt der letzte Schluss. LS-Kurse nie mit diesem VWAP verrechnen.
 *
 *   · `x`    = (Tagesveränderung − Median des Marktes) ÷ ATR in % → stärker oder schwächer als der Markt (seit 25.12.2026, Achse der Dynamik-Karte;
 *              anders als der VWAP-Abstand über Stunden und Tage vergleichbar, Zeitstände in `dyn-stands.js`)
 *
 *   · `chg`  = Tagesveränderung für die Dynamik im Briefing (seit 26.12.2026). Vor der US-Eröffnung (ab 4:00 New York) gilt für US-Titel die Vorbörse
 *              (`premarket_change`, `pre: true`), sonst stünde dort bis 15:30 Uhr der Vortag; `x` rechnet dann gegen den Median der Vorbörse, `vol` ist 1.
 *   · `day`  = Handelstag des Kurses; Titel mit älterem Tag als der jüngste zählen in der Dynamik nicht (Börse zu, `currentOnly` in `dyn-stands.js`).
 *
 * Im Browser wird nichts gespeichert: Werte liegen nur im Speicher (`dynOf`), geteilt von Spalte „Dyn“ und Matrix im Briefing.
 * Kosten: je Markt ein Abruf je 400 Titel plus einer für den Marktvergleich, höchstens alle 15 min (`ttlMs`).
 */
import { EXCHANGE_TO_MARKET, TV_PREFIX_MAP } from './tv-enrichment.js?v=20261226b';
import { normalizeExchange } from './exchange-map.js';
import { isNyseTradingDay, isXetraTradingDay, isWeekend, nyseCloseMinutes } from './market-calendar.js?v=20261218a';

/** Schwellen: Startwerte vom 22.12.2026 (ein ruhiger Handelstag, 1.429 US-Titel), noch nachzuprüfen. */
export const DYN = { loud: 1.5, near: 0.05, far: 0.2 };
const COLS = ['close', 'change', 'VWAP|5', 'ATR', 'relative_volume_intraday|5', 'time_business_day', 'premarket_change', 'premarket_time'];
const RV = 'relative_volume_intraday|5';
const CHUNK = 400;
const COUNTRY = { XETR: 'Germany', LSE: 'United Kingdom' };   // dort stehen viele fremde Zweitlistings

const store = new Map();      // SYMBOL:BÖRSE → { dist, rel, change, at }
const norms = new Map();      // Markt/Börse → { v, at }
const tried = new Map();      // SYMBOL:BÖRSE → letzter Abrufversuch (auch ohne Treffer)
let running = Promise.resolve();

const num = (v) => (Number.isFinite(v) ? v : null);
export const dynKey = (c) => `${String(c?.symbol ?? '').toUpperCase()}:${normalizeExchange(c?.exchange) ?? ''}`;

/** Zuletzt geladene Dynamik eines Titels oder null. */
export const dynOf = (c) => store.get(dynKey(c)) ?? null;

/** Sortierwert: Richtung × Volumen, starker Schub zuerst, starker Abverkauf zuletzt. */
export function dynSort(c) {
  const d = dynOf(c);
  return d?.dist == null ? null : d.dist * Math.min(d.rel ?? 1, 4);
}

export function medianOf(list) {
  const a = list.filter((v) => Number.isFinite(v) && v > 0).sort((x, y) => x - y);
  if (!a.length) return null;
  const m = a.length >> 1;
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

/** Scanner-Zeile (Reihenfolge `COLS`) → { dist, rel, change, x } oder null. `med` = Median der Tagesveränderung des Marktes. */
export function dynFromRow(d, norm, med = null, { preDay = null, medPre = null } = {}) {
  const close = num(d?.[0]), vwap = num(d?.[2]), atr = num(d?.[3]), rv = num(d?.[4]);
  if (close == null || !(vwap > 0) || !(atr > 0)) return null;
  const change = num(d[1]);
  const rel = rv != null && norm > 0 ? rv / norm : null, pc = num(d[6]);
  const pre = preDay != null && pc != null && num(d[7]) != null && NY_DAY.format(new Date(d[7] * 1000)) === preDay;
  const chg = pre ? pc : change, m = pre ? medPre : med;
  return { dist: (close - vwap) / atr, rel, change, chg, vol: pre ? 1 : rel, pre, day: pre ? preDay : num(d[5]) != null ? new Date(d[5] * 1000).toISOString().slice(0, 10) : null,
    x: chg != null && m != null ? (chg - m) / ((atr / close) * 100) : null };
}

const NY_DAY = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' });
/** New-York-Tag, solange die US-Vorbörse läuft (4:00 bis zur Eröffnung), sonst null. */
export function preMarketDay(now = new Date()) {
  const ny = clock('America/New_York', now);
  return isNyseTradingDay(ny.day) && ny.min >= 240 && ny.min < 570 ? ny.day : null;
}

const clock = (tz, now) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
};

/** Welche Börsen handeln gerade (samt 20 min Nachlauf für die Verzögerung)? → { us, eu, weekend } */
export function tradingNow(now = new Date()) {
  const ny = clock('America/New_York', now), be = clock('Europe/Berlin', now);
  return {
    us: isNyseTradingDay(ny.day) && ny.min >= 570 && ny.min < nyseCloseMinutes(ny.day) + 20,
    eu: isXetraTradingDay(be.day) && be.min >= 540 && be.min < 1070,
    weekend: isWeekend(be.day),
  };
}

/** Wie lange gelten geladene Werte: im Handel 15 min, sonst 2 h, am Wochenende die ganze Sitzung. */
export function ttlMs(now = new Date()) {
  const o = tradingNow(now);
  return o.us || o.eu || preMarketDay(now) ? 15 * 60e3 - 30e3 : o.weekend ? Infinity : 2 * 3600e3;
}

async function scan({ backendUrl, secret, direct = false }, market, body) {
  if (direct) {                                                  // GitHub Action: ohne Netlify-Proxy
    const r = await fetch(`https://scanner.tradingview.com/${market}/scan`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`TV HTTP ${r.status}`);
    return (await r.json())?.data ?? [];
  }
  const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/scrape-proxy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-discovery-secret': secret },
    body: JSON.stringify({ url: `https://scanner.tradingview.com/${market}/scan`, method: 'POST', headers: { 'Content-Type': 'application/json' }, body }),
  });
  const w = await res.json().catch(() => null);
  if (!res.ok || !w?.ok) throw new Error(`Proxy: ${w?.error ?? res.status}`);
  if (w.status !== 200) throw new Error(`TV HTTP ${w.status}`);
  return JSON.parse(w.body)?.data ?? [];
}

/** Median von relativem Volumen (`v`) und Tagesveränderung (`med`) der grossen Titel eines Marktes = „normal“ an diesem Tag. */
async function loadNorm(auth, market, ex, maxAge) {
  const key = market === 'america' ? market : ex;
  const old = norms.get(key);
  if (old && Date.now() - old.at < maxAge) return old;
  const us = market === 'america';
  const filter = [{ left: 'type', operation: 'equal', right: 'stock' }, { left: RV, operation: 'nempty' }];
  if (us) filter.push({ left: 'is_primary', operation: 'equal', right: true });
  else filter.push({ left: 'exchange', operation: 'equal', right: TV_PREFIX_MAP[ex] });
  if (COUNTRY[ex]) filter.push({ left: 'country', operation: 'equal', right: COUNTRY[ex] });
  const rows = await scan(auth, market, { filter, columns: [RV, 'change', 'premarket_change'], sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, range: [0, us ? 1500 : 200] });
  const v = medianOf(rows.map((r) => r.d?.[0]));
  const ch = rows.map((r) => num(r.d?.[1])).filter((c) => c != null).sort((a, b) => a - b);
  const pr = us ? rows.map((r) => num(r.d?.[2])).filter((c) => c != null).sort((a, b) => a - b) : [];
  const n = { v, med: ch.length ? ch[ch.length >> 1] : null, medPre: pr.length ? pr[pr.length >> 1] : null, at: Date.now() };
  if (v) norms.set(key, n);
  return v ? n : old ?? null;
}

async function load(auth, cands, force) {
  const ttl = ttlMs(), now = Date.now(), preDay = preMarketDay();
  const groups = new Map();
  const seen = new Set();
  for (const c of cands) {
    const k = dynKey(c), ex = normalizeExchange(c.exchange);
    const market = EXCHANGE_TO_MARKET[ex], prefix = TV_PREFIX_MAP[ex];
    if (!market || !prefix || seen.has(k)) continue;
    seen.add(k);
    if (!force && now - (tried.get(k) ?? -Infinity) < ttl) continue;
    const g = market === 'america' ? market : ex;
    if (!groups.has(g)) groups.set(g, { market, ex, rows: [] });
    groups.get(g).rows.push([`${prefix}:${String(c.symbol).toUpperCase()}`, k]);
  }
  let changed = 0, failed = 0, error = null;
  await Promise.all([...groups.values()].map(async ({ market, ex, rows }) => {
    try {
      const norm = await loadNorm(auth, market, ex, force ? 60e3 : ttl).catch(() => null);
      for (let i = 0; i < rows.length; i += CHUNK) {
        const part = rows.slice(i, i + CHUNK);
        const data = new Map((await scan(auth, market, { symbols: { tickers: part.map(([t]) => t), query: { types: [] } }, columns: COLS })).map((r) => [r.s, r.d]));
        for (const [t, k] of part) {
          tried.set(k, Date.now());
          const d = dynFromRow(data.get(t), norm?.v, norm?.med, market === 'america' ? { preDay, medPre: norm?.medPre } : {});
          if (d) { store.set(k, { ...d, at: Date.now() }); changed++; }
        }
      }
    } catch (e) { failed += rows.length; error = e; }
  }));
  return { changed, failed, error };
}

/** Fehlende oder abgelaufene Werte nachladen. Aufrufe laufen nacheinander, damit Spalte und Matrix nicht doppelt laden. */
export function loadDynamics(auth, cands, { force = false } = {}) {
  const run = running.then(() => load(auth, cands, force));
  running = run.catch(() => {});
  return run;
}
