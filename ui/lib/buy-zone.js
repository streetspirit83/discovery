/**
 * Kaufzone (seit 30.12.2026, Vorgabe David: ein schmales Band statt der umgerechneten Regelgrenzen) — reine Logik, kein DOM, kein Netz.
 * Die Handelsregel sagt, OB ein Einstieg passt, die Kaufzone, zu WELCHEM Preis: das schmale Band unter oder am Kurs, in dem die meisten unabhängigen Unterstützungen
 * zusammenfallen. Quelle: 180 Tageskerzen (`swing_analysis.ohlc`) und die SMA-Kurven dazu, alles in der Währung der Kerzen.
 *
 * Sieben Methoden, jede zählt höchstens einmal (Gewicht in BZ.w):
 *   swing   Wendepunkte        Tiefs und überschrittene Hochs der letzten 120 Tage, stärker mit jeder Berührung, schwächer mit dem Alter
 *   ma      Durchschnitte      SMA20/50/100/200, nur wenn die Linie steigt (SMA20 schwächer)
 *   chan    Trendkanal         untere Linie eines steigenden oder waagerechten Kanals (chart-patterns.js, seit 30.12.2026), stärker mit jeder Berührung
 *   vol     Volumen            Preisbereiche mit überdurchschnittlichem Handel der letzten 120 Tage
 *   avwap   Ø-Kaufpreis        volumengewichteter Durchschnittspreis seit Beginn des letzten Anstiegs
 *   fib     Rücksetzer-Marken  38,2 · 50 · 61,8 % des letzten Anstiegs
 *   pull    üblicher Rücksetzer  mittlere Tiefe der früheren Rücksetzer dieses Titels, vom letzten Hoch aus gerechnet
 *
 * Band: höchstens BZ.wide ATR breit (nie über BZ.maxPct %), gesucht von 0,3 ATR über bis BZ.reach ATR unter dem Kurs (höchstens BZ.maxDist %). Es gewinnt die höchste Summe der
 * Gewichte, je ATR Abstand etwas abgewertet. Danach wird es auf die beteiligten Marken zugeschnitten. Weniger als BZ.minKinds Methoden oder BZ.minSum Punkte = keine klare Zone.
 * `limit` { lo, hi } = Preisbereich, in dem die Handelsregel Ja sagt: Die Zone liegt immer ganz darin. `broken` = Schluss darunter, dann trägt die Zone nicht mehr.
 * Schwellen gesetzt, nicht im Rückblick geprüft; Unterstützungen sind im Test keine verlässlichen Prellmarken (`claude/test-supres-analysten-firmenzahlen.md`). Reine Anzeige.
 */
import { computeAtr, detectPivots } from './tv-swings.js?v=20261231w';
import { channelFloor } from './chart-patterns.js?v=20261231zc';

export const BZ = {
  look: 120, min: 60, freshDays: 10, wide: 0.9, thin: 0.35, maxPct: 5, above: 0.3, reach: 4.5, maxDist: 18, step: 0.05, fade: 0.1, minKinds: 2, minSum: 3, breakAtr: 0.5,
  w: { swing: 3, ma: 2.5, chan: 2, vol: 2, avwap: 1.5, pull: 1.5, fib: 1 },
};
export const BZ_KIND = { swing: 'Wendepunkte', ma: 'Durchschnitte', chan: 'Trendkanal', vol: 'Volumen', avwap: 'Ø-Kaufpreis', pull: 'Üblicher Rücksetzer', fib: 'Rücksetzer-Marken' };
const KINDS = Object.keys(BZ_KIND);
const median = (a) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Wechsel von Hoch und Tief ab `min` Abstand (ZigZag auf Tageshochs und -tiefs): [{ i, p, up }]. */
function legs(b, min) {
  const out = []; let dir = 0, hi = 0, lo = 0;
  for (let i = 1; i < b.length; i++) {
    if (b[i].high > b[hi].high) hi = i;
    if (b[i].low < b[lo].low) lo = i;
    if (dir >= 0 && b[hi].high - b[i].low >= min && hi < i) { out.push({ i: hi, p: b[hi].high, up: true }); dir = -1; lo = i; hi = i; }
    else if (dir <= 0 && b[i].high - b[lo].low >= min && lo < i) { out.push({ i: lo, p: b[lo].low, up: false }); dir = 1; hi = i; lo = i; }
  }
  return out;
}

