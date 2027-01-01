import assert from 'node:assert/strict';
import { cardSma200, rolling200 } from '../../ui/lib/card-sma200.js';
import { cardChart, cardPrice, cleanHistory, clampWin, stripX, stripBack, stripLine, CC } from '../../ui/lib/card-chart.js';
import { priceCloud } from '../../ui/lib/price-cloud.js';
const days = (n, end = '2026-12-30') => Array.from({ length: n }, (_, i) => new Date(Date.parse(end) - (n - 1 - i) * 864e5).toISOString().slice(0, 10));
const t = days(5000), raw = { t, c: t.map((_, i) => 50 + i / 100 + Math.sin(i / 9)) };
raw.c[t.indexOf('2024-06-12')] *= 20;                      // einzelner unbereinigter Kurs
const h = cleanHistory(raw), n = h.length;
assert(!h.some(([d]) => [0, 6].includes(new Date(d).getUTCDay())), 'Wochenende bleibt drin');
assert(!h.some(([d]) => d === '2024-06-12') && n > 3000, 'Ausreisser');
const j = cleanHistory({ t: days(20), c: days(20).map((_, k) => (k < 10 ? 10 : 25)) }); assert(j.some(([, v]) => v === 25) && j.length > 10);   // echter Sprung bleibt
const base = { hist: h, range: { sup: 96, res: 102 }, clusters: [60, 90, 102.4, 106, 112, 140], ath: 180, entry: 88 };
// Auflösung: je Ausschnitt ein festes Raster, kürzer = feiner, nie mehr als rund 130 Punkte
let prev = 0;
for (const span of [5, 20, 126, 250, 500, 1200, n]) {
  const m = cardChart({ ...base, win: { a: span - 1, b: 0 } }), gaps = m.main.slice(1).map(([x], k) => (x - m.main[k][0]) * (span - 1));
  assert(m.step >= prev && m.main.length <= CC.points + 2, `Raster ${span}`); prev = m.step;
  assert.equal(m.main[0][0], 0); assert(Math.abs(m.main.at(-1)[0] - 1) < 1e-9);
  assert(Math.min(...gaps) >= m.step / 2 - 1e-6 && Math.max(...gaps) <= m.step * 1.5 + 1e-6, `gleichmässig ${span}`);
}
assert.equal(cardChart(base).step, 1); assert.equal(cardChart(base).a, 125);
// Beim Verschieben bleiben die inneren Punkte dieselben
const pts = (b) => new Set(cardChart({ ...base, win: { a: 800 + b, b } }).main.slice(2, -2).map((x) => x[1])); const p0 = pts(100), p1 = pts(103); assert([...p1].filter((v) => !p0.has(v)).length <= 2, 'flackert');
// Linien: Support, Resistance, weitere Resistance, Einstand, ATH sind immer dabei
let m = cardChart(base); const of = (k, s) => m.levels.filter((l) => l.kind === k && (!s || l.side === s)).map((l) => l.v);
assert.deepEqual(of('main'), [102, 96]); assert.deepEqual(of('zone', 'res'), [112, 106]); assert.deepEqual(of('zone', 'sup'), [90]); assert.deepEqual(of('entry'), [88]); assert.equal(of('ath').length, 1);
assert(m.levels.filter((l) => l.kind === 'main').every((l) => !l.out));
m = cardChart({ ...base, entry: 5 }); assert.equal(m.levels.find((l) => l.kind === 'entry').out, -1); const vs = m.main.map((x) => x[1]); assert(m.hi - m.lo <= Math.max(Math.max(...vs) - Math.min(...vs), vs.at(-1) * CC.minSpan) * CC.grow.main * 1.001 || m.hi - m.lo <= m.kurs * CC.near * 1.001);
m = cardChart({ ...base, range: { sup: 40, res: 102 } }); assert.equal(m.levels.find((l) => l.side === 'sup' && l.kind === 'main').out, -1, 'ferner Support dehnt das Bild'); assert(m.lo > 90);
// Grenzen
assert.deepEqual(clampWin({ a: 1e6, b: 1e6 }, 100), { a: 99, b: 95 }); assert.deepEqual(clampWin({ a: 1, b: 0 }, 100), { a: 4, b: 0 }); assert.deepEqual(clampWin({}, 3), { a: 2, b: 0 });
const z = cardChart({ ...base, win: { a: 1500, b: 1400 } }); assert(z.to < '2022-01-01'); assert.equal(z.kurs, h.at(-1)[1]); assert.equal(cardChart({ hist: null }), null);
// Zeitleiste umkehrbar, Ränder fest
for (const b of [0, 3, 125, 2000, n - 1]) assert(Math.abs(stripBack(stripX(b, n), n) - b) < 1e-6);
const sl = stripLine(h, 110); assert.equal(sl.length, 110); assert(sl.every((v) => v > 0)); assert.equal(sl[0], h[0][1]); assert.equal(sl.at(-1), h.at(-1)[1]);
// Tagesverläufe nur, wenn sie für jeden Tag da sind; heute anteilig nach Uhrzeit
const quote = { price: 101, high: 192.5, series: [100, 100.5, 101], day: '2026-12-30', min: 570 };
const tail = h.slice(-5, -1).map(([d]) => [d, [99, 101, 100, 98]]), win = { a: 4, b: 0 };
m = cardChart({ ...base, quote, intraday: new Map(tail), win }); assert.equal(m.step, 0); assert.equal(m.main.at(-1)[1], 101); assert(m.main.every(([x], k, a) => !k || x >= a[k - 1][0])); assert(m.ticks.at(-1)[0] > 0.97, 'heute zu breit');
m = cardChart({ ...base, quote, intraday: new Map(tail.slice(1)), win }); assert.equal(m.step, 1); assert.equal(m.main.length, 5);
assert.equal(m.kurs, 101); assert.equal(cardPrice(h, quote), 101); assert.equal(m.ath, 192.5);   // Hoch nach dem TV-Stand (CY4)
m = cardChart({ ...base, ath: 105.2, range: { res: 105 } }); assert(!m.levels.some((l) => l.kind === 'ath')); assert.equal(m.levels.find((l) => l.ath).v, 105.2);
// SMA200: eigene Rechnung über die ganze Historie, im Bereich der Kerzen die der Heimatbörse mit gleichem Abstand zum Kurs, ohne Sprung am Übergang
{
  const own = rolling200(h), k = h.length - 1; assert.equal(own.size, h.length - 199); assert(Math.abs(own.get(h[k][0]) - h.slice(-200).reduce((s, x) => s + x[1], 0) / 200) < 1e-6);
  const tail = h.slice(-180), usd = (i) => 1.25 - i * 0.0004, sw = { ohlc: tail.map(([d, v], i) => ({ date: d, c: v * usd(i) })), sma: { 200: tail.map(([d], i) => own.get(d) * 1.2) } }, c = { swing_analysis: sw, tv_data: {} };
  const e = cardSma200(c, h, 1 / usd(179)), last = h[k];
  assert(Math.abs(last[1] / e.get(last[0]) / (sw.ohlc[179].c / sw.sma[200][179]) - 1) < 0.01, 'Abstand wie Heimatbörse');
  const v = h.slice(-400).map(([d]) => e.get(d)); assert(v.slice(1).every((x, i) => Math.abs(x / v[i] - 1) < 0.004), 'Sprung');
  assert.deepEqual(cardSma200(c, h, 50), own, 'falsche Einheit'); assert.equal(cardSma200({}, null, null).size, 0);
  const g = cardChart({ ...base, sma: e }); assert(g.sma.length > 100 && g.sma.at(-1)[0] === 1 && g.levels.filter((l) => l.kind === 'sma').length === 1); assert.equal(cardChart(base).sma.length, 0);
}
// Kurswolke: zwei Lagen, Anteil der Tage, nur 12 Monate, kurze Historie ohne Wolke; Kaufzone nur bis heute
{
  const day = (i) => new Date(Date.UTC(2026, 11, 30) - i * 864e5).toISOString().slice(0, 10), two = Array.from({ length: 600 }, (_, k) => 599 - k).map((i) => [day(i), i > 365 ? 20 : i > 120 ? 100 + (i % 5) : 140 + (i % 3)]);
  const c = priceCloud(two); assert.equal(c.zones.length, 2); assert(c.lo > 90, 'nur 12 Monate'); assert(c.zones[0].lo < 102 && c.zones[0].hi > 102 && c.zones[0].share > 60 && c.zones[1].lo > 130); assert.equal(Math.max(...c.d), 1);
  assert.equal(priceCloud(two.slice(-80)), null); assert.equal(priceCloud([]), null); assert(priceCloud(two.map(([d]) => [d, 50])).zones[0].share === 100, 'unveränderter Kurs');
  const buy = { lo: 97, hi: 99 }, g = cardChart({ ...base, buy }); assert.deepEqual(g.buy, buy); assert(g.lo <= 97 && !g.levels.find((l) => l.kind === 'buy').out); assert(g.cloud.zones.length);
  const old = cardChart({ ...base, buy, win: { a: 1500, b: 1400 } }); assert.equal(old.buy, null); assert.equal(old.cloud, null);
}
console.log('card-chart: ok');
