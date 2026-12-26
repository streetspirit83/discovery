/* Rückblick zur Strenge der Handelsregel „Einstieg günstig“ (ui/lib/trade-rules.js): node tools/backtest/trade-rules.mjs.
 * Große Aktien USA und Europa (Stichprobe, nur heute notierte), 10 Jahre bereinigte Yahoo-Tageskurse, ein Stichtag je 5 Handelstage. Je Variante: Treffer je Tag,
 * Mehrentwicklung nach 63 Handelstagen gegen alle Titel der Region am selben Tag (t mit Newey-West, 13 Stichtage), Anteil zwischenzeitlich über 15 % im Minus.
 * Ohne Kosten, ohne Themen und Thesen; Umfeld = Breite des Sektors in der Stichprobe (Sub-Sektoren sind dafür zu klein). */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const UA = { 'User-Agent': 'Mozilla/5.0', Origin: 'https://finance.yahoo.com', Referer: 'https://finance.yahoo.com/' }, CACHE = process.env.CACHE_FILE;
const pick = (a, n) => Array.from({ length: Math.min(n, a.length) }, (_, i) => a[Math.floor((i * a.length) / Math.min(n, a.length))]);
const scan = async (m, to) => (await (await fetch(`https://scanner.tradingview.com/${m}/scan`, { method: 'POST', headers: { 'User-Agent': 'Mozilla/5.0' }, body: JSON.stringify({
  columns: ['name', 'exchange', 'sector'], filter: [{ left: 'type', operation: 'equal', right: 'stock' }, { left: 'is_primary', operation: 'equal', right: true }],
  sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, range: [0, to] }) })).json()).data.map((x) => x.d);
