// Kaufzone: schmal, unter bzw. am Kurs, innerhalb der Regelgrenze, unabhängig von der Währungseinheit. Aufruf: node tools/buy-zone/test.mjs
import assert from 'node:assert/strict';
import { buyZone, buyZoneOf, BZ } from '../../ui/lib/buy-zone.js';
import { smaTail } from '../../ui/lib/tv-swings.js';
import { glossaryById } from '../../ui/lib/glossary.js';
const bars = (n, f) => Array.from({ length: n }, (_, i) => { const c = f(i); return { high: c * 1.012, low: c * 0.988, close: c, volume: 1000 + (i % 7) * 90 }; });
const up = bars(320, (i) => 80 + i * 0.2 + 6 * Math.sin(i / 9)), sma = smaTail(up), b = up.slice(-180), p = b.at(-1).close;
const z = buyZone(b, { sma }); assert.ok(z && !z.none);
assert.ok(z.hi > z.lo && z.hi - z.lo <= BZ.wide * z.atr + 1e-9 && (z.hi - z.lo) / p <= BZ.maxPct / 100 + 1e-9);
assert.ok(z.hi <= p + BZ.above * z.atr + 1e-9 && z.lo >= p * (1 - BZ.maxDist / 100)); assert.ok(z.broken < z.lo && z.n >= BZ.minKinds && z.kinds.every((k) => k.text));
const lim = { lo: p * 0.9, hi: p * 0.97 }, y = buyZone(b, { sma, limit: lim }); assert.ok(y.none || (y.lo >= lim.lo - 1e-9 && y.hi <= lim.hi + 1e-9));
assert.equal(buyZone(b.slice(-30)), null); assert.equal(buyZone(b, { sma, limit: { lo: p * 2, hi: p * 2.1 } }).none, true);
const day = (i) => new Date(Date.now() - (179 - i) * 864e5).toISOString().slice(0, 10), ohlc = b.map((x, i) => ({ date: day(i), h: x.high, l: x.low, c: x.close, v: x.volume }));
const a = buyZoneOf({ tv_data: { close: p }, swing_analysis: { ohlc, sma } }, lim), g = buyZoneOf({ tv_data: { close: p / 100 }, swing_analysis: { ohlc, sma } }, { lo: lim.lo / 100, hi: lim.hi / 100 });
assert.deepEqual([a.lo, a.hi, a.none].map((v) => v && Math.round(v * 1e6)), [g.lo, g.hi, g.none].map((v) => v && Math.round(v * 1e6)));
assert.ok(glossaryById('kaufzone'));
console.log('buy-zone: ok');
