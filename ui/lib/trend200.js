/**
 * 200er-Trend („200er“, seit 25.12.2026) — reine Logik. Verbindet zwei Fragen, die einzeln in die Irre führen:
 * Steht der Kurs über der SMA200, und steigt die Linie selbst?
 *
 *   Kurs über + Linie steigt  → up       Aufwärtstrend
 *   Kurs über + Linie flach   → flat     Übergang
 *   Kurs über + Linie fällt   → recover  Erholung, noch kein Aufwärtstrend
 *   Kurs unter + Linie steigt → dip      Trendbruch möglich
 *   Kurs unter, sonst         → down     kein Aufwärtstrend
 *
 * Richtung = Änderung der SMA200 über 20 Handelstage, flach bis ±0,5 % (wie `sma-trend.js`). Dazu 50 Handelstage: Läuft die Linie
 * jetzt weniger als halb so schnell wie im 50-Tage-Schnitt, „flacht ab“. Historie: Kerzen (`swing_analysis.sma`), sonst `tv_data.sma_hist`
 * (ab 10 Tagen, auf 20 hochgerechnet). `over` = Kurs mehr als 60 % über der Linie: im Rückblick deutlich mehr große Ausschläge.
 * Titel ohne SMA200 (kurze Historie): dieselbe Rechnung mit der Ersatzlinie aus `short-history.js`, Rückgabe `proxy: true`, `n` = Länge.
 */
import { anchorOf, SCALE } from './short-history.js?v=20261225b';
import { SIDE_BAND_PCT } from './sma-trend.js?v=20260831a';

export const T200 = { fast: 20, slow: 50, band: SIDE_BAND_PCT, over: 60, minDays: 10, freshDays: 10 };
export const T200_STATE = {
  up:      { label: 'Aufwärtstrend', chip: '▲ über',   short: 'über',       tone: 'pos',   rank: 4, text: 'Kurs über der SMA200, die Linie steigt.' },
  flat:    { label: 'Übergang', chip: '→ über',        short: 'über',     tone: 'warn',  rank: 3, text: 'Kurs über der SMA200, die Linie läuft seitwärts.' },
  recover: { label: 'Erholung', chip: '▼ über',        short: 'über',  tone: 'warn',  rank: 2, text: 'Kurs über der SMA200, aber die Linie fällt noch.' },
  dip:     { label: 'Unter der Linie', chip: '▲ unter', short: 'unter',  tone: 'warn',  rank: 1, text: 'Kurs unter der SMA200, die Linie steigt noch.' },
  down:    { label: 'Kein Aufwärtstrend', chip: '▼ unter', short: 'unter',     tone: 'neg',   rank: 0, text: 'Kurs unter der SMA200, die Linie steigt nicht.' },
};
const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

function series200(c) {
  const a = c?.swing_analysis, s = a?.sma?.[200] ?? a?.sma?.['200'];
  const day = a?.ohlc?.length ? String(a.ohlc[a.ohlc.length - 1]?.date ?? '').slice(0, 10) : null;
  if (Array.isArray(s) && day && (Date.now() - Date.parse(`${day}T00:00:00Z`)) / 864e5 <= T200.freshDays) {
    const v = s.map(num); let i = v.length; while (i > 0 && v[i - 1] != null) i--;
    if (v.length - i > T200.fast) return { v: v.slice(i), src: 'Kerzen' };
  }
  const h = c?.tv_data?.sma_hist;
  if (Array.isArray(h) && h.length > T200.minDays) return { v: h.map((r) => num(r[4])).filter(Boolean).reverse(), src: 'TV-Tageswerte' };
  return null;
}

const cache = new WeakMap();
/** { state, dist, s20, s50, dir, fading, over, days, src } oder null (ohne Kurs/SMA200). Ohne Historie: `dir` und `state` null. */
export function trend200(c) {
  const tv = c?.tv_data;
  if (!tv) return null;
  const hit = cache.get(c);
  if (hit && hit.tv === tv && hit.sw === c.swing_analysis) return hit.r;
  const r = compute(c, tv);
  cache.set(c, { tv, sw: c.swing_analysis, r });
  return r;
}
function compute(c, tv) {
  const close = num(tv.close) ?? num(tv.close_1m), s200 = num(tv.sma200);
  if (close && !s200) return proxy(c, close);
  if (!close || !s200) return null;
  const dist = (close / s200 - 1) * 100, s = series200(c);
  const base = { dist, over: dist > T200.over, s20: null, s50: null, dir: null, fading: false, days: 0, src: null, state: close > s200 ? null : 'down', known: false, n: 200, proxy: false };
  if (!s || s.v.length <= T200.minDays) return base;
  const n = s.v.length - 1, chg = (k) => (n >= k ? (s.v[n] / s.v[n - k] - 1) * 100 : null);
  const s20 = chg(T200.fast) ?? ((s.v[n] / s.v[0]) ** (T200.fast / n) - 1) * 100, s50 = chg(T200.slow);
  const dir = s20 > T200.band ? 'up' : s20 < -T200.band ? 'down' : 'side';
  const state = close > s200 ? { up: 'up', side: 'flat', down: 'recover' }[dir] : dir === 'up' ? 'dip' : 'down';
  return { ...base, s20, s50, dir, state, known: true, days: n, src: s.src,
    fading: s50 != null && s50 > 2 * T200.band && s20 < (s50 * T200.fast) / T200.slow / 2 };
}
/** Ersatz mit kürzerer Linie; `s20` fehlt, wenn die Richtung nur aus der Lage der Linien stammt. */
function proxy(c, close) {
  const a = anchorOf(c);
  if (!a) return null;
  const dist = (close / a.level - 1) * 100, band = T200.band * SCALE[a.n], n = a.series ? a.series.length - 1 : 0;
  const s20 = a.series ? (n >= T200.fast ? a.series[n] / a.series[n - T200.fast] - 1 : (a.series[n] / a.series[0]) ** (T200.fast / n) - 1) * 100 : null;
  const dir = s20 == null ? a.dir : s20 > band ? 'up' : s20 < -band ? 'down' : 'side';
  const state = dir == null ? (dist > 0 ? null : 'down') : dist > 0 ? { up: 'up', side: 'flat', down: 'recover' }[dir] : dir === 'up' ? 'dip' : 'down';
  return { state, dist, over: false, s20, s50: null, dir, fading: false, days: n, src: a.src, known: dir != null, n: a.n, proxy: true };
}
/** Sortierwert: Zustand, darin die Steigung. Ohne Historie null. */
export function trend200Sort(c) {
  const t = trend200(c);
  return t?.known ? T200_STATE[t.state].rank * 100 + Math.max(-49, Math.min(49, t.s20 ?? 0)) : null;
}
