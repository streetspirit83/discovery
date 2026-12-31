// node tools/chart-patterns/overlay.test.mjs
import assert from 'node:assert/strict';
import { cardFormation, formLines, formGroup, formSort, labelSpot } from '../../ui/lib/pattern-overlay.js';
// Aufwärtskanal aus einer Zickzacklinie, 180 Handelstage bis heute
const N = 180, days = []; for (let t = Date.now(); days.length < N; t -= 864e5) { const d = new Date(t); if (d.getUTCDay() % 6) days.unshift(d.toISOString().slice(0, 10)); }
const cl = days.map((_, i) => 100 + i * 0.25 + 5 * Math.asin(Math.sin((i * Math.PI) / 11)) / (Math.PI / 2));
const c = { swing_analysis: { currency: 'USD', ohlc: cl.map((v, i) => ({ date: days[i], o: v, h: v + 0.6, l: v - 0.6, c: v, v: 1e6 })), sma: {} } };
assert.equal(formGroup(c), 'channel_up'); assert.ok(formSort(c) >= 200); assert.equal(formGroup({}), 'nodata'); assert.equal(formSort({}), null);
// Wechselkurs driftet von 0,95 auf 0,85: Die Linien folgen der LS-Reihe, der Kurs bleibt im Kanal.
const fx = (i) => 0.95 - (0.1 * i) / (N - 1), hist = days.map((d, i) => [d, cl[i] * fx(i)]), F = cardFormation(c, hist, 0.85);
assert.equal(F.name, 'Aufwärtskanal'); const by = (r) => F.lines.find((l) => l.role === r).by, u = by('upper'), l = by('lower');
assert.ok(u.has(days.at(-1)) && l.has(days.at(-1)));
for (const [d, p] of hist) if (u.has(d)) assert.ok(p < u.get(d) * 1.01 && p > l.get(d) * 0.99, d);
assert.ok(cardFormation(c, null, 0.85)); assert.equal(cardFormation(c, hist, null), null);
// Reihe passt nicht zur Aktie: fester Faktor
assert.ok(Math.abs(cardFormation(c, hist.map(([d, p]) => [d, p * 3]), 0.85).lines[0].by.get(days.at(-1)) / cardFormation(c, null, 0.85).lines[0].by.get(days.at(-1)) - 1) < 1e-9);
assert.deepEqual(formLines({ state: 'up', poly: [[0, 1], [2, 3], [3, 0]] }, 5)[0].pts, [[0, 1], [1, 2], [2, 3], [3, 0]]);
const s = labelSpot([[[0, 10], [100, 10]]], { x0: 0, x1: 100, y0: 0, y1: 200, w: 50 }); assert.equal(s.gap, 5); assert.ok(s.y < 50);
console.log('pattern-overlay: ok');