/** Alle Marken [{ kind, label, p, s }], s = Stärke 0–1. */
function marksOf(b, sma, atr, price) {
  const n = b.length, m = [], add = (kind, label, p, s = 1) => { if (p > 0 && s > 0) m.push({ kind, label, p, s: clamp01(s) }); };
  const from = Math.max(0, n - BZ.look), win = b.slice(from);

  // Wendepunkte: Tiefs, dazu Hochs, über denen der Kurs später deutlich geschlossen hat (alter Widerstand wird Unterstützung).
  const pv = detectPivots(win, 3), piv = pv.lows.map((x) => ({ ...x, low: true }));
  for (const h of pv.highs) if (win.slice(h.i + 1).some((x) => x.close > h.price + 0.5 * atr)) piv.push(h);
  for (const x of piv) add('swing', x.low ? 'Tief' : 'altes Hoch', x.price, 0.65 * (1 - 0.5 * (win.length - 1 - x.i) / BZ.look));

  for (const [k, s] of [[20, 0.45], [50, 0.9], [100, 0.75], [200, 1]]) {
    const line = sma?.[k], v = line?.at(-1), was = line?.at(-11);
    if (v > 0 && was > 0 && v > was) add('ma', `SMA${k}`, v, s);
  }

  const ch = channelFloor(b);
  if (ch) add('chan', `Kanallinie, ${ch.touches} Berührungen`, ch.p, 0.4 + 0.1 * ch.touches);

  // Volumenprofil: Tagesvolumen gleichmäßig über Tief bis Hoch verteilt, Felder von 0,25 ATR; Gipfel ab dem 1,2-Fachen des Durchschnitts.
  if (win.filter((x) => x.volume > 0).length >= 40) {
    const lo = Math.min(...win.map((x) => x.low)), size = atr / 4, bins = Array(Math.max(1, Math.min(2000, Math.ceil((Math.max(...win.map((x) => x.high)) - lo) / size) + 1))).fill(0);
    for (const x of win) { const a = Math.floor((x.low - lo) / size), z = Math.min(bins.length - 1, Math.floor((x.high - lo) / size)); for (let q = a; q <= z; q++) bins[q] += (x.volume || 0) / (z - a + 1); }
    const sm = bins.map((_, i) => (bins[i - 1] ?? 0) / 4 + bins[i] / 2 + (bins[i + 1] ?? 0) / 4), avg = sm.reduce((s, v) => s + v, 0) / sm.length, top = Math.max(...sm);
    sm.forEach((v, i) => { if (v >= 1.2 * avg && v >= Math.max(...sm.slice(Math.max(0, i - 3), i + 4))) add('vol', 'viel gehandelt', lo + (i + 0.5) * size, v / top); });
  }

  // Letzter Anstieg: vom Tief vor dem höchsten Hoch der letzten 60 Tage bis zu diesem Hoch.
  let top = Math.max(0, n - 60); for (let i = top; i < n; i++) if (b[i].high >= b[top].high) top = i;
  let bot = Math.max(0, top - 90); for (let i = bot; i <= top; i++) if (b[i].low < b[bot].low) bot = i;
  const H = b[top].high, L = b[bot].low, rise = H - L;
  if (rise >= 4 * atr && top - bot >= 5) {
    for (const [r, s] of [[0.382, 1], [0.5, 1], [0.618, 1]]) add('fib', `${String(r * 100).replace('.', ',')} %`, H - r * rise, s);
    let pv2 = 0, v2 = 0; for (let i = bot; i < n; i++) { const x = b[i], v = x.volume || 0; pv2 += (x.high + x.low + x.close) / 3 * v; v2 += v; }
    if (v2 > 0) add('avwap', 'Ø seit Anstieg', pv2 / v2);
  }
  // Üblicher Rücksetzer: Median der abgeschlossenen Rücksetzer (Hoch → Tief ab 2,5 ATR), nach denen der Kurs das Hoch wieder überschritt.
  const z = legs(b, 2.5 * atr), deep = [];
  for (let i = 0; i + 1 < z.length; i++) if (z[i].up && !z[i + 1].up && b.slice(z[i + 1].i).some((x) => x.high > z[i].p)) deep.push(1 - z[i + 1].p / z[i].p);
  if (deep.length >= 2) add('pull', `−${(median(deep) * 100).toFixed(0)} % vom Hoch`, H * (1 - median(deep)));
  return m;
}

/** Summe je Methode in [lo, hi]: beste Marke zählt voll, weitere Wendepunkte und Linien verstärken bis höchstens 1. */
function judge(marks, lo, hi) {
  let sum = 0; const kinds = [], used = [];
  for (const k of KINDS) {
    const at = marks.filter((x) => x.kind === k && x.p >= lo && x.p <= hi).sort((a, b) => b.s - a.s);
    if (!at.length) continue;
    const s = clamp01(at.reduce((t, x, i) => t + x.s / (i + 1), 0));
    if (s < 0.3) continue;
    kinds.push(k); used.push(...at); sum += BZ.w[k] * s;
  }
  return { sum, kinds, used };
}