async function load() {
  if (CACHE && existsSync(CACHE)) return JSON.parse(readFileSync(CACHE));
  const list = pick((await scan('america', 1800)).filter((d) => /NASDAQ|NYSE/.test(d[1])), 600).map((d) => [d[0].replace('.', '-'), 'USA', d[2]]);
  for (const [m, sfx, n] of [['germany', '.DE', 110], ['france', '.PA', 90], ['uk', '.L', 110], ['sweden', '.ST', 90], ['netherlands', '.AS', 35], ['italy', '.MI', 60], ['switzerland', '.SW', 60], ['spain', '.MC', 40]])
    list.push(...pick(await scan(m, 250), n).map((d) => [d[0].replace(/\.$/, '').replace(/[._]/g, '-') + sfx, 'Europa', d[2]]));
  const out = []; let next = 0;
  await Promise.all(Array.from({ length: 6 }, async () => { while (next < list.length) { const [sym, region, sector] = list[next++]; try {
    const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${sym}?range=10y&interval=1d`, { headers: UA }); if (!r.ok) continue;
    const x = (await r.json()).chart.result[0], q = x.indicators.quote[0], a = x.indicators.adjclose?.[0]?.adjclose ?? q.close, bars = [];
    x.timestamp.forEach((t, i) => { if (a[i] > 0 && q.close[i] > 0) bars.push([Math.floor(t / 86400), a[i], (q.high[i] - q.low[i]) / q.close[i]]); });
    if (bars.length > 400) out.push({ sym, region, sector, bars });
  } catch { /* Titel auslassen */ } } }));
  if (CACHE) writeFileSync(CACHE, JSON.stringify(out));
  return out;
}
const data = await load();
const base = (x) => x.trend && x.env;
const V = {
  'heute: Stärke 80, 3M ⅓, Woche ⅓': (x) => base(x) && x.m >= 80 && x.q3 >= 66.7 && x.w <= 33.3,
  'Woche bis zur Hälfte': (x) => base(x) && x.m >= 80 && x.q3 >= 66.7 && x.w <= 50,
  'Stärke ab 67': (x) => base(x) && x.m >= 67 && x.q3 >= 66.7 && x.w <= 33.3,
  '3M ab Hälfte': (x) => base(x) && x.m >= 80 && x.q3 >= 50 && x.w <= 33.3,
  'Stärke 67 und 3M Hälfte': (x) => base(x) && x.m >= 67 && x.q3 >= 50 && x.w <= 33.3,
  'alles weiter: 67, Hälfte, Hälfte': (x) => base(x) && x.m >= 67 && x.q3 >= 50 && x.w <= 50,
  'heute ohne Umfeld-Sperre': (x) => x.trend && x.m >= 80 && x.q3 >= 66.7 && x.w <= 33.3,
  '+ nur neu: Woche ⅓ bis ½': (x) => base(x) && x.m >= 80 && x.q3 >= 66.7 && x.w > 33.3 && x.w <= 50,
  '+ nur neu: Stärke 67–80': (x) => base(x) && x.m >= 67 && x.m < 80 && x.q3 >= 66.7 && x.w <= 33.3,
  '+ nur neu: 3M ½ bis ⅓': (x) => base(x) && x.m >= 80 && x.q3 >= 50 && x.q3 < 66.7 && x.w <= 33.3,
  '+ nur neu: Umfeld bremst': (x) => x.trend && !x.env && x.m >= 80 && x.q3 >= 66.7 && x.w <= 33.3,
  'Vergleich: stark, Woche oben': (x) => base(x) && x.m >= 80 && x.q3 >= 66.7 && x.w > 50,
};
for (const region of ['USA', 'Europa']) {
  const T = data.filter((d) => d.region === region), days = {};
  for (const { sector, bars } of T) {
    const c = bars.map((b) => b[1]), n = c.length, S = [0]; c.forEach((v, i) => { S.push(S[i] + v); });
    const R = [0]; bars.forEach((b, i) => { R.push(R[i] + Math.max(0, b[2])); });
    const sma = (i) => (S[i + 1] - S[i - 199]) / 200;
    for (let i = 260; i < n - 63; i++) {
      if (Math.floor(bars[i][0] / 7) === Math.floor(bars[i + 1][0] / 7)) continue;   // ein Stichtag je Woche (letzter Handelstag)
      const atr = (R[i + 1] - R[i - 13]) / 14, s = sma(i), slope = s / sma(i - 20) - 1;
      const ex = c[i - 21], mom = ((ex / c[i - 252] - 1) + (ex / c[i - 126] - 1)) / Math.max(atr, 0.003);
      let low = Infinity; for (let k = 1; k <= 63; k++) low = Math.min(low, c[i + k]);
      (days[Math.floor(bars[i][0] / 7)] ??= []).push({ sector, mom, p3: c[i] / c[i - 63], pw: c[i] / c[i - 5], above: c[i] > s, trend: c[i] > s && slope > 0.005, r: c[i + 63] / c[i] - 1, dd: low / c[i] <= 0.85 });
    }
  }
  const res = Object.fromEntries(Object.keys(V).map((k) => [k, { n: 0, ex: [], dd: 0, all: 0, sum: 0 }])); let nd = 0, ddAll = 0, nAll = 0;
  for (const k of Object.keys(days).sort((a, b) => a - b)) {
    const X = days[k]; if (X.length < 100) continue; nd++;
    for (const [f, to] of [['mom', 'm'], ['p3', 'q3'], ['pw', 'w']]) [...X].sort((a, b) => a[f] - b[f]).forEach((x, i) => { x[to] = (i / (X.length - 1)) * 100; });
    const sec = {}; X.forEach((x) => { const g = (sec[x.sector] ??= [0, 0]); g[0]++; if (x.above) g[1]++; });
    const mb = X.filter((x) => x.above).length / X.length, mean = X.reduce((s, x) => s + Math.min(x.r, 2), 0) / X.length;
    X.forEach((x) => { const g = sec[x.sector]; x.env = (g[0] >= 10 ? g[1] / g[0] : mb) >= 0.4; if (x.dd) ddAll++; nAll++; });
    for (const [name, f] of Object.entries(V)) { const h = X.filter(f), o = res[name]; o.all += h.length; if (!h.length) continue; o.dd += h.filter((x) => x.dd).length; o.ex.push(h.reduce((s, x) => s + Math.min(x.r, 2), 0) / h.length - mean); }
  }
  console.log(`\n${region}: ${T.length} Aktien, ${nd} Stichtage · alle Titel: ${((ddAll / nAll) * 100).toFixed(0)} % zwischenzeitlich über 15 % im Minus`);
  for (const [name, o] of Object.entries(res)) {
    const e = o.ex, n = e.length, mu = e.reduce((a, b) => a + b, 0) / n; let v = e.reduce((a, b) => a + (b - mu) ** 2, 0) / n;
    for (let l = 1; l <= 13; l++) { let g = 0; for (let i = l; i < n; i++) g += (e[i] - mu) * (e[i - l] - mu); v += 2 * (1 - l / 14) * (g / n); }
    console.log(`  ${name.padEnd(34)} ${(o.all / nd / T.length * 100).toFixed(1).padStart(4)} % der Titel · Mehr ${(mu * 100).toFixed(1).padStart(5)} Pp (t ${(mu / Math.sqrt(v / n)).toFixed(1)}) · ${((o.dd / o.all) * 100).toFixed(0)} % > 15 % im Minus · Wochen mit Treffer ${((n / nd) * 100).toFixed(0)} %`);
  }
}
