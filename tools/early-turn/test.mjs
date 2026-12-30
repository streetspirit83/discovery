/* node tools/early-turn/test.mjs — Stufen, Kursmarken, Aufstieg und Messung der Kachel „Frühe Drehung“. */
import assert from 'node:assert/strict';
import { earlyTurn, earlyOverview, stagesOf, earlyGroups, earlySummary } from '../../ui/lib/early-turn.js';
import { journalMeasure } from '../../ui/lib/signal-journal.js';
import { glossaryById } from '../../ui/lib/glossary.js';
const M = { p3hi: 10, p3mid: 4, pwlo: -1 }, reg = () => M;
const hist = (step) => Array.from({ length: 21 }, (_, i) => { const v = 100 * (1 - step) ** i; return [new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), v, v, v, v, v]; });
const T = (tv = {}, o = {}) => ({ symbol: 'TST', exchange: 'NASDAQ', asset_type: 'stock', ...o, tv_data: { close: 80, sma50: 75, sma200: 100, price_52_week_high: 150, perf_3m: 5, perf_w: 2, atrp: 3, sma_hist: hist(-0.002), fetched_at: new Date().toISOString(), ...tv } });
const st = (tv) => earlyTurn(T(tv), M);
assert.equal(st({ close: 70 }).stage, 0); assert.equal(st().stage, 1); assert.equal(st({ perf_3m: 12 }).stage, 2); assert.equal(st({ perf_3m: 12, perf_w: -2 }).stage, 3);
assert.equal(st().knife, true); assert.equal(st({ price_52_week_high: 100 }).knife, false);
assert.deepEqual(earlyTurn(T({ close: 130, sma_hist: hist(0.002) }), M), { confirmed: true });
assert.equal(st({ atrp: 0.3 }), null); assert.equal(earlyTurn(T(), null), null);
// An der genannten Marke ist die nächste Stufe erreicht (alle Entwicklungen auf den neuen Kurs umgerechnet).
const at = (tv, q) => { const b = T(tv).tv_data, f = q / b.close, g = (k) => ((1 + b[k] / 100) * f - 1) * 100; return earlyTurn(T({ ...tv, close: q, perf_3m: g('perf_3m'), perf_w: g('perf_w') }), M); };
let x = st({ close: 70 }); assert.equal(x.next.kind, 's50'); assert.ok(at({ close: 70 }, x.next.price * 1.001).stage >= 1);
x = st(); assert.equal(x.next.kind, 'p3'); assert.ok(at({}, x.next.price * 1.001).stage >= 2); assert.equal(at({}, x.next.price * 0.999).stage, 1);
x = st({ perf_3m: 25 }); assert.equal(x.next.kind, 'week'); assert.equal(at({ perf_3m: 25 }, x.next.price * 0.999).stage, 3);
assert.equal(st({ perf_3m: 10.5 }).next.kind, 'none');
// Aufgestiegen: gegen den letzten Lauf oder von ihm vermerkt.
const pool = [{ id: 1, bucket: 'watch', cand: T() }], today = new Date().toISOString().slice(0, 10), ov = (s) => earlyOverview(pool, reg, { day: today, stages: { 'TST:NASDAQ': s } });
assert.equal(ov([0, today, null]).up[0].since, 'jetzt'); assert.equal(ov([1, today, 0]).up[0].since, today); assert.equal(ov([1, today, null]).up.length, 0); assert.equal(ov([1, '2026-01-01', 0]).up.length, 0); assert.equal(ov([2, today, 1]).up.length, 0);
assert.equal(earlyOverview(pool, reg).by[1].length, 1);
const s1 = stagesOf([T()], reg, '2026-12-30', { 'TST:NASDAQ': [0, '2026-12-01', null] }); assert.deepEqual(s1['TST:NASDAQ'], [1, '2026-12-30', 0]); assert.deepEqual(stagesOf([T()], reg, '2026-12-31', s1), s1);
// Messung: Mehrentwicklung gegen alle Titel der Region.
const two = [T({}, { symbol: 'A' }), T({ close: 70 }, { symbol: 'B' })], groups = earlyGroups(two, reg, () => false); assert.deepEqual(Object.keys(groups), ['US_s1', 'US_s0']);
const j = journalMeasure([{ day: '2026-10-01', groups, m: {} }], { day: '2026-11-02', closes: new Map([['A:NASDAQ', 88], ['B:NASDAQ', 70]]), spx: null, daysBetween: () => 22 }).journal;
assert.deepEqual(earlySummary(j).h21, { s1: { n: 1, ex: 5 }, s0: { n: 1, ex: -5 } });
assert.ok(glossaryById('frueh'));
console.log('early-turn: ok');
