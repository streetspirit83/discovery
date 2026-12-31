// Hypothesentest zu Ausbrüchen (31.12.2026), Ergebnis im Projektdokument „formationen-hypothesentest“. Nach load.mjs: hypo-measure, dann hypo-sum bzw. volume, aus demselben Arbeitsordner; ev.json nicht einchecken.
import { readFileSync } from 'node:fs';
const E = JSON.parse(readFileSync('ev.json')), UA = { 'User-Agent': 'Mozilla/5.0', Origin: 'https://finance.yahoo.com', Referer: 'https://finance.yahoo.com/' };
const idx = {}; for (const [g, s] of [['USA', '%5EGSPC'], ['Europa', '%5ESTOXX']]) { try { const x = (await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${s}?range=10y&interval=1d`, { headers: UA })).json()).chart.result[0], c = x.indicators.quote[0].close, m = new Map(), v = []; x.timestamp.forEach((t, i) => { if (c[i] > 0) { v.push(c[i]); if (v.length >= 200) m.set(Math.floor(t / 86400), c[i] > v.slice(-200).reduce((a, b) => a + b, 0) / 200 ? 1 : -1); } }); idx[g] = m; } catch (e) { console.log('Index', g, e.message); } }
for (const e of E) { const m = idx[e.g]; e.ix = m ? m.get(e.day) ?? m.get(e.day - 1) ?? null : null; }
const mid = E.map((e) => e.day).sort((a, b) => a - b)[E.length >> 1], avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const ms = { // Rohwert, Vergleich, Abweichung
  Ziel: { ok: (e) => e.c?.length >= 3, v: (e) => +(e.res[0] === 1), c: (e) => avg(e.c.map((q) => +(q === 1))) }, ZielSelbst: { ok: (e) => e.s, v: (e) => +(e.res[0] === 1), c: (e) => avg(e.s.map((q) => +(q === 1))) },
  Zurueck: { ok: (e) => e.cb?.length >= 3, v: (e) => e.bk, c: (e) => avg(e.cb) }, Rendite: { ok: (e) => e.cr?.length >= 3, v: (e) => Math.max(-1, Math.min(1, e.ret)), c: (e) => avg(e.cr.map((q) => Math.max(-1, Math.min(1, q)))) } };
const clus = (parts) => { let s = {}, est = 0; for (const [a, sign] of parts) { const m = avg(a.map((q) => q[0])); est += sign * m; for (const [v, d] of a) { const q = Math.floor(d / 91); s[q] = (s[q] ?? 0) + (sign * (v - m)) / a.length; } } return [est, est / Math.sqrt(Object.values(s).reduce((x, v) => x + v * v, 0))]; };
const f = (x, n = 1) => (Number.isFinite(x) ? (x > 0 ? '+' : '') + (100 * x).toFixed(n) : '–');
const cells = [['alle', () => 1], ['USA', (e) => e.g === 'USA'], ['EU', (e) => e.g !== 'USA'], ['US1', (e) => e.g === 'USA' && e.day < mid], ['US2', (e) => e.g === 'USA' && e.day >= mid], ['EU1', (e) => e.g !== 'USA' && e.day < mid], ['EU2', (e) => e.g !== 'USA' && e.day >= mid]];
const test = (name, A, B, list = ['Ziel', 'ZielSelbst', 'Zurueck', 'Rendite']) => { for (const d of [1, -1]) { console.log(`\n## ${name} ${d > 0 ? '↑' : '↓'}`); for (const k of list) { const m = ms[k], out = []; for (const [n, g] of cells) { const a = E.filter((e) => e.d === d && m.ok(e) && g(e) && A(e)), b = E.filter((e) => e.d === d && m.ok(e) && g(e) && B(e)); if (a.length < 40 || b.length < 40) { out.push(n + ' zu wenig'); continue; }
  const [x, t] = clus([[a.map((e) => [m.v(e) - m.c(e), e.day]), 1], [b.map((e) => [m.v(e) - m.c(e), e.day]), -1]]); if (n === 'alle') out.push(`n ${a.length}/${b.length} roh ${(100 * avg(a.map(m.v))).toFixed(1)}/${(100 * avg(b.map(m.v))).toFixed(1)} vergl ${(100 * avg(a.map(m.c))).toFixed(1)}/${(100 * avg(b.map(m.c))).toFixed(1)} |`); out.push(`${n} ${f(x)} (t ${t.toFixed(1)})`); } console.log(k.padEnd(11), out.join('  ')); } } };
