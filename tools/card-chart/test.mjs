import assert from 'node:assert/strict';
import { cardChart, cleanHistory, thin, CC } from '../../ui/lib/card-chart.js';
const days = (n, end = '2026-12-30') => Array.from({ length: n }, (_, i) => new Date(Date.parse(end) - (n - 1 - i) * 864e5).toISOString().slice(0, 10));
const t = days(1500), raw = { t, c: t.map((_, i) => 50 + i / 30) };
const i = t.indexOf('2024-06-12'); raw.c[i] *= 20;                      // einzelner unbereinigter Kurs
const h = cleanHistory(raw);
assert(!h.some(([d]) => [0, 6].includes(new Date(d).getUTCDay())), 'Wochenende bleibt drin');
assert(!h.some(([d]) => d === '2024-06-12') && h.length > 1000, 'Ausreisser');
// ein echter Kurssprung bleibt
const j = cleanHistory({ t: days(20), c: days(20).map((_, k) => (k < 10 ? 10 : 25)) }); assert(j.some(([, v]) => v === 25) && j.length > 10);
const base = { hist: h, range: { sup: 90, res: 105 }, clusters: [60, 85, 90.5, 97, 104.5], ath: 180 };
let m = cardChart(base);
assert.equal(m.mode, 'year'); assert(m.strip && m.stripFrom < '2023-01-01'); assert(m.from >= '2025-12-29');
assert.equal(m.levels.find((l) => l.kind === 'ath').out, 1); assert.equal(m.levels.filter((l) => l.kind === 'main').length, 2);
assert(!m.levels.some((l) => l.kind === 'zone' && [90.5, 104.5].includes(l.v)), 'Dubletten zum Hauptlevel');
assert(m.levels.filter((l) => l.kind === 'zone').length <= 2 * CC.extra);
// ATH fast gleich der Resistance → eine Linie mit dem genauen ATH-Wert, sonst zwei
m = cardChart({ ...base, ath: 105.2 }); assert(!m.levels.some((l) => l.kind === 'ath')); assert.equal(m.levels.find((l) => l.ath).v, 105.2);
m = cardChart({ ...base, ath: 106.2 }); assert.equal(m.levels.find((l) => l.kind === 'ath').v, 106.2); assert(!m.levels.some((l) => l.ath));
// Neues Hoch nach dem TV-Stand (CY4, 30.12.2026): ATH folgt Kurs und Tageshoch
m = cardChart({ ...base, ath: 99, live: true, quote: { price: 101, high: 102.5, series: [100, 101], day: '2026-12-30' } }); assert.equal(m.ath, 102.5);
// Live
m = cardChart({ ...base, live: true, quote: { price: 101, series: [100, 100.5, 101], day: '2026-12-30' } });
assert.equal(m.mode, 'live'); assert.equal(m.kurs, 101); assert.equal(m.main.length, 12); assert(m.main.every(([x]) => x >= 0 && x <= 1));
// Live ohne Verlauf → 12 Monate; gar keine Daten → null
assert.equal(cardChart({ ...base, live: true }).mode, 'year'); assert.equal(cardChart({ hist: null }), null);
// junge Titel: kein Streifen
assert.equal(cardChart({ hist: h.slice(-60) }).strip, null);
assert.equal(thin([1, 2, 3, 4, 5], 3).join(), '1,3,5');
console.log('card-chart: ok');
