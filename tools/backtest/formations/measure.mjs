// Auszählung zu Chartformationen (31.12.2026), Quelle der Tabelle FM in ui/lib/formation-scenarios.js. Nacheinander load, measure, sum aus einem Arbeitsordner starten; bars.json und events.json nicht einchecken.
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import os from 'node:os';
const R = new URL('../../../ui/lib/', import.meta.url).href;
const H = 63, WIN = 180;
if (isMainThread) {
  const W = os.cpus().length, all = []; let done = 0;
  await Promise.all(Array.from({ length: W }, (_, w) => new Promise((ok, no) => { const k = new Worker(new URL(import.meta.url), { workerData: { w, W, max: +process.env.MAX || 1e9 } }); k.on('message', (m) => all.push(...m)); k.on('error', no); k.on('exit', ok); })));
  writeFileSync('events.json', JSON.stringify(all)); console.log('Ereignisse', all.length, 'Kerne', W);
} else {
  const { chartPatterns, CP } = await import(R + 'chart-patterns.js');
  const data = JSON.parse(readFileSync('bars.json')).filter((_, i) => i % workerData.W === workerData.w && i < workerData.max), out = [];
  // Zuerst Ziel oder zuerst Gegenseite? Hoch/Tief für das Ziel, Schluss für die Gegenseite. Am selben Tag zählt das Ziel.
  const race = (b, k, d, tgt, stop) => { for (let i = k + 1; i <= k + H; i++) { if (d > 0 ? b[i].high >= tgt : b[i].low <= tgt) return ['ziel', i - k]; if (d > 0 ? b[i].close < stop : b[i].close > stop) return ['gegen', i - k]; } return ['offen', H]; };
  let seed = 7 + workerData.w; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const { sym, region, b: raw } of data) {
    const b = raw.map(([d, high, low, close, volume]) => ({ d, high, low, close, volume })), n = b.length, S = [0]; b.forEach((x, i) => S.push(S[i] + x.close));
    const sma = b.map((_, i) => (i >= 199 ? (S[i + 1] - S[i - 199]) / 200 : null)), tr = b.map((x, i) => (i ? Math.max(x.high - x.low, Math.abs(x.high - b[i - 1].close), Math.abs(x.low - b[i - 1].close)) : x.high - x.low)), atrAt = (i) => tr.slice(i - 13, i + 1).reduce((a, v) => a + v, 0) / 14;
    const busy = {};
    for (let t = 379; t < n - 2 * H - 1; t += 5) {
      const w0 = t - WIN + 1, r = chartPatterns(b.slice(w0, t + 1), { sma200: sma.slice(w0, t + 1) }); if (!r) continue;
      for (const x of r.list) {
        if (x.state !== 'forming' || busy[x.kind] >= t) continue;
        const e = WIN - 1, line = (l) => { const [[i, p], [j, q]] = l, m = (q - p) / (j - i); return (day) => q + m * (day - w0 - j); };
        const U = x.rim ? () => x.rim : line(x.upper), L = x.rim ? () => x.lo : line(x.lower), buf = x.kind === 'vshape' ? 0 : CP.brk * r.atr;
        const trend = sma[t] ? (b[t].close > sma[t] ? 1 : -1) : 0;
        let k = null, dir = 0; for (let i = t + 1; i <= t + H; i++) { if (!x.rim && U(i) <= L(i)) break; if (b[i].close > U(i) + buf) { k = i; dir = 1; break; } if (b[i].close < L(i) - buf) { k = i; dir = -1; break; } }
        busy[x.kind] = k ?? t + 20;
        const ev = { sym, region, d: b[t].d, key: x.key, kind: x.kind, trend, dir, wait: k ? k - t : null };
        // Zufallsvergleich zur Richtung: dieselben Linien, in ATR, an andere Tage derselben Aktie gelegt
        ev.dc = []; const c0 = b[t].close, a0 = atrAt(t);
        for (let q = 0; q < 3; q++) { const j = 220 + Math.floor(rnd() * (n - H - 222)), cj = b[j].close, aj = atrAt(j); let dd = 0;
          for (let i = 1; i <= H; i++) { const u = (U(t + i) - c0) / a0, l = (L(t + i) - c0) / a0, y = (b[j + i].close - cj) / aj, z = buf / a0; if (!x.rim && u <= l) break; if (y > u + z) { dd = 1; break; } if (y < l - z) { dd = -1; break; } } ev.dc.push(dd); }
        if (k) {
          let back = 0; for (let i = k + 1; i <= k + 10; i++) if (dir > 0 ? b[i].close < U(i) : b[i].close > L(i)) { back = i - k; break; }
          ev.back = back; ev.r = b[k + H].close / b[k].close - 1;
          const raw = dir > 0 ? x.target.up : x.target.down;
          // Ziel mit der Linie mitgeführt, außer beim festen Anfang des Keils und bei Bodenformen
          let tgt = raw > 0 ? raw : null; const fix = x.rim || (x.key === 'wedge_down' && dir > 0) || (x.key === 'wedge_up' && dir < 0);
          if (tgt && !fix) tgt += dir > 0 ? U(k) - x.hi : L(k) - x.lo;
          const stop = dir > 0 ? L(k) : U(k), c = b[k].close, a = atrAt(k);
          if (tgt > 0 && stop > 0 && dir * (tgt - c) > 0 && dir * (c - stop) > 0) {
            [ev.res, ev.days] = race(b, k, dir, tgt, stop); ev.dt = Math.abs(tgt / c - 1);
            const A = Math.abs(tgt - c) / a, B = Math.abs(c - stop) / a; ev.ctl = [];
            for (let q = 0; q < 5; q++) { const j = 220 + Math.floor(rnd() * (n - H - 222)), cj = b[j].close, aj = atrAt(j); ev.ctl.push(race(b, j, dir, cj + dir * A * aj, cj - dir * B * aj)[0]); }
          }
        }
        out.push(ev);
      }
    }
  }
  parentPort.postMessage(out);
}
