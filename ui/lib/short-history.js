/**
 * Kurze Kurshistorie (seit 25.12.2026) — reine Logik. Titel wenige Wochen bis Monate nach dem Börsengang haben keine SMA200 und kein
 * volles Jahr. Statt „—“ rechnen Score neu, ME, TW, 200er, CRV und ±20 % dann mit Ersatzwerten, die überall als solche markiert sind.
 * Methode und Rückblick an 1.369 Börsengängen: docs/IPO_PROXIES.md.
 *
 *   Trendlinie: die längste SMA mit genug Verlauf statt der SMA200: 100 → 50 → 20 → 10 Handelstage (`anchorOf`).
 *   Kürzere Linien schwanken stärker, deshalb gilt „flach“ dort in einem breiteren Band (`SCALE`, gemessen an reifen Titeln).
 */
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const pos = (v) => (num(v) > 0 ? v : null);

export const SHORT = { lines: [100, 50, 20, 10], slopeDays: 10, freshDays: 10, ipoDays: 370, minDays: 10 };
/* Streuung der 20-Tage-Steigung gegen die SMA200 (reife Titel; 10 Tage fortgeschrieben). */
export const SCALE = { 200: 1, 100: 1.4, 50: 1.9, 20: 2.6, 10: 3.5 };

/** Erst seit Kurzem gehandelt? Maß ist die fehlende SMA200. */
export const isShort = (c) => { const tv = c?.tv_data; return Boolean(tv && tv.instrument_type !== 'fund' && pos(tv.close ?? tv.close_1m) && !pos(tv.sma200)); };

/** Alter in Tagen seit dem Börsengang, sofern TradingView das Datum kennt und es höchstens gut ein Jahr her ist. */
export function ipoAge(tv, now = Date.now()) {
  const t = num(tv?.ipo_offer_date);
  if (t == null) return null;
  const d = (now / 1000 - t) / 86400;
  return d >= 0 && d <= SHORT.ipoDays ? Math.round(d) : null;
}
/** Bekanntes, altes Datum: kein Börsengang, sondern nur eine junge Notiz an dieser Börse. */
const oldFirm = (tv, now = Date.now()) => { const t = num(tv?.ipo_offer_date); return t != null && (now / 1000 - t) / 86400 > SHORT.ipoDays; };

/** Spanne der Kurshistorie aus dem Scanner: TradingView setzt Perf.X auf den Wert seit Handelsbeginn, wenn X weiter zurückreicht. */
export function perfSpan(tv) {
  const all = num(tv?.perf_all);
  if (all == null) return null;
  const same = (v) => num(v) != null && Math.abs(v - all) < 0.01;
  return same(tv.perf_1m) ? '<1M' : same(tv.perf_3m) ? '1-3M' : same(tv.perf_6m) ? '3-6M' : same(tv.perf_y) ? '6-12M' : '>12M';
}

const cache = new WeakMap();
/** Verlauf der SMA n aus den Kerzen, sonst aus `tv_data.sma_hist` (20/50/100). Älteste zuerst. */
function lineSeries(c, n) {
  const o = c?.swing_analysis?.ohlc;
  if (Array.isArray(o) && o.length >= n + SHORT.slopeDays
    && (Date.now() - Date.parse(`${String(o[o.length - 1]?.date).slice(0, 10)}T00:00:00Z`)) / 864e5 <= SHORT.freshDays) {
    const cl = o.map((b) => pos(b.c)).filter(Boolean), out = [];
    for (let i = Math.max(n - 1, cl.length - 51); i < cl.length; i++) out.push(cl.slice(i - n + 1, i + 1).reduce((a, b) => a + b, 0) / n);
    if (out.length > SHORT.slopeDays) return { v: out, src: 'Kerzen' };
  }
  const k = { 20: 1, 50: 2, 100: 3 }[n], h = c?.tv_data?.sma_hist;
  if (k && Array.isArray(h)) {
    const v = h.map((r) => pos(r[k])).filter(Boolean).reverse();
    if (v.length > SHORT.slopeDays) return { v, src: 'TV-Tageswerte' };
  }
  return null;
}
/**
 * Ersatz-Trendlinie { n, level, series, src, dir } oder null (weniger als 10 Handelstage).
 * Zuerst die längste Linie mit Verlauf; ohne Verlauf die längste mit heutigem Wert, Richtung dann aus der Lage der nächstkürzeren Linie.
 */
export function anchorOf(c) {
  const tv = c?.tv_data;
  if (!isShort(c)) return null;
  const hit = cache.get(c);
  if (hit && hit.tv === tv && hit.sw === c.swing_analysis) return hit.r;
  const today = { 100: pos(tv.sma100), 50: pos(tv.sma50), 20: pos(tv.sma20), 10: pos(tv.ema10) };
  let r = null;
  for (const n of SHORT.lines) {
    const s = lineSeries(c, n);
    if (s) { r = { n, level: today[n] ?? s.v.at(-1), series: s.v, src: s.src, dir: null }; break; }
  }
  // Ohne Verlauf (nur der heutige Stand). Eine deutlich längere Linie geht vor: SMA100 heute schlägt den Verlauf der SMA20.
  const longest = SHORT.lines.find((n) => today[n]);
  if (longest && (!r || longest > 2 * r.n)) {
    const next = SHORT.lines.find((n) => n < longest && today[n]);
    const d = next ? (today[next] / today[longest] - 1) * 100 : null, band = 1;
    r = { n: longest, level: today[longest], series: null, src: 'Lage der Linien', dir: d == null ? null : d > band ? 'up' : d < -band ? 'down' : 'side' };
  }
  cache.set(c, { tv, sw: c.swing_analysis, r });
  return r;
}
export const lineName = (a) => `${a.n === 10 && a.src === 'Lage der Linien' ? 'EMA' : 'SMA'}${a.n}`;

/** Ein Satz für Tooltip und Detail-Sheet, null bei voller Historie. */
export function shortNote(c) {
  if (!isShort(c)) return null;
  const tv = c.tv_data, d = ipoAge(tv), a = anchorOf(c);
  const w = d == null ? null : d < 70 ? `${Math.max(1, Math.round(d / 7))} Woche${Math.round(d / 7) > 1 ? 'n' : ''}` : `${Math.round(d / 30.4)} Monaten`;
  return `${w ? `Börsengang vor ${w}` : 'Kurze Kurshistorie'}: Ersatzwerte${a ? ` mit ${lineName(a)} statt SMA200` : ''}`;
}
