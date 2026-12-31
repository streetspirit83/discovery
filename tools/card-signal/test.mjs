// node tools/card-signal/test.mjs
import assert from 'node:assert/strict';
import { cardSignal, cardSignalSort, cross200At, weekdaysAfter } from '../../ui/lib/card-signal.js';
assert.equal(weekdaysAfter('2026-12-24', '2026-12-29'), 3); assert.equal(weekdaysAfter('2026-12-29', '2026-12-29'), 0);
const h = (s) => s.map((x, i) => [`d${i}`, 1, 1, 1, 100, 100 + x]);
assert.deepEqual(cross200At(h([2, 1, -1, -2])), { dir: 1, ago: 1 }); assert.deepEqual(cross200At(h([-2, 1])), { dir: -1, ago: 0 }); assert.equal(cross200At(h([1, 2, 3])), null); assert.equal(cross200At(null), null);
assert.equal(cardSignal({}), null); assert.equal(cardSignalSort({}), null);
// Aufwärtskanal, danach Bruch nach unten vor zwei Handelstagen
const N = 180, days = []; for (let t = Date.now(); days.length < N; t -= 864e5) { const d = new Date(t); if (d.getUTCDay() % 6) days.unshift(d.toISOString().slice(0, 10)); }
const cl = days.map((_, i) => 100 + i * 0.25 + 5 * Math.asin(Math.sin((i * Math.PI) / 11)) / (Math.PI / 2));
const mk = (v, bar_day = days.at(-1)) => ({ tv_data: { bar_day }, swing_analysis: { currency: 'USD', ohlc: v.map((x, i) => ({ date: days[i], o: x, h: x + 0.6, l: x - 0.6, c: x, v: 1e6 })), sma: {} } });
assert.equal(cardSignal(mk(cl)).kind, 'build'); assert.equal(cardSignal(mk(cl)).dir, 0);
const br = [...cl]; for (let i = N - 3; i < N; i++) br[i] = cl[N - 4] - 14 - (i - N) * 0.2;
const s = cardSignal(mk(br)); assert.equal(s.kind, 'form'); assert.equal(s.dir, -1); assert.equal(s.ago, 2); assert.ok(s.goal < 0);
// Kurs der App zwei Wochen jünger als die Kerzen: Der Ausbruch ist nicht mehr frisch.
assert.notEqual(cardSignal(mk(br, new Date(Date.parse(days.at(-1)) + 14 * 864e5).toISOString().slice(0, 10)))?.kind, 'form');
assert.ok(cardSignalSort(mk(br)) < cardSignalSort(mk(cl)));
console.log('card-signal: ok');
