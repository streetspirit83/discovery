// Hypothesentest zu Ausbrüchen (31.12.2026), Ergebnis im Projektdokument „formationen-hypothesentest“. Nach load.mjs: hypo-measure, dann hypo-sum bzw. volume, aus demselben Arbeitsordner; ev.json nicht einchecken.
// Hypothesen zu Ausbrüchen aus Chartformationen: freie Bahn, Volumen, Stärke, Marktlage, Rücklauf, Güte
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
const R = new URL('../../../ui/lib/', import.meta.url).href, H = 63, WIN = 180;
if (isMainThread) {
  const all = []; await Promise.all([0, 1].map((w) => new Promise((ok, no) => { const k = new Worker(new URL(import.meta.url), { workerData: { w, W: 2, max: +process.env.MAX || 1e9 } }); k.on('message', (m) => all.push(...m)); k.on('error', no); k.on('exit', ok); })));
  writeFileSync('ev.json', JSON.stringify(all)); console.log('Ausbrüche', all.length);
} else {
  const { chartPatterns, CP } = await import(R + 'chart-patterns.js'); const { detectPivots, buildZones } = await import(R + 'tv-swings.js');
  const all = JSON.parse(readFileSync('bars.json')).map(({ sym, region, b }) => {
    const n = b.length, o = { sym, region, n, D: new Int32Array(n), H: new Float64Array(n), L: new Float64Array(n), C: new Float64Array(n), V: new Float64Array(n), A: new Float64Array(n), S: new Float64Array(n), M: new Float64Array(n).fill(NaN), ix: new Map() };
    let s = 0, a = 0; for (let i = 0; i < n; i++) { const x = b[i]; o.D[i] = x[0]; o.H[i] = x[1]; o.L[i] = x[2]; o.C[i] = x[3]; o.V[i] = x[4]; o.ix.set(x[0], i);
      const tr = i ? Math.max(x[1] - x[2], Math.abs(x[1] - b[i - 1][3]), Math.abs(x[2] - b[i - 1][3])) : x[1] - x[2]; a += tr; if (i >= 14) { const q = b[i - 14], p = i > 14 ? b[i - 15][3] : null; a -= p ? Math.max(q[1] - q[2], Math.abs(q[1] - p), Math.abs(q[2] - p)) : q[1] - q[2]; } o.A[i] = a / 14;
      s += x[3]; if (i >= 200) s -= b[i - 200][3]; o.S[i] = i >= 199 ? s / 200 : 0;
      if (i >= 252) o.M[i] = (b[i - 21][3] / b[i - 147][3] - 1 + b[i - 21][3] / b[i - 252][3] - 1) / 2; }
    return o; });
  // Stärke-Rang und Marktlage je Region und Tag (Markt: gleichgewichteter Index der Stichprobe und Anteil über SMA200)
  const rank = {}, mkt = {}, byR = { USA: all.filter((x) => x.region === 'USA'), Europa: all.filter((x) => x.region !== 'USA') };
  for (const g of Object.keys(byR)) { rank[g] = new Map(); mkt[g] = new Map(); const days = new Set(); byR[g].forEach((x) => x.D.forEach((d) => days.add(d)));
    let ix = 1; const h = []; for (const d of [...days].sort((a, b) => a - b)) { const v = []; let up = 0, m = 0, r = 0, c = 0; for (const x of byR[g]) { const i = x.ix.get(d); if (i == null || !i) continue; const q = x.C[i] / x.C[i - 1] - 1; if (Math.abs(q) < 0.5) { r += q; c++; } if (x.S[i]) { m++; if (x.C[i] > x.S[i]) up++; } if (Number.isFinite(x.M[i])) v.push(x.M[i]); }
      if (c < 50) continue; ix *= 1 + r / c; h.push(ix); v.sort((a, b) => a - b); rank[g].set(d, v.length ? [v[Math.floor(v.length / 3)], v[Math.floor(2 * v.length / 3)]] : null);
      mkt[g].set(d, [m ? up / m : null]); } }
  const third = (g, d, m) => { const q = rank[g].get(d); return !q || !Number.isFinite(m) ? null : m < q[0] ? 0 : m < q[1] ? 1 : 2; };
  let seed = 11 + workerData.w; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const race = (x, k, d, tgt, stop, from = k + 1) => { for (let i = from; i <= k + H; i++) { if (d > 0 ? x.H[i] >= tgt : x.L[i] <= tgt) return [1, tgt]; if (d > 0 ? x.C[i] < stop : x.C[i] > stop) return [-1, x.C[i]]; } return [0, x.C[k + H]]; };
  const out = [];
  all.forEach((x, si) => { if (si % workerData.W !== workerData.w || si >= workerData.max) return; const n = x.n, g = x.region === 'USA' ? 'USA' : 'Europa', busy = {}, bars = Array.from({ length: n }, (_, i) => ({ high: x.H[i], low: x.L[i], close: x.C[i], volume: x.V[i] })), sm = Array.from(x.S, (v) => v || null);
    for (let t = 379; t < n - 2 * H - 1; t += 5) { const w0 = t - WIN + 1, r = chartPatterns(bars.slice(w0, t + 1), { sma200: sm.slice(w0, t + 1) }); if (!r) continue;
      for (const f of r.list) { if (f.state !== 'forming' || busy[f.kind] >= t) continue;
        const line = (l) => { const [[i, p], [j, q]] = l, m = (q - p) / (j - i); return (day) => q + m * (day - w0 - j); }, U = f.rim ? () => f.rim : line(f.upper), L = f.rim ? () => f.lo : line(f.lower), buf = f.kind === 'vshape' ? 0 : CP.brk * r.atr;
        let k = null, d = 0; for (let i = t + 1; i <= t + H; i++) { if (!f.rim && U(i) <= L(i)) break; if (x.C[i] > U(i) + buf) { k = i; d = 1; break; } if (x.C[i] < L(i) - buf) { k = i; d = -1; break; } }
        busy[f.kind] = k ?? t + 20; if (!k) continue;
        const E = d > 0 ? U : L, c = x.C[k], a = x.A[k], raw = d > 0 ? f.target.up : f.target.down, fix = f.rim || (f.key === 'wedge_down' && d > 0) || (f.key === 'wedge_up' && d < 0);
        let tgt = raw > 0 ? raw : null; if (tgt && !fix) tgt += d > 0 ? U(k) - f.hi : L(k) - f.lo; const stop = d > 0 ? L(k) : U(k);
        const ok = tgt > 0 && stop > 0 && d * (tgt - c) > 0 && d * (c - stop) > 0;
        const back = (y, j, A, C0) => { for (let i = 1; i <= 10; i++) if (d * (y.C[j + i] - (C0 + ((E(k + i) - c) / a) * A)) < 0) return 1; return 0; };
        const v50 = Array.from(x.V.slice(k - 50, k)).filter((v) => v > 0).sort((p, q) => p - q), day = x.D[k], mom = third(g, day, x.M[k]);
        const e = { sym: x.sym, g, d, day, key: f.key, kind: f.kind, touch: f.touches ?? null, span: f.from != null ? t - w0 - f.from : null, vol: v50.length > 40 && x.V[k] > 0 ? x.V[k] / v50[25] : null, mom, br: mkt[g].get(day)?.[0] ?? null, over: (d * (c - E(k))) / a, bk: back(x, k, a, c), tr: x.S[k] ? (c > x.S[k] ? 1 : -1) : 0 };
        // Zonen aus den letzten 250 Tagen, nur Wendepunkte, die am Ausbruchstag schon bestätigt waren; ab zwei Berührungen
        const z0 = Math.max(0, k - 250), pv = detectPivots(bars.slice(z0, k + 1), 3), P = d > 0 ? pv.highs : pv.lows, Z = buildZones(P, a, c).filter((z) => z.touches >= 2);
        const f0 = w0 + (f.from ?? 60) - z0, old = buildZones([...pv.highs, ...pv.lows].filter((p) => p.i < f0), a, c).filter((z) => z.touches >= 3); e.lev = old.some((z) => E(k) >= z.lo - 0.5 * a && E(k) <= z.hi + 0.5 * a) ? 1 : 0; e.oldn = f0;
        if (ok) { const nxt = Z.map((z) => d * ((d > 0 ? z.lo : z.hi) - c)).filter((q) => q > 0.25 * a).sort((p, q) => p - q)[0]; e.room = nxt == null ? 9 : nxt / (d * (tgt - c)); e.near = nxt == null ? 99 : nxt / a;
          e.res = race(x, k, d, tgt, stop); e.TA = (d * (tgt - c)) / a; e.SA = (d * (c - stop)) / a; e.ret = d * (e.res[1] / c - 1);
          // Rücklauf: bis 10 Tage Limit an der Linie; läuft das Ziel vorher, ist der Titel verpasst
          const pull = (y, j, A, C0, T, S) => { const lim = (i) => C0 + ((E(k + i) - c) / a) * A; for (let i = 1; i <= 10; i++) { const l = lim(i); if (d > 0 ? y.L[j + i] <= l : y.H[j + i] >= l) { if (d * (T - l) <= 0 || d * (l - S) <= 0) return null; const q = d * (y.C[j + i] - S) < 0 ? [-1, y.C[j + i]] : race(y, j, d, T, S, j + i + 1); return [q[0], d * (q[1] / l - 1)]; } if (d > 0 ? y.H[j + i] >= T : y.L[j + i] <= T) return null; } return null; };
          e.pb = pull(x, k, a, c, tgt, stop); e.c = []; e.cb = []; e.cr = []; e.cp = [];
          // Vergleich: andere Aktie derselben Region, gleicher Tag, gleiches Stärke-Drittel, gleiche Abstände in Tagesspannen
          let tries = 0; while (e.c.length < 6 && tries++ < 80) { const y = byR[g][Math.floor(rnd() * byR[g].length)], j = y.ix.get(day); if (y === x || j == null || j < 260 || j + H >= y.n || third(g, day, y.M[j]) !== mom || !(y.A[j] > 0)) continue; const A = y.A[j], C0 = y.C[j], T = C0 + d * e.TA * A, S = C0 - d * e.SA * A; if (T <= 0 || S <= 0) continue; const q = race(y, j, d, T, S); e.c.push(q[0]); e.cr.push(d * (q[1] / C0 - 1)); e.cb.push(back(y, j, A, C0)); e.cp.push(pull(y, j, A, C0, T, S)); }
        }
        // Vergleich ohne Rücksicht auf Tag und Stärke: dieselbe Aktie, Zufallstage
        if (ok) { e.s = []; for (let q = 0; q < 6; q++) { const j = 260 + Math.floor(rnd() * (n - H - 262)), A = x.A[j], C0 = x.C[j]; e.s.push(race(x, j, d, C0 + d * e.TA * A, C0 - d * e.SA * A)[0]); } }
        out.push(e); } } });
  parentPort.postMessage(out);
}
