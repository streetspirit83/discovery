/* Rückblick zur Trend-Ampel (ui/lib/trend-light.js): node tools/backtest/trend-light.mjs. Rund 510 Aktien (USA und Europa, Stichprobe nach
 * Börsenwert, nur heute notierte), 10 Jahre bereinigte Yahoo-Tageskurse. Ergebnis je Zustand: Anteil der Tage, Farbe nach 20 Handelstagen,
 * Median der Rendite, Anteil mit zwischenzeitlich mindestens 10 % Verlust; dazu Anteil frischer Wechsel und schnell zurückgenommener. */
import { lightAt, pointsOf, TL, TL_STATE } from '../../ui/lib/trend-light.js';
const UA = { 'User-Agent': 'Mozilla/5.0', Origin: 'https://finance.yahoo.com', Referer: 'https://finance.yahoo.com/' };
const pick = (a, n) => Array.from({ length: Math.min(n, a.length) }, (_, i) => a[Math.floor((i * a.length) / Math.min(n, a.length))]);
const scan = async (m, to) => (await (await fetch(`https://scanner.tradingview.com/${m}/scan`, { method: 'POST', headers: { 'User-Agent': 'Mozilla/5.0' }, body: JSON.stringify({
  columns: ['name', 'exchange'], filter: [{ left: 'type', operation: 'equal', right: 'stock' }, { left: 'is_primary', operation: 'equal', right: true }],
  sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, range: [0, to] }) })).json()).data.map((x) => x.d);
const list = pick((await scan('america', 1800)).filter((d) => /NASDAQ|NYSE/.test(d[1])), 260).map((d) => [d[0].replace('.', '-'), 'USA']);
for (const [m, sfx, n] of [['germany', '.DE', 70], ['france', '.PA', 45], ['uk', '.L', 50], ['sweden', '.ST', 40], ['netherlands', '.AS', 15], ['italy', '.MI', 25], ['switzerland', '.SW', 25]])
  list.push(...pick(await scan(m, 250), n).map((d) => [d[0].replace(/\.$/, '').replace(/[._]/g, '-') + sfx, 'Europa']));
const stat = {}; let next = 0;
const one = async ([sym, region]) => {
  const r = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${sym}?range=10y&interval=1d`, { headers: UA });
  if (!r.ok) return;
  const x = (await r.json()).chart.result[0], c = (x.indicators.adjclose?.[0]?.adjclose ?? x.indicators.quote[0].close ?? []).filter((v) => v > 0);
  if (c.length < 300) return;
  const p = pointsOf(c), S = c.map((_, i) => (i < 60 ? null : lightAt(p, i).key)), st = (stat[region] ??= { n: 0, days: 0, fresh: 0, chg: 0, back: 0, by: {} });
  st.n++;
  for (let i = 65; i < c.length - 20; i++) {
    const s = S[i], b = (st.by[s] ??= { n: 0, col: {}, ret: [], dd: 0 }), col = TL_STATE[S[i + 20]].color;
    st.days++; b.n++; b.col[col] = (b.col[col] ?? 0) + 1; b.ret.push(c[i + 20] / c[i] - 1);
    if (Math.min(...c.slice(i + 1, i + 21)) / c[i] <= 0.9) b.dd++;
    if ([1, 2, 3, 4].some((k) => S[i - k] !== s)) st.fresh++;
    if (S[i - 1] !== s) { st.chg++; if ([1, 2, 3].some((k) => S[i + k] === S[i - 1])) st.back++; }
  }
};
await Promise.all(Array.from({ length: 6 }, async () => { while (next < list.length) await one(list[next++]).catch(() => {}); }));
const pc = (a, b) => `${((a / b) * 100).toFixed(0)} %`;
for (const [region, st] of Object.entries(stat)) {
  console.log(`\n${region}: ${st.n} Aktien, Band ${TL.band} % · frisch ${pc(st.fresh, st.days)} der Tage · nach höchstens 3 Tagen zurückgenommen ${pc(st.back, st.chg)}`);
  for (const k of Object.keys(TL_STATE)) { const b = st.by[k]; b.ret.sort((a, z) => a - z);
    console.log(`  ${k.padEnd(10)} Tage ${pc(b.n, st.days)} · nach 20 Tagen grün ${pc(b.col['--pos'] ?? 0, b.n)}, grau ${pc(b.col['--muted'] ?? 0, b.n)}, rot ${pc(b.col['--neg'] ?? 0, b.n)} · Median ${(b.ret[b.ret.length >> 1] * 100).toFixed(1)} % · ≥ 10 % tiefer ${pc(b.dd, b.n)}`); }
}
