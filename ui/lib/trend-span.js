/**
 * Trenddauer und Entwicklung seit Beginn, dazu Steigung der SMA20 (seit 29.12.2026, Vorgabe David) — reine Logik, reine Anzeige.
 *
 *   Beginn     letzter Tag, an dem die SMA20 die SMA50 gekreuzt hat (darüber = aufwärts, darunter = abwärts)
 *   Dauer      Handelstage seitdem
 *   Entwicklung Schlusskurs jetzt gegen den Schluss am Tag der Kreuzung
 *
 * Reihe wie die Trend-Ampel (`trendSeries`: Tageskerzen, ab dem letzten Kerzentag TV-Werte). Die ersten 49 Kerzen bekommen ihre SMA aus
 * `swing_analysis.sma`, damit rund 180 Handelstage reichen. Liegt die Kreuzung davor, ist die Dauer eine Untergrenze (`min`); ohne genug
 * Historie (`SPAN.minOpen`) gibt es dann keinen Wert statt einer zu kurzen Dauer.
 * Nicht dasselbe wie die Spalte „Dauer“ (Alter des Bias). Im Rückblick nicht geprüft.
 */
import { trendSeries } from './trend-light.js?v=20261229c';

export const SPAN = { minOpen: 100, month: 21, minPace: 10 };
export const S20 = { fast: 5, slow: 20, flat: 0.3 };
const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

/** Tagesreihe [{day, c, s20, s50}], älteste zuerst, frühe Kerzen aus den gespeicherten SMA-Reihen ergänzt. */
function points(c, now) {
  const p = trendSeries(c, c.tv_data, now), a = c.swing_analysis, o = a?.ohlc, get = (n) => a?.sma?.[n] ?? a?.sma?.[String(n)];
  const a20 = get(20), a50 = get(50);
  if (!Array.isArray(o) || a20?.length !== o.length || a50?.length !== o.length || !p.some((x) => !num(x.s50))) return p;
  const by = new Map(o.map((b, i) => [String(b.date).slice(0, 10), i]));
  return p.map((x) => { const i = num(x.s50) && num(x.s20) ? null : by.get(x.day); return i == null ? x : { ...x, s20: num(x.s20) ?? num(a20[i]), s50: num(x.s50) ?? num(a50[i]) }; });
}

/** Rechnung auf einer Reihe: { dir: 1|-1, days, min, perf, pace, from } oder null. `pace` = % je Monat (21 Handelstage), erst ab 10 Tagen. */
export function spanOf(p) {
  const n = p.length - 1, side = (x) => (num(x?.s20) && num(x.s50) && x.s20 !== x.s50 ? Math.sign(x.s20 - x.s50) : null), dir = side(p[n]);
  if (!dir || !num(p[n].c)) return null;
  let i = n;
  while (i > 0 && side(p[i - 1]) === dir) i--;
  const min = i === 0 || side(p[i - 1]) == null, days = n - i;
  if ((min && days < SPAN.minOpen) || !num(p[i].c)) return null;
  const f = p[n].c / p[i].c;
  return { dir, days, min, perf: (f - 1) * 100, pace: days >= SPAN.minPace ? (f ** (SPAN.month / days) - 1) * 100 : null, from: p[i].day };
}
/** Änderung der SMA20 in % über 5 und 20 Handelstage: { p5, p20, dir } oder null; `p20` fehlt bei kürzerer Historie. */
export function slope20Of(p) {
  const v = p.map((x) => num(x.s20)), n = v.length - 1, chg = (k) => (n >= k && v[n] && v[n - k] ? (v[n] / v[n - k] - 1) * 100 : null), p5 = chg(S20.fast);
  return p5 == null ? null : { p5, p20: chg(S20.slow), dir: p5 > S20.flat ? 'up' : p5 < -S20.flat ? 'down' : 'side' };
}

/** Länge der Kurslinie auf der Karte: 3 Monate. */
export const LINE_DAYS = 63;
/** Bekannte SMA200 je Handelstag in Heimatwährung: Reihe der Kerzen, TV-Tageswerte gehen vor. Map(Tag → Preis) */
export function sma200ByDay(c) {
  const a = c?.swing_analysis, o = a?.ohlc, v = a?.sma?.[200] ?? a?.sma?.['200'], m = new Map();
  if (Array.isArray(o) && v?.length === o.length) o.forEach((b, i) => { if (num(v[i])) m.set(String(b.date).slice(0, 10), v[i]); });
  for (const r of Array.isArray(c?.tv_data?.sma_hist) ? c.tv_data.sma_hist : []) if (num(r?.[4])) m.set(r[0], r[4]); else m.delete(r?.[0]);
  return m;
}
/** SMA200 zum Raster der Reihe `p`; letzter Tag ersatzweise der heutige TV-Wert. null = unbekannt. */
function sma200Of(c, p) {
  const by = sma200ByDay(c);
  return p.map((x, i) => by.get(x.day) ?? (i === p.length - 1 ? num(c.tv_data.sma200) : null));
}
/** Ohne Kerzen (sie laden nach der ersten Zeichnung): kurze Reihe `c.line` aus der Liste, danach die TV-Tageswerte. { line, s200 } oder null. */
function shortLine(c, now) {
  const l = c.line, tv = c.tv_data;
  if (!l?.c?.length || (now - Date.parse(`${l.to}T00:00:00Z`)) / 864e5 > 10) return null;
  const f = num(tv.close) ? tv.close / l.c.at(-1) : 1; if (f < 0.6 || f > 1.6) return null;
  const by = new Map((Array.isArray(tv.sma_hist) ? tv.sma_hist : []).map((r) => [r[0], num(r[4])])), add = trendSeries(c, tv, now).filter((x) => x.day > l.to);
  const s = l.s?.length === l.c.length ? l.s : l.c.map(() => null);
  return { line: [...l.c.map(num), ...add.map((x) => num(x.c))].slice(-LINE_DAYS - 1), s200: [...s.map(num), ...add.map((x, i) => by.get(x.day) ?? (i === add.length - 1 ? num(tv.sma200) : null))].slice(-LINE_DAYS - 1) };
}
const cache = new WeakMap();
function both(c, now) {
  if (!c?.tv_data) return null;
  const hit = cache.get(c);
  if (hit && hit.tv === c.tv_data && hit.sw === c.swing_analysis) return hit;
  const p = points(c, now), r = { line: p.slice(-LINE_DAYS - 1).map((x) => num(x.c)), s200: sma200Of(c, p.slice(-LINE_DAYS - 1)), tv: c.tv_data, sw: c.swing_analysis, span: p.length ? spanOf(p) : null, s20: p.length ? slope20Of(p) : null };
  if (!c.swing_analysis?.ohlc?.length) Object.assign(r, shortLine(c, now));
  cache.set(c, r);
  return r;
}
export const trendSpan = (c, now = Date.now()) => both(c, now)?.span ?? null;
/** Schlusskurse der letzten 3 Monate, älteste zuerst (null = Tag ohne Schluss); [] ohne Daten. */
export const trendLine = (c, now = Date.now()) => both(c, now)?.line ?? [];
/** SMA200 zum selben Raster wie `trendLine`. */
export const trendLine200 = (c, now = Date.now()) => both(c, now)?.s200 ?? [];
export const sma20Slope = (c, now = Date.now()) => both(c, now)?.s20 ?? null;
