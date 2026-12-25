/**
 * Kerzen-Merkmale für ME und TW (seit 25.12.2026) — reine Logik, kein DOM. Quelle: `swing_analysis.ohlc` (180 Tageskerzen mit Volumen).
 * Alles sind Verhältnisse oder Prozente, also unabhängig von der Währung. Ohne frische Kerzen null: die Aufrufer nutzen dann
 * Scanner-Näherungen oder lassen den Baustein weg.
 */
const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
export const BARS = { freshDays: 10, min: 25, full: 80, pivot: 4, look: 70, volN: 20, tol: 0.5 };

/** Frische Kerzen [{c,h,l,v}] (älteste zuerst) oder null. */
export function freshBars(c) {
  const o = c?.swing_analysis?.ohlc;
  if (!Array.isArray(o) || o.length < BARS.min) return null;
  const age = (Date.now() - Date.parse(`${String(o[o.length - 1].date).slice(0, 10)}T00:00:00Z`)) / 864e5;
  if (!(age <= BARS.freshDays)) return null;
  const b = o.filter((x) => num(x.c)).map((x) => ({ c: x.c, h: num(x.h) ?? x.c, l: num(x.l) ?? x.c, v: num(x.v) }));
  return b.length >= BARS.min ? b : null;
}

const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const smaAt = (b, n, i) => (i + 1 >= n ? mean(b.slice(i + 1 - n, i + 1).map((x) => x.c)) : null);
function emaSeries(b, n) {
  const k = 2 / (n + 1); let e = b[0].c;
  return b.map((x) => (e = x.c * k + e * (1 - k)));
}
function rsiSeries(b, n = 14) {
  const out = Array(b.length).fill(null); let g = 0, l = 0;
  for (let i = 1; i < b.length; i++) {
    const d = b[i].c - b[i - 1].c, u = Math.max(d, 0), w = Math.max(-d, 0);
    if (i <= n) { g += u / n; l += w / n; } else { g = (g * (n - 1) + u) / n; l = (l * (n - 1) + w) / n; }
    if (i >= n) out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return out;
}
function atrpSeries(b, n = 14) {
  const out = Array(b.length).fill(null); let a = null; const tr = [];
  for (let i = 1; i < b.length; i++) {
    const p = b[i - 1].c, t = Math.max(b[i].h, p) - Math.min(b[i].l, p);
    if (a == null) { tr.push(t); if (tr.length === n) a = mean(tr); } else a = (a * (n - 1) + t) / n;
    if (a != null) out[i] = (a / b[i].c) * 100;
  }
  return out;
}

/** Indexreihen einmal je Kerzensatz; `featuresAt` liest sie an einem beliebigen Tag. */
export function prepare(b) {
  return { b, ema20: emaSeries(b, 20), rsi: rsiSeries(b), atrp: atrpSeries(b) };
}

/** Wendepunkte: Hoch bzw. Tief höher/tiefer als `pivot` Tage davor und danach, nur bis Tag i sichtbar. */
function pivots(b, i) {
  const k = BARS.pivot, hi = [], lo = [];
  for (let j = Math.max(k, i - BARS.look); j <= i - k; j++) {
    let H = true, L = true;
    for (let q = j - k; q <= j + k; q++) { if (b[q].h > b[j].h) H = false; if (b[q].l < b[j].l) L = false; }
    if (H && (!hi.length || j - hi[hi.length - 1] > 1)) hi.push(j);
    if (L && (!lo.length || j - lo[lo.length - 1] > 1)) lo.push(j);
  }
  return { hi, lo };
}

/** Merkmale zum Tag i (Standard: letzte Kerze). */
export function featuresAt(p, i = p.b.length - 1) {
  const { b } = p;
  if (i < 24) return null;
  // Kurze Historie: die ersten drei Handelstage nach dem Börsengang haben ein Vielfaches des üblichen Volumens und zählen nicht als Maßstab.
  const young = b.length < 180, v0 = young ? 3 : 0, minPrev = young ? 8 : 30;
  const close = b[i].c, tol = 1 - BARS.tol / 100;
  const { hi, lo } = pivots(b, i);
  const [h1, h2] = [hi.at(-1), hi.at(-2)], [l1, l2] = [lo.at(-1), lo.at(-2)];
  const lowerHigh = h2 == null ? null : b[h1].h < b[h2].h * tol && close < b[h1].h;
  // Tieferes Tief: letztes Tief unter dem vorletzten oder der Kurs schließt schon darunter.
  const lowerLow = l1 == null ? null : close < b[l1].l * tol || (l2 != null && b[l1].l < b[l2].l * tol);

  const win = [], prev = b.slice(Math.max(v0, i - 69), Math.max(v0, i - 19)).map((x) => x.v).filter(Boolean);
  for (let j = Math.max(1, i - BARS.volN + 1); j <= i; j++) win.push({ d: b[j].c / b[j - 1].c - 1, v: b[j].v });
  const okVol = win.filter((x) => x.v).length >= 15 && prev.length >= minPrev;
  const up = win.filter((x) => x.v && x.d > 0).map((x) => x.v), dn = win.filter((x) => x.v && x.d < 0).map((x) => x.v);
  const base = okVol ? mean(prev) : null;
  const sellRatio = okVol && up.length >= 3 && dn.length >= 3 ? mean(dn) / mean(up) : null;
  const sellDays = okVol ? win.filter((x) => x.v && x.d < -0.005 && x.v > 1.2 * base).length : null;
  // Volumen der letzten 3 Tage gegen die 20 davor, dazu ob der Kurs in diesen 3 Tagen stieg.
  const v3 = [b[i], b[i - 1], b[i - 2]].map((x) => x.v).filter(Boolean), v20 = b.slice(Math.max(v0, i - 22), i - 2).map((x) => x.v).filter(Boolean);
  const turnVol = v3.length === 3 && v20.length >= 15 ? mean(v3) / mean(v20) : null;
  const up3 = close > b[i - 3].c;

  // Rücksetzer: vom höchsten Schluss der letzten 63 Tage bis zum tiefsten Schluss danach.
  let top = Math.max(1, i - 62); for (let j = top; j <= i; j++) if (b[j].c >= b[top].c) top = j;
  let bot = top; for (let j = top; j <= i; j++) if (b[j].c < b[bot].c) bot = j;
  let pullVol = null;
  if (bot - top >= 3 && top >= (young ? v0 + 8 : 30)) {
    const d = []; for (let j = top + 1; j <= bot; j++) if (b[j].c < b[j - 1].c && b[j].v) d.push(b[j].v);
    const a = b.slice(Math.max(v0, top - 50), top).map((x) => x.v).filter(Boolean);
    if (d.length >= 2 && a.length >= (young ? 8 : 25)) pullVol = mean(d) / mean(a);
  }

  // Divergenz: letztes Hoch (höchstens 15 Tage alt) über dem vorigen, RSI dort mindestens 3 Punkte tiefer.
  const div = h2 == null ? false : i - h1 <= 15 && b[h1].h > b[h2].h && p.rsi[h1] != null && p.rsi[h2] != null && p.rsi[h1] < p.rsi[h2] - 3;
  const ch = (n) => (i >= n ? (close / b[i - n].c - 1) * 100 : null);
  return {
    close, lowerHigh, lowerLow, sellRatio, sellDays, turnVol, up3, pullVol, pullDays: bot - top, div,
    m1: ch(21), m3: ch(63), w1: ch(5), ema20: p.ema20[i], sma50: smaAt(b, 50, i),
    atrpRatio: p.atrp[i] && p.atrp[i - 20] ? p.atrp[i] / p.atrp[i - 20] : null,
  };
}

const cache = new WeakMap();
/** Merkmale eines Kandidaten { now, d5, d20 } oder null ohne frische Kerzen; je Kerzensatz einmal gerechnet. */
export function barFeatures(c) {
  const key = c?.swing_analysis;
  if (!key) return null;
  if (cache.has(key)) return cache.get(key);
  const b = freshBars(c);
  let r = null;
  if (b) { const p = prepare(b), n = b.length - 1; r = { now: featuresAt(p, n), d5: featuresAt(p, n - 5), d20: featuresAt(p, n - 20) }; }
  cache.set(key, r);
  return r;
}

/** Struktur { lowerHigh, lowerLow, approx }: aus Kerzen, sonst genähert aus den Monats- und 3-Monats-Marken des Scanners. */
export function structureOf(c, f = barFeatures(c)?.now) {
  if (f && f.lowerHigh != null && f.lowerLow != null) return { lowerHigh: f.lowerHigh, lowerLow: f.lowerLow, approx: false };
  const tv = c?.tv_data, h1 = num(tv?.high_1m), h3 = num(tv?.high_3m), l1 = num(tv?.low_1m), l3 = num(tv?.low_3m);
  if (!h1 || !h3 || !l1 || !l3) return null;
  return { lowerHigh: h1 < h3 * 0.98, lowerLow: l1 <= l3 * 1.005, approx: true };
}
