// Auszählung zu Chartformationen (31.12.2026), Quelle der Tabelle FM in ui/lib/formation-scenarios.js. Nacheinander load, measure, sum aus einem Arbeitsordner starten; bars.json und events.json nicht einchecken.
import { readFileSync, writeFileSync } from 'node:fs';
const E = JSON.parse(readFileSync('events.json')), p = (a, f) => (a.length ? (100 * a.filter(f).length) / a.length : NaN), med = (a) => a.sort((x, y) => x - y)[a.length >> 1], f = (v, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : '–');
const row = (a) => {
  const br = a.filter((e) => e.dir), o = [a.length, f(p(a, (e) => e.dir > 0)), f(p(a, (e) => e.dir < 0)), f(p(a, (e) => !e.dir)), f(med(br.map((e) => e.wait))), 'ZUFALL↑' + f(p(a.flatMap((e) => e.dc), (q) => q > 0)), '↓' + f(p(a.flatMap((e) => e.dc), (q) => q < 0))];
  for (const d of [1, -1]) { const b = a.filter((e) => e.dir === d), z = b.filter((e) => e.res), c = z.flatMap((e) => e.ctl);
    const diff = {}; z.forEach((e) => { const m = Math.floor(e.d / 91); (diff[m] ??= []).push((e.res === 'ziel') - e.ctl.filter((q) => q === 'ziel').length / 5); });
    // Unsicherheit nach Quartalen geclustert
    const N = z.length, mean = Object.values(diff).flat().reduce((s, v) => s + v, 0) / N, se = Math.sqrt(Object.values(diff).reduce((s, l) => s + l.reduce((q, v) => q + v - mean, 0) ** 2, 0)) / N;
    o.push('|', b.length, `zurück ${f(p(b, (e) => e.back))}`, `Ziel ${f(p(z, (e) => e.res === 'ziel'))}`, `Gegen ${f(p(z, (e) => e.res === 'gegen'))}`, `Zufall ${f(p(c, (q) => q === 'ziel'))}`, `Δ${f(mean * 100, 1)} t${f(mean / se, 1)}`, `T${f(med(z.filter((e) => e.res === 'ziel').map((e) => e.days)))}`, `Abst ${f(100 * med(z.map((e) => e.dt)), 0)}%`); }
  return o.join(' ');
};
for (const [n, g] of [['ALLE', () => 1], ['USA', (e) => e.region === 'USA'], ['EU', (e) => e.region !== 'USA']]) console.log(n, row(E.filter(g)));
for (const k of [...new Set(E.map((e) => e.key))].sort()) { const a = E.filter((e) => e.key === k); console.log(k, row(a)); }
console.log('--- mit/gegen Trend (Ausbruch)'); for (const s of [1, -1]) { const a = E.filter((e) => e.dir && e.trend && e.dir * e.trend === s); console.log(s > 0 ? 'mit' : 'gegen', row(a)); }