console.log('Ausbrüche', E.length, 'mit Ziel', E.filter((e) => e.res).length);
test('0 Basis: mit gegen Trend', (e) => e.tr === e.d, (e) => e.tr === -e.d);
test('1 Freie Bahn (kein Level bis Ziel) gegen versperrt', (e) => e.room >= 1, (e) => e.room < 1);
test('1b erstes Level < 1,5 ATR gegen freie Bahn', (e) => e.near < 1.5, (e) => e.room >= 1);
test('1c Linie liegt auf älterem Level', (e) => e.lev && e.oldn >= 60, (e) => !e.lev && e.oldn >= 60);
test('2 Volumen >=1,5x gegen <1x', (e) => e.vol >= 1.5, (e) => e.vol != null && e.vol < 1);
test('2b Volumen >=2,5x gegen <1x', (e) => e.vol >= 2.5, (e) => e.vol != null && e.vol < 1);
test('3 Stärke oberes gegen unteres Drittel', (e) => e.mom === 2, (e) => e.mom === 0);
test('4 Index unter gegen über SMA200', (e) => e.ix === -1, (e) => e.ix === 1);
test('4b Breite <40% gegen >=50%', (e) => e.br < 0.4, (e) => e.br >= 0.5);
test('7 Berührungen >=8 gegen <=5', (e) => e.touch >= 8, (e) => e.touch && e.touch <= 5);
test('7b Dauer oberes gegen kurzes', (e) => e.touch && e.span >= 80, (e) => e.touch && e.span < 40);
console.log('\n## 5 Rücklauf'); for (const d of [1, -1]) for (const [n, g] of cells) { const a = E.filter((e) => e.d === d && e.cp?.length >= 3 && g(e)), cl = (v) => Math.max(-1, Math.min(1, v)), hit = a.filter((e) => e.pb), mis = a.filter((e) => !e.pb), P = (e) => (e.pb ? cl(e.pb[1]) : 0);
  const CP = (e) => avg(e.cp.map((q) => (q ? cl(q[1]) : 0))) , CR = (e) => avg(e.cr.map(cl)), dif = clus([[a.map((e) => [P(e) - cl(e.ret), e.day]), 1]]), dc = clus([[a.map((e) => [P(e) - cl(e.ret) - (CP(e) - CR(e)), e.day]), 1]]), tr = clus([[hit.map((e) => [cl(e.pb[1]) - cl(e.ret), e.day]), 1]]);
  const all = clus([[a.map((e) => [cl(e.ret) - CR(e), e.day]), 1]]);
  console.log(d > 0 ? '↑' : '↓', n, `n ${a.length} Rücklauf ${(100 * hit.length / a.length).toFixed(0)}% | sofort Ø ${f(avg(a.map((e) => cl(e.ret))), 2)} | warten je Signal ${f(avg(a.map(P)), 2)} (t Diff ${dif[1].toFixed(1)}) | warten je Trade ${f(avg(hit.map((e) => cl(e.pb[1]))), 2)}, sofort dieselben ${f(avg(hit.map((e) => cl(e.ret))), 2)} | verpasst sofort Ø ${f(avg(mis.map((e) => cl(e.ret))), 2)} | Ziel warten ${(100 * avg(hit.map((e) => +(e.pb[0] === 1)))).toFixed(0)}% sofort ${(100 * avg(a.map((e) => +(e.res[0] === 1)))).toFixed(0)}% | Diff gg Vergleich ${f(dc[0], 2)} t${dc[1].toFixed(1)} | sofort gg Vergleich ${f(all[0], 2)} t${all[1].toFixed(1)}`); }
