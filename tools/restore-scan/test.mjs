// Prüfung des Rückhol-Scans: node tools/restore-scan/test.mjs
import assert from 'node:assert';
import { reject, surge, rank, graveDue } from './pick.mjs';
import { revive, graveList } from '../../ui/lib/graveyard.js';
import { restoreChanges } from '../../ui/components/rankings-panel.js';
import { loadExclusions, loadFocus } from '../auto-rotation/hard-filter.mjs';
const ctx = { excl: loadExclusions(), focus: loadFocus() };
const c = (o = {}, t = {}) => ({ symbol: 'AA', exchange: 'NYSE', name: 'Muster', sector: 'Technology Services', sub_sector: 'Packaged Software', tv_data: { atrp: 2, close: 100, sma200: 90, price_52_week_high: 110, ...t }, ...o });
const r = (score, sub, proxy = false) => ({ score, sub, proxy });
assert.equal(reject(c(), r(67, 67), ctx), null);
assert.equal(reject(c(), r(79, 66), ctx), 'Werte zu schwach'); assert.equal(reject(c(), r(80, 21), ctx), null); assert.equal(reject(c(), r(99, 20), ctx), 'Werte zu schwach');
assert.equal(reject(c(), r(20, 99), ctx), 'Werte zu schwach'); assert.equal(reject(c(), r(85, null), ctx), null); assert.equal(reject(c(), r(70, null), ctx), 'Werte zu schwach');
assert.equal(reject(c(), r(99, 99, true), ctx), 'ohne echte Werte');
assert.equal(reject(c(), r(null, 99), ctx), 'ohne echte Werte');
assert.equal(reject(c({ _stale: true }), r(99, 99), ctx), 'keine Daten');
assert.equal(reject(c({ sub_sector: 'Oil Refining/Marketing' }), r(99, 99), ctx), 'Sperrliste');
assert.equal(reject(c({}, { close: 60 }), r(99, 99), ctx), 'fallendes Messer');
assert.equal(reject(c({}, { atrp: 0.2 }), r(99, 99), ctx), 'Kurs steht fast');
assert.deepEqual(rank([{ c: c(), r: r(99, 40) }, { c: c(), r: r(99, 67) }, { c: c(), r: r(70, 70) }]).map((x) => x.r.score), [70, 99, 99]);
assert(graveDue([], Date.parse('2027-01-03'))); assert(graveDue([{ at: '2027-01-03T06:00:00Z', grave: null }], Date.parse('2027-01-10')));
assert(!graveDue([{ at: '2027-01-03T06:00:00Z', grave: {} }], Date.parse('2027-01-31T12:00Z'))); assert(graveDue([{ at: '2027-01-31T22:00:00Z', grave: {} }], Date.parse('2027-02-07')));
const v = revive('ASML:EURONEXT', { isin: 'NL0010273215', name: 'ASML' }, { id: 'x', now: 'n' });
assert.equal(v.yahoo_symbol, 'ASML.AS'); assert.equal(v.exchange, 'EURONEXT');
assert.equal(revive('SAP:XETR', {}, { id: 'x', now: 'n' }).yahoo_symbol, 'SAP.DE'); assert.equal(revive('BRK.B:NYSE', {}, { id: 'x', now: 'n' }).yahoo_symbol, 'BRK-B');
assert.deepEqual(graveList({ items: { 'A:NYSE': { at: '2027-01-01' }, 'B:NYSE': { at: '2027-01-02' } } }).map((x) => x.symbol), ['B', 'A']); assert.deepEqual(graveList(null), []);
// Protokollzeilen der App
const log = restoreChanges([{ at: '2027-01-03T06:00:00Z', trash: { back: [{ symbol: 'VAD', score: 41, sub: 3, surge: { pct: 70.1, label: 'Woche' }, was: { score: 43, sub: 3 } }] }, grave: { back: [{ symbol: 'AA', score: 70, sub: 80, surge: null, was: { score: 40, sub: null } }] } }]);
assert.equal(log.length, 2); assert.match(log[0].why, /\+70,1 % in der Woche · vorher 43 · 3/); assert.match(log[1].why, /Score und Substanz stark · vorher 40 · –/); assert.equal(log[1].way, 'Friedhof → Inbox');
// Kurssprung, unabhängig von Score und Messer
assert.deepEqual(surge(c({}, { perf_w: 15, close: 50 }), 'trash', ctx), { pct: 15, label: 'Woche' }); assert.equal(surge(c({}, { perf_w: 14.9, perf_1m: 80 }), 'trash', ctx), null);
assert.deepEqual(surge(c({}, { perf_1m: 30 }), 'grave', ctx), { pct: 30, label: 'Monat' }); assert.equal(surge(c({}, { perf_1m: 29, perf_w: 29 }), 'grave', ctx), null);
assert.equal(surge(c({ sub_sector: 'Oil Refining/Marketing' }, { perf_w: 40 }), 'trash', ctx), null); assert.equal(surge(c({ _stale: true }, { perf_w: 40 }), 'trash', ctx), null);
console.log('ok');
