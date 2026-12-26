/**
 * AP6 · Teil-Backtest der Markttag-Ampel (seit 21.12.2026, Jonas). Rechnet die Bausteine, die es historisch frei gibt –
 * Indextrend (S&P 500, Nasdaq 100) und VIX –, Tag für Tag mit genau der App-Logik (`marketDay` aus ui/lib/market-day.js)
 * und misst den S&P 500 danach (1, 5, 21 Handelstage). Vergleich: das einfache Signal „S&P 500 über SMA200“.
 * Marktbreite, Volumen, Vorbörse und Einstiege fehlen historisch; die Teil-Ampel normiert auf Trend + VIX (45 Punkte).
 *
 * Aufruf: node tools/backtest/ampel.mjs [Jahre=5] [--json out.json]   (Yahoo chart v8 direkt, ohne Schlüssel)
 */
import { marketDay, smaSlope } from '../../ui/lib/market-day.js';

const YEARS = Number(process.argv[2]) || 5;
const OUT = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const H = [1, 5, 21];
const YF = { Origin: 'https://finance.yahoo.com', Referer: 'https://finance.yahoo.com/', 'User-Agent': 'Mozilla/5.0' };

async function series(sym) {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=10y&interval=1d`, { headers: YF });
  if (!r.ok) throw new Error(`${sym}: HTTP ${r.status}`);
  const res = (await r.json()).chart.result[0];
  const c = res.indicators.quote[0].close;
  const out = new Map();
  res.timestamp.forEach((t, i) => { if (c[i] != null) out.set(new Date(t * 1000).toISOString().slice(0, 10), c[i]); });
  return out;
}
const sma = (a, i, n) => (i + 1 >= n ? a.slice(i + 1 - n, i + 1).reduce((s, x) => s + x, 0) / n : null);

export function stats(xs) {
  const v = xs.filter((x) => x != null).sort((a, b) => a - b);
  if (!v.length) return { n: 0 };
  const mean = v.reduce((s, x) => s + x, 0) / v.length;
  const sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / v.length);
  return { n: v.length, mean: +mean.toFixed(2), median: +v[v.length >> 1].toFixed(2), hit: +((v.filter((x) => x > 0).length / v.length) * 100).toFixed(1),
    sd: +sd.toFixed(2), p10: +v[Math.floor(v.length * 0.1)].toFixed(2) };
}
export function spearman(a, b) {
  const p = a.map((x, i) => [x, b[i]]).filter(([x, y]) => x != null && y != null);
  const rank = (arr) => { const s = arr.map((x, i) => [x, i]).sort((m, n) => m[0] - n[0]); const r = []; s.forEach(([, i], k) => { r[i] = k; }); return r; };
  const ra = rank(p.map((x) => x[0])), rb = rank(p.map((x) => x[1])), n = p.length;
  const d2 = ra.reduce((s, r, i) => s + (r - rb[i]) ** 2, 0);
  return n > 2 ? +(1 - (6 * d2) / (n * (n * n - 1))).toFixed(3) : null;
}

const [spx, ndx, vix] = await Promise.all(['^GSPC', '^NDX', '^VIX'].map(series));
const days = [...spx.keys()].filter((d) => ndx.has(d) && vix.has(d)).sort();
const S = days.map((d) => spx.get(d)), N = days.map((d) => ndx.get(d)), V = days.map((d) => vix.get(d));
const from = new Date(); from.setFullYear(from.getFullYear() - YEARS);
const start = days.findIndex((d) => d >= from.toISOString().slice(0, 10));

const ix = (a, i) => ({ close: a[i], change: (a[i] / a[i - 1] - 1) * 100, sma20: sma(a, i, 20), sma50: sma(a, i, 50), sma200: sma(a, i, 200), slope50: smaSlope(a.slice(0, i + 1)) });
const rows = [];
for (let i = Math.max(start, 271); i < days.length; i++) {
  const md = marketDay({ day: days[i], indices: { SPX: ix(S, i), NDX: ix(N, i), VIX: { close: V[i], change: (V[i] / V[i - 1] - 1) * 100 } } });
  const pt = Object.fromEntries(md.parts.map((p) => [p.key, p.points]));
  const max = md.parts.reduce((s, p) => s + p.max, 0);
  const score = Math.round((md.parts.reduce((s, p) => s + p.points, 0) / max) * 100);
  let light = score >= 65 ? 'green' : score >= 45 ? 'yellow' : 'red';
  if (V[i] >= 30) light = 'red';
  if (S[i] < sma(S, i, 200) && N[i] < sma(N, i, 200) && light === 'green') light = 'yellow';
  const fwd = Object.fromEntries(H.map((h) => [`r${h}`, i + h < days.length ? +((S[i + h] / S[i] - 1) * 100).toFixed(3) : null]));
  rows.push({ day: days[i], score, trend: +((pt.trend / 30) * 100).toFixed(1), vix: +((pt.vix / 15) * 100).toFixed(1), light, above200: S[i] > sma(S, i, 200), ...fwd });
}

const by = (f) => Object.fromEntries(H.map((h) => [`r${h}`, stats(rows.filter(f).map((r) => r[`r${h}`]))]));
const result = {
  generated: new Date().toISOString(), years: YEARS, from: rows[0]?.day, to: rows.at(-1)?.day, days: rows.length,
  all: by(() => true),
  light: { green: by((r) => r.light === 'green'), yellow: by((r) => r.light === 'yellow'), red: by((r) => r.light === 'red') },
  share: Object.fromEntries(['green', 'yellow', 'red'].map((l) => [l, +((rows.filter((r) => r.light === l).length / rows.length) * 100).toFixed(1)])),
  sma200: { above: by((r) => r.above200), below: by((r) => !r.above200) },
  above200_green_vs_yellow: { green: by((r) => r.above200 && r.light === 'green'), notGreen: by((r) => r.above200 && r.light !== 'green') },
  spearman: Object.fromEntries(H.map((h) => [`r${h}`, { score: spearman(rows.map((r) => r.score), rows.map((r) => r[`r${h}`])),
    trend: spearman(rows.map((r) => r.trend), rows.map((r) => r[`r${h}`])), vix: spearman(rows.map((r) => r.vix), rows.map((r) => r[`r${h}`])) }])),
  flips: rows.reduce((n, r, i) => n + (i && r.light !== rows[i - 1].light ? 1 : 0), 0),
};
console.log(JSON.stringify(result, null, 1));
if (OUT) { const { writeFile } = await import('node:fs/promises'); await writeFile(OUT, JSON.stringify({ ...result, rows }, null, 0)); }
