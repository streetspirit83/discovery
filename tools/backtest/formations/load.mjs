// Auszählung zu Chartformationen (31.12.2026), Quelle der Tabelle FM in ui/lib/formation-scenarios.js. Nacheinander load, measure, sum aus einem Arbeitsordner starten; bars.json und events.json nicht einchecken.
// Stichprobe wie tools/backtest/trade-rules.mjs, aber mit Hoch und Tief, alles bereinigt.
import { writeFileSync } from 'node:fs';
const UA = { 'User-Agent': 'Mozilla/5.0', Origin: 'https://finance.yahoo.com', Referer: 'https://finance.yahoo.com/' };
const pick = (a, n) => Array.from({ length: Math.min(n, a.length) }, (_, i) => a[Math.floor((i * a.length) / Math.min(n, a.length))]);
const scan = async (m, to) => (await (await fetch(`https://scanner.tradingview.com/${m}/scan`, { method: 'POST', headers: { 'User-Agent': 'Mozilla/5.0' }, body: JSON.stringify({ columns: ['name', 'exchange', 'sector'], filter: [{ left: 'type', operation: 'equal', right: 'stock' }, { left: 'is_primary', operation: 'equal', right: true }], sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, range: [0, to] }) })).json()).data.map((x) => x.d);
const list = pick((await scan('america', 1800)).filter((d) => /NASDAQ|NYSE/.test(d[1])), 600).map((d) => [d[0].replace('.', '-'), 'USA']);
for (const [m, sfx, n] of [['germany', '.DE', 110], ['france', '.PA', 90], ['uk', '.L', 110], ['sweden', '.ST', 90], ['netherlands', '.AS', 35], ['italy', '.MI', 60], ['switzerland', '.SW', 60], ['spain', '.MC', 40]]) list.push(...pick(await scan(m, 250), n).map((d) => [d[0].replace(/\.$/, '').replace(/[._]/g, '-') + sfx, 'Europa']));
const out = [], st = {}; let next = 0, block = 0;
await Promise.all(Array.from({ length: 5 }, async () => { while (next < list.length && block < 15) { const [sym, region] = list[next++]; try {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${sym}?range=10y&interval=1d`, { headers: UA }); st[r.status] = (st[r.status] ?? 0) + 1; if (r.status === 429) block++; if (!r.ok) continue;
  const x = (await r.json()).chart.result[0], q = x.indicators.quote[0], a = x.indicators.adjclose?.[0]?.adjclose ?? q.close, b = [];
  x.timestamp.forEach((t, i) => { const k = a[i] / q.close[i]; if (a[i] > 0 && q.high[i] > 0 && q.low[i] > 0) b.push([Math.floor(t / 86400), +(q.high[i] * k).toPrecision(7), +(q.low[i] * k).toPrecision(7), +a[i].toPrecision(7), q.volume[i] ?? 0]); });
  if (b.length > 500) out.push({ sym, region, b });
} catch (e) { st.err = (st.err ?? 0) + 1; } } }));
writeFileSync('bars.json', JSON.stringify(out)); console.log(list.length, out.length, st, 'USA', out.filter((x) => x.region === 'USA').length);