/**
 * @param bars [{ high, low, close, volume }], älteste zuerst. @param o { sma: { 20: [...] }, price, limit: { lo, hi } }
 * @returns { lo, hi, broken, kinds: [{ key, label, text }], n, of, grade, sum, atr } · { none: true } ohne klare Zone · null ohne genug Kerzen
 */
export function buyZone(bars, { sma = null, price = null, limit = null } = {}) {
  const b = (bars ?? []).filter((x) => x.high > 0 && x.low > 0 && x.close > 0);
  if (b.length < BZ.min) return null;
  const atr = computeAtr(b), p = price > 0 ? price : b.at(-1).close;
  if (!(atr > 0)) return null;
  const marks = marksOf(b, sma, atr, p), pad = 0.08 * atr, W = Math.min(BZ.wide * atr, p * BZ.maxPct / 100 - 2 * pad);
  const top = Math.min(p + BZ.above * atr, limit?.hi ?? Infinity), low = Math.max(p - BZ.reach * atr, p * (1 - BZ.maxDist / 100), limit?.lo ?? 0);
  let best = null;
  for (let hi = top; hi - W * 0.5 >= low; hi -= BZ.step * atr) {
    const lo = Math.max(low, hi - W), j = judge(marks, lo, hi);
    if (j.kinds.length < BZ.minKinds || j.sum < BZ.minSum) continue;
    const rank = j.sum * (1 - BZ.fade * Math.max(0, p - hi) / atr);
    if (!best || rank > best.rank + 1e-9) best = { ...j, rank, lo, hi };
  }
  if (!best) return { none: true, atr };
  const ps = best.used.map((x) => x.p); let lo = Math.max(low, Math.min(...ps) - pad), hi = Math.min(top, Math.max(...ps) + pad);
  if (hi - lo < BZ.thin * atr) { const mid = (hi + lo) / 2; hi = Math.min(top, mid + BZ.thin * atr / 2); lo = Math.max(low, hi - BZ.thin * atr); }
  const kinds = best.kinds.map((key) => ({ key, label: BZ_KIND[key], text: textOf(key, best.used.filter((x) => x.kind === key)) }));
  const n = kinds.length, grade = n >= 4 ? 'gut belegt' : n === 3 ? 'mäßig belegt' : 'schwach belegt';
  return { lo, hi, broken: lo - BZ.breakAtr * atr, kinds, n, of: KINDS.length, grade, sum: best.sum, atr };
}
function textOf(key, at) {
  if (key === 'swing') { const l = at.filter((x) => x.label === 'Tief').length, h = at.length - l; return [l ? `${l} ${l === 1 ? 'Tief' : 'Tiefs'}` : '', h ? `${h} ${h === 1 ? 'altes Hoch' : 'alte Hochs'}` : ''].filter(Boolean).join(', '); }
  return [...new Set(at.map((x) => x.label))].join(', ');
}

const cache = new WeakMap();
/** Kaufzone eines Kandidaten in Kerzen-Währung. `limit` in TV-Währung, `k` = Kerzen-Einheit je TV-Einheit (TV-Schluss gegen Kerzen-Schluss, fängt Pence/Pfund ab). */
export function buyZoneOf(c, limit = null) {
  const a = c?.swing_analysis, o = a?.ohlc;
  if (!Array.isArray(o) || !o.length) return null;
  if ((Date.now() - Date.parse(`${String(o.at(-1).date).slice(0, 10)}T00:00:00Z`)) / 864e5 > BZ.freshDays) return null;
  const tv = c.tv_data?.close ?? c.tv_data?.close_1m, last = o.at(-1).c, r = tv > 0 ? last / tv : 1;
  const k = r > 50 ? 100 : r < 0.02 ? 0.01 : 1, lim = limit && !limit.empty ? { lo: limit.lo * k, hi: limit.hi * k } : null;
  const key = `${lim?.lo}|${lim?.hi}|${tv}`, hit = cache.get(a);
  if (hit?.key === key) return hit.z;
  const z = buyZone(o.map((x) => ({ high: x.h, low: x.l, close: x.c, volume: x.v })), { sma: a.sma, price: tv > 0 ? tv * k : last, limit: lim });
  cache.set(a, { key, z });
  return z;
}
