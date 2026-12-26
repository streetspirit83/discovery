/* Rückblick zum Marktregime (ui/lib/market-trend.js): node tools/backtest/market-trend.mjs [band]. Yahoo-Tageskurse, 25 Jahre.
   Misst je Zustand die Häufigkeit und was in den 20 Handelstagen danach geschah: Median, Anteil mit Rückgang > 5 % (Tiefststand). */
import { marketTrend, turnCap, MT } from '../../ui/lib/market-trend.js';
if (process.argv[2]) MT.band = Number(process.argv[2]);
const H = { 'User-Agent': 'Mozilla/5.0', Origin: 'https://finance.yahoo.com', Referer: 'https://finance.yahoo.com/' }, F = 20;
async function load(sym) {
  const now = Math.floor(Date.now() / 1e3);
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?period1=${now - 26 * 31557600}&period2=${now}&interval=1d`, { headers: H });
  const x = (await r.json()).chart.result[0], c = x.indicators.quote[0].close;
  return x.timestamp.map((t, i) => [new Date(t * 1e3).toISOString().slice(0, 10), c[i]]).filter((v) => v[1] > 0);
}
const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1], f = (v) => v.toFixed(1).padStart(6);
const line = (name, a, all) => console.log(`  ${name.padEnd(26)} ${f((a.length / all) * 100)} % der Tage · 20 T Median ${f(med(a.map((x) => x.r)) ?? 0)} % · Rückgang > 5 %: ${f((a.filter((x) => x.dd < -5).length / a.length) * 100)} %`);
const states = {};
for (const sym of ['^GSPC', '^NDX', '^STOXX', '^GDAXI', '^N225', '^KS11', '^HSI']) {
  const d = await load(sym), c = d.map((x) => x[1]), out = [];
  for (let i = MT.minDays; i < c.length - F; i++) {
    const t = marketTrend(c.slice(i - 239 < 0 ? 0 : i - 239, i + 1)); if (!t) continue;
    out.push({ day: d[i][0], t, r: (c[i + F] / c[i] - 1) * 100, dd: (Math.min(...c.slice(i + 1, i + F + 1)) / c[i] - 1) * 100 });
  }
  states[sym] = new Map(out.map((x) => [x.day, x]));
  console.log(`${sym} ${out[0].day} bis ${out.at(-1).day}`);
  line('alle', out, out.length);
  for (const g of ['bull', 'side', 'bear']) { const a = out.filter((x) => x.t.regime === g); line(g, a, out.length); for (const k of ['down', 'up']) { const b = a.filter((x) => x.t.turn === k); if (b.length) line(`  ${g} · dreht ${k}`, b, out.length); } }
}
const both = [...states['^GSPC'].values()].filter((x) => states['^NDX'].has(x.day)), cap = both.filter((x) => turnCap(x.t, states['^NDX'].get(x.day).t));
console.log('Deckel der Markttag-Ampel (S&P 500 danach)'); line('greift', cap, both.length); line('greift nicht', both.filter((x) => !cap.includes(x)), both.length);
const up = cap.filter((x) => x.t.dist > 0), rest = both.filter((x) => !cap.includes(x) && x.t.dist > 0);
line('greift, über SMA200', up, both.length); line('greift nicht, über SMA200', rest, both.length);
