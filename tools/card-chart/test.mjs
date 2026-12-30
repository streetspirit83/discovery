import assert from 'node:assert/strict';
import { cardChart, cardPrice, cleanHistory, thin, CC } from '../../ui/lib/card-chart.js';
const days = (n, end = '2026-12-30') => Array.from({ length: n }, (_, i) => new Date(Date.parse(end) - (n - 1 - i) * 864e5).toISOString().slice(0, 10));
const t = days(1500), raw = { t, c: t.map((_, i) => 50 + i / 30) };
const i = t.indexOf('2024-06-12'); raw.c[i] *= 20;                      // einzelner unbereinigter Kurs
const h = cleanHistory(raw);
assert(!h.some(([d]) => [0, 6].includes(new Date(d).getUTCDay())), 'Wochenende bleibt drin');
assert(!h.some(([d]) => d === '2024-06-12') && h.length > 1000, 'Ausreisser');
const j = cleanHistory({ t: days(20), c: days(20).map((_, k) => (k < 10 ? 10 : 25)) }); assert(j.some(([, v]) => v === 25) && j.length > 10);   // echter Sprung bleibt
const base = { hist: h, range: { sup: 99.4, res: 100.6 }, clusters: [60, 99.5, 98, 100.5], ath: 180 };
let m = cardChart(base);
assert.equal(m.main.length, 11); assert.equal(m.to, '2026-12-30'); assert.equal(m.ticks.length, 9); assert(m.strip && m.maxOff === h.length - 11);
assert(m.main.every(([x], k, a) => x >= 0 && x <= 1.0001 && (!k || x >= a[k - 1][0])));
assert.equal(m.levels.find((l) => l.kind === 'ath').out, 1); assert.equal(m.levels.filter((l) => l.kind === 'main' && !l.out).length, 2);
assert(!m.levels.some((l) => l.kind === 'zone' && [99.5, 100.5].includes(l.v)), 'Dubletten zum Hauptlevel');
// Ferne Linien drücken den Kurs nicht zum Strich
m = cardChart({ ...base, range: { sup: 70, res: 130 } }); assert(m.levels.filter((l) => l.kind === 'main').every((l) => l.out)); const vs = m.main.map((x) => x[1]);
assert(m.hi - m.lo <= Math.max(...vs) * CC.minSpan * CC.grow * 1.01);
// Fenster verschieben: anderer Ausschnitt, Kurs und Linien bleiben auf heute bezogen, Anschlag am Anfang
const z = cardChart({ ...base, off: 400 }); assert(z.to < '2025-08-01'); assert.equal(z.kurs, m.kurs); assert.equal(z.kursOut, 1); assert.equal(cardChart({ ...base, off: 1e6 }).off, z.maxOff);
// Heute: Breite nach Uhrzeit, Tagesverlauf und Snapshots
const quote = { price: 101, high: 102.5, series: [100, 100.5, 101], day: '2026-12-30', min: 570 };
m = cardChart({ ...base, quote, intraday: new Map([['2026-12-29', [99, 101, 100]]]) });
assert.equal(m.kurs, 101); assert.equal(cardPrice(h, quote), 101); assert.equal(m.main.length, 1 + 8 + 3 + 3); assert(1 - m.ticks.at(-1) < 0.03, 'heute zu breit');
// Allzeithoch: neues Hoch nach dem TV-Stand (CY4), fast gleiche Resistance = eine Linie mit genauem Wert
assert.equal(cardChart({ ...base, ath: 99, quote }).ath, 102.5);
m = cardChart({ ...base, ath: 105.2, range: { res: 105 } }); assert(!m.levels.some((l) => l.kind === 'ath')); assert.equal(m.levels.find((l) => l.ath).v, 105.2);
assert.equal(cardChart({ hist: null }), null); assert.equal(cardChart({ hist: h.slice(-15) }).strip, null); assert(cardChart({ hist: h.slice(-4) }).main.length === 4);
assert.equal(thin([1, 2, 3, 4, 5], 3).join(), '1,3,5');
console.log('card-chart: ok');
