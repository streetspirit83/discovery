// Hypothesentest zu Ausbrüchen (31.12.2026), Ergebnis im Projektdokument „formationen-hypothesentest“. Nach load.mjs: hypo-measure, dann hypo-sum bzw. volume, aus demselben Arbeitsordner; ev.json nicht einchecken.
import { readFileSync } from 'node:fs';
const E = JSON.parse(readFileSync('ev.json')).filter((e) => e.d === 1 && e.vol != null), B = JSON.parse(readFileSync('bars.json')), H = 63;
const by = new Map(B.map((x) => [x.sym, x])), avg = (a) => a.reduce((s, v) => s + v, 0) / a.length, med = (a) => [...a].sort((p, q) => p - q)[a.length >> 1];
// je Aktie Tag: Volumen gegen Median 50 T, Tagesbewegung in ATR, Rendite 63 T ab Schluss und ab Folgetag
const pool = {}; for (const x of B) { const b = x.b, g = x.region === 'USA' ? 'USA' : 'EU'; x.ix = new Map(b.map((q, i) => [q[0], i])); x.f = {};
  for (let i = 260; i < b.length - H - 1; i++) { const v = []; for (let j = i - 50; j < i; j++) if (b[j][4] > 0) v.push(b[j][4]); if (v.length <= 40 || !(b[i][4] > 0)) continue; v.sort((p, q) => p - q);
    let a = 0; for (let j = i - 13; j <= i; j++) a += Math.max(b[j][1] - b[j][2], Math.abs(b[j][1] - b[j - 1][3]), Math.abs(b[j][2] - b[j - 1][3])); a /= 14; const cl = (q) => Math.max(-1, Math.min(1, q));
    const r = { vol: b[i][4] / v[25], mv: (b[i][3] - b[i - 1][3]) / a, r: cl(b[i + H][3] / b[i][3] - 1), r1: cl(b[i + 1 + H]?.[3] / b[i + 1][3] - 1), d: b[i][0], g }; if (!Number.isFinite(r.r1)) continue; x.f[i] = r;
    ((pool[g] ??= {})[r.d] ??= []).push([r, x.sym]); } }
const mk = {}; for (const g in pool) for (const d in pool[g]) { const l = pool[g][d]; mk[g + d] = [avg(l.map((q) => q[0].r)), avg(l.map((q) => q[0].r1)), l.length]; }
const br = []; const isB = new Set(); for (const e of E) { const x = by.get(e.sym), i = x.ix.get(e.day), r = x.f[i]; isB.add(e.sym + e.day); if (r) br.push({ ...r, sym: e.sym, back: e.bk }); }
const oth = []; let n = 0; for (const x of B) for (const i in x.f) { const r = x.f[i]; if (r.mv > 0.5 && !isB.has(x.sym + r.d) && (++n % 4 === 0)) oth.push(r); }
const days = br.map((e) => e.d).sort((a, b) => a - b), mid = days[days.length >> 1];
const t = (l) => { const m = avg(l.map((q) => q[0])), s = {}; l.forEach(([v, d]) => { const q = Math.floor(d / 91); s[q] = (s[q] ?? 0) + (v - m) / l.length; }); return `${(100 * m).toFixed(2)} (t ${(m / Math.sqrt(Object.values(s).reduce((a, v) => a + v * v, 0))).toFixed(1)}, med ${(100 * med(l.map((q) => q[0]))).toFixed(1)}, n ${l.length})`; };
for (const [nm, L] of [['Ausbruch ↑', br.filter((e) => e.mv > 0.5)], ['Plustag ohne Ausbruch', oth]]) for (const [vn, v] of [['<1', (q) => q.vol < 1], ['1-1.5', (q) => q.vol >= 1 && q.vol < 1.5], ['1.5-2.5', (q) => q.vol >= 1.5 && q.vol < 2.5], ['>=2.5', (q) => q.vol >= 2.5]]) for (const k of ['r', 'r1']) { const o = [nm, vn, k === 'r' ? 'Schluss' : 'Folgetag'];
  for (const [c, f] of [['alle', () => 1], ['US1', (q) => q.g === 'USA' && q.d < mid], ['US2', (q) => q.g === 'USA' && q.d >= mid], ['EU1', (q) => q.g === 'EU' && q.d < mid], ['EU2', (q) => q.g === 'EU' && q.d >= mid]]) { const l = L.filter((q) => v(q) && f(q) && mk[q.g + q.d][2] > 100); o.push(c, t(l.map((q) => [q[k] - mk[q.g + q.d][k === 'r' ? 0 : 1], q.d]))); } console.log(o.join(' | ')); }
