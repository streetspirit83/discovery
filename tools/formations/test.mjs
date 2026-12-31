// node tools/formations/test.mjs
import assert from 'node:assert/strict';
import { parseShort, rankShort, settlementDays } from './short.mjs';
import { gaugeRow, shortGauge, volumeGauge } from '../../ui/lib/driver-gauge.js';
{
  const csv = ['"symbolCode"|"currentShortPositionQuantity"|"averageDailyVolumeQuantity"', ...Array.from({ length: 1200 }, (_, i) => `"S${i}"|"${i * 20000}"|"20000"`), '"BRK B"|"40000"|"20000"', '"X"|"5"|"100"'].join('\r\n'), m = parseShort(csv);
  assert.equal(m.get('BRKB'), 2); assert.ok(!m.has('X')); assert.equal(parseShort(csv.replace(/"/g, '')).size, m.size);
  const r = rankShort(m, Array.from({ length: 1200 }, (_, i) => `S${i}`), '2026-12-15'); assert.equal(r.get('S600').pct, 50); assert.equal(rankShort(m, ['S1'], 'x').size, 0);
  assert.deepEqual(settlementDays(new Date('2026-12-20T12:00:00Z')).slice(0, 2), ['2026-12-15', '2026-12-14']);
  const at = Date.parse('2027-01-02'), g = shortGauge({ short: { pct: 10, dtc: 1.2, date: '2026-12-15' } }, at); assert.equal(g.word, 'wenig'); assert.equal(shortGauge({ short: { pct: 10, dtc: 1, date: '2026-10-15' } }, at), null);
  assert.equal(volumeGauge({ state: 'up', vol: 3 }).word, 'stabiler'); assert.equal(volumeGauge({ state: 'forming', vol: 3 }), null); assert.ok(gaugeRow([g]).includes('Leerverkäufe')); assert.equal(gaugeRow([]), '');
}
import { closedBars, resultOf, symbolsOf, samePrice } from './run.mjs';
import { formationOf } from '../../ui/lib/formation-store.js';
import { cardFormation, formGroup, formSort } from '../../ui/lib/pattern-overlay.js';
import { cardSignal } from '../../ui/lib/card-signal.js';
import { formationMarks } from '../../ui/lib/formation-scenarios.js';
const N = 260, days = []; for (let t = Date.now(); days.length < N; t -= 864e5) { const d = new Date(t); if (d.getUTCDay() % 6) days.unshift(d.toISOString().slice(0, 10)); }
const cl = days.map((_, i) => 100 + i * 0.25 + 5 * Math.asin(Math.sin((i * Math.PI) / 11)) / (Math.PI / 2)), bars = cl.map((v, i) => ({ date: days[i], open: v, high: v + 0.6, low: v - 0.6, close: v, volume: 1e6 }));
const f = resultOf(bars, 'yahoo'), c = { formation: JSON.parse(JSON.stringify(f)) };
assert.equal(f.best.key, 'channel_up'); assert.ok(JSON.stringify(f).length < 2048);
assert.equal(formGroup(c), 'channel_up'); assert.ok(formSort(c) >= 200); assert.equal(cardSignal(c).kind, 'build');
const mk = formationMarks(c); assert.ok(mk.up > mk.hi && mk.hi > mk.lo && mk.down < mk.lo && mk.atr > 0, 'Marken im Nachtlauf');
// Gespeichert und aus Kerzen: gleiche Linien (Umrechnung in EUR mit driftendem Kurs)
const own = { swing_analysis: { ohlc: bars.slice(-180).map((b) => ({ date: b.date, o: b.open, h: b.high, l: b.low, c: b.close, v: b.volume })), sma: {} } }, hist = days.map((d, i) => [d, cl[i] * (0.95 - (0.05 * i) / N)]);
const A = cardFormation(c, hist, null), B = cardFormation(own, hist, 0.9), last = days.at(-1);
for (const role of ['upper', 'lower']) { const p = A.lines.find((l) => l.role === role).by.get(last), q = B.lines.find((l) => l.role === role).by.get(last); assert.ok(Math.abs(p / q - 1) < 0.01, role); }
assert.ok(Math.abs(A.k / B.k - 1) < 0.01); assert.equal(cardFormation(c, null, 0.9), null);
// Jüngere Quelle gewinnt, bei gleichem Tag die Kerzen; Altes verfällt
assert.equal(formationOf({ ...c, ...own }).stored, null);
assert.ok(formationOf({ ...c, swing_analysis: { ohlc: own.swing_analysis.ohlc.slice(0, -2) } }).stored);
assert.equal(formationOf(c, Date.now() + 15 * 864e5), null); assert.equal(formationOf({}), null);
// Laufende Tageskerze zählt nicht
const s = Date.parse(`${last}T14:30:00Z`) / 1000, js = { chart: { result: [{ timestamp: [s - 86400, s], meta: { currentTradingPeriod: { regular: { start: s, end: s + 23400 } } }, indicators: { quote: [{ high: [2, 2], low: [1, 1], close: [1, 2], open: [1, 1], volume: [1, 1] }] } }] } };
assert.equal(closedBars(js, (s + 60) * 1000).length, 1); assert.equal(closedBars(js, (s + 23500) * 1000).length, 2);
const sy = (symbol, exchange, x = {}) => symbolsOf({ symbol, exchange, ...x })[0];
assert.equal(sy('BRK.B', 'NYSE'), 'BRK-B'); assert.equal(sy('SAP', 'XETR'), 'SAP.DE'); assert.equal(sy('SAAB_B', 'OMXSTO', { yahoo_symbol: 'SAAB_B' }), 'SAAB-B.ST');
assert.equal(sy('BT.A', 'LSE', { yahoo_symbol: 'BT.A.L' }), 'BT-A.L'); assert.equal(sy('AO.', 'LSE', { yahoo_symbol: 'AO..L' }), 'AO.L'); assert.equal(sy('KPN', 'EURONEXT', { isin: 'NL0000009082' }), 'KPN.AS');
assert.deepEqual(symbolsOf({ symbol: 'KPN', exchange: 'EURONEXT', yahoo_symbol: 'KPN.PA', isin: 'NL0000009082' }).slice(0, 2), ['KPN.PA', 'KPN.AS']);
assert.ok(samePrice({ tv_data: { close: 150 } }, 1.5)); assert.ok(!samePrice({ tv_data: { close: 150 } }, 80)); assert.ok(samePrice({}, 80));
console.log('formations: ok');
