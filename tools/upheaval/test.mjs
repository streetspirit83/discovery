/* node tools/upheaval/test.mjs — Umbrüche (ui/lib/upheaval.js). */
import assert from 'node:assert/strict';
import { upheaval, cross200, UM } from '../../ui/lib/upheaval.js';
import { upheavalHtml, upheavalHits } from '../../ui/components/upheaval-panel.js';
const now = Date.parse('2026-12-29T14:00:00Z'), at = '2026-12-29T05:00:00Z';
const E = (id, w, o = {}) => ({ id, bucket: o.bucket ?? 'archive', cand: { id, symbol: id, name: `${id} <AG>`, exchange: o.ex ?? 'NYSE', sub_sector: o.sub ?? null, watch_flag: !!o.eye, first_discovered_at: o.first ?? '2026-06-01T00:00:00Z',
  tv_data: { perf_w: w, perf_1m: o.m ?? w, atrp: o.atrp ?? 3, fetched_at: o.at ?? at, ...o.tv } } });
const flat = Array.from({ length: 20 }, (_, i) => E(`F${i}`, i % 2 ? 0.2 : -0.2));
const chips = [-9, -8, -7, -6, 1].map((w, i) => E(`C${i}`, w, { sub: 'Semiconductors', eye: i === 0, bucket: i === 0 ? 'watch' : 'archive', m: 8 }));
const u = upheaval([...flat, ...chips, E('UP', 12, { tv: { volume: 300, average_volume_30d_calc: 100, change_1d: 8, earnings_last_date: now / 1000 - 86400 } }), E('WILD', 14, { atrp: 12 }), E('DEAL', 6, { atrp: 0.3 }),
  E('OLD', 40, { at: '2026-12-10T05:00:00Z' }), E('NEU', 1, { first: '2026-12-27T00:00:00Z', bucket: 'inbox' }), E('NUL', null), E('EXP', 30, { bucket: 'export' }), E('F0', 50)], now);
assert.deepEqual(u.up.map((p) => p.id), ['UP', 'WILD'], 'nach eigener Schwankung, ohne Übernahme, veraltet, Export, Dublette');
assert.deepEqual(u.up[0].why, ['Quartalszahlen', 'Volumen 3,0-fach', 'letzter Tag +8,0 %']);
assert.deepEqual(u.down.map((p) => p.id), ['C1', 'C2', 'C3'], 'Titel mit Auge fehlt');
assert.deepEqual(u.down[0].why, ['mit Halbleiter']);
assert.equal(u.groups.length, 1); assert.equal(u.groups[0].k, 4); assert.equal(u.groups[0].n, 5); assert.equal(u.groups[0].turned, true); assert.ok(u.groups[0].list.some((p) => p.eye));
assert.deepEqual(u.fresh.map((p) => p.id), ['NEU']); assert.equal(u.noData, 2);
assert.equal(cross200([['d', 1, 1, 1, 10, 11], ['c', 1, 1, 1, 10, 9]]), 1); assert.equal(cross200([['d', 1, 1, 1, 10, 9], ['c', 1, 1, 1, 10, 9]]), 0); assert.equal(cross200(null), 0);
const h = upheavalHtml(u); assert.ok(h.includes('&lt;AG&gt;') && !h.includes('<AG>') && h.includes('davor stark')); assert.equal(upheavalHits(u, 'titles').length, 5); assert.equal(upheavalHits(u, 'fresh')[0].id, 'NEU');
assert.equal(upheaval([], now).n, 0); upheavalHtml(upheaval([], now)); assert.ok(UM.per === 6);
console.log('upheaval: ok');
