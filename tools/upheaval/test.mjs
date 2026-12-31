/* node tools/upheaval/test.mjs — Umbrüche, Fassung 2 (ui/lib/upheaval.js, ui/components/upheaval-panel.js). */
import assert from 'node:assert/strict';
import { upheaval, SIGS, cross200, pathOf, pickNews, seatOf, KINDS } from '../../ui/lib/upheaval.js';
import { upheavalHtml, tileHits, loadNews } from '../../ui/components/upheaval-panel.js';
import { glossaryById } from '../../ui/lib/glossary.js';
const now = Date.parse('2026-12-29T14:00:00Z'), at = '2026-12-29T05:00:00Z', month = (b, w) => ((1 + b / 100) * (1 + w / 100) - 1) * 100;
const E = (id, w, o = {}) => ({ id, bucket: o.bucket ?? 'archive', cand: { id, symbol: id, name: `${id} <AG>`, exchange: o.ex ?? 'NYSE', sub_sector: o.sub ?? null, watch_flag: !!o.eye, first_discovered_at: o.first ?? '2026-06-01T00:00:00Z', biz: o.biz,
  tv_data: { perf_w: w, perf_1m: w == null ? null : month(o.b ?? 0, w), perf_3m: 5, atrp: o.atrp ?? 3, change_1d: 1, close: 10, sma200: 9, fetched_at: o.at ?? at, ...o.tv } } });
const flat = Array.from({ length: 20 }, (_, i) => E(`F${i}`, i % 2 ? 0.2 : -0.2));
const chips = [-9, -8, -7, -6, 1].map((w, i) => E(`C${i}`, w, { sub: 'Semiconductors', eye: i === 0, bucket: i === 0 ? 'watch' : 'archive', b: 8 }));
const u = upheaval([...flat, ...chips, E('TURN', 12, { b: -9, tv: { volume: 300, average_volume_30d_calc: 100, earnings_last_date: now / 1000 - 86400 } }), E('GO', 14, { b: 1 }), E('FALL', -9, { b: -4 }), E('DEAL', 6, { atrp: 0.3 }),
  E('OLD', 40, { at: '2026-12-10T05:00:00Z' }), E('NEU', 9, { b: 3, first: '2026-12-27T00:00:00Z', bucket: 'inbox', biz: { de: 'Schrauben & Muttern', cc: 'NO' } }), E('NUL', null), E('EXP', 30, { bucket: 'export' }), E('F0', 50)], now);
const ids = (k) => u.kinds[k].map((p) => p.id);
assert.deepEqual(ids('up'), ['TURN']); assert.deepEqual(ids('run'), ['GO', 'NEU']); assert.deepEqual(ids('tip'), ['C1', 'C2', 'C3'], 'Titel mit Auge fehlt'); assert.deepEqual(ids('down'), ['FALL']);
assert.equal(u.moving, 7); assert.equal(u.noData, 2); assert.deepEqual(u.fresh.map((p) => p.id), ['NEU']); assert.ok(Math.abs(u.kinds.up[0].before + 9) < 1e-9);
assert.deepEqual(u.kinds.up[0].why, ['Quartalszahlen am 28.12.', 'Volumen 3,0-fach']);
assert.equal(u.groups.length, 1); assert.equal(u.groups[0].k, 4); assert.equal(u.groups[0].n, 5);
assert.equal(cross200([['d', 1, 1, 1, 10, 11], ['c', 1, 1, 1, 10, 9]]), 1); assert.equal(cross200(null), 0);
assert.deepEqual(pathOf({ perf_w: 25, perf_3m: -100 }), [null, null, 80, null, 100]);
assert.equal(seatOf({ isin: 'US6701002056', biz: { cc: 'DK' } }), 'DK'); assert.equal(seatOf({ isin: 'DE0007164600' }), 'DE');
const c = { symbol: 'ABUS', name: 'Arbutus Biopharma Corp' }, N = (title, date) => ({ title, date, source_url: 'https://x.test/a?b=1&c=2' });
assert.match(pickNews([N('Weekly Recap: Arbutus rises', '2026-12-29'), N('Biotech stocks to watch', '2026-12-29'), N('Moderna wins court ruling against Arbutus >MRNA', '2026-12-29'), N('Arbutus raises guidance', '2026-12-01')], c, now).title, /^Moderna wins court ruling against Arbutus$/);
assert.equal(pickNews([N('REG - Form 8.3 - Arbutus', '2026-12-29')], c, now), null); assert.equal(pickNews(null, c), null);
const st = { state: '' }, h = upheavalHtml(u, st);
for (const k of [...KINDS, ...SIGS]) assert.ok(h.includes(`data-ut="kind:${k.key}"`)); assert.ok(h.includes('data-gl="form_triangle_asc"'));
assert.equal(tileHits(u, st, 'kind:tip').hits.length, 3); assert.equal(tileHits(u, st, 'group:0').hits.length, 5); assert.equal(tileHits(u, st, 'fresh').hits[0].id, 'NEU');
globalThis.localStorage ??= { getItem: () => null, setItem() {} }; let calls = 0; const m = new Map(), pts = u.kinds.tip; for (let i = 0; i < 2; i++) await loadNews(pts, m, async () => { calls++; throw new Error('aus'); }, () => {});
assert.equal(calls, 3, 'Fehler kostet nur die Meldung, kein zweiter Abruf'); upheavalHtml(upheaval([], now), st);
// Formationen: Titel ohne Auge, Kachel je Art, Stand filtert, jede Kachel hat einen Glossar-Eintrag
{
  const F = (key, state) => ({ formation: { v: 1, date: '2026-12-28', close: 10, best: { key, kind: key.split('_')[0], state, ago: 1 }, lines: [] } }), X = (id, o, f) => { const x = E(id, 0.1, o); Object.assign(x.cand, f); return x; };
  const v = upheaval([...flat, X('A', {}, F('wedge_up', 'down')), X('B', {}, F('wedge_up', 'forming')), X('C', { eye: true, bucket: 'watch' }, F('wedge_up', 'up'))], now);
  assert.deepEqual(tileHits(v, st, 'form:wedge_up').hits.map((x) => x.id), ['A', 'B']); assert.deepEqual(tileHits(v, { state: 'down' }, 'form:wedge_up').hits.map((x) => x.id), ['A']);
  for (const [, id] of upheavalHtml(v, st).matchAll(/data-gl="([^"]+)"/g)) assert.ok(glossaryById(id), id);
}
// Chartsignale: frisch, ohne Auge, auch ohne starke Bewegung; Titel stehen in der Übersicht nur einmal, das Zeichen SMA200 nicht doppelt
{
  const H = (a) => ({ sma_hist: Array.from({ length: 9 }, (_, i) => ['d', 1, 1, 1, 10, i <= a ? 11 : 9]) });
  const v = upheaval([...flat, E('SIG', 0.5, { tv: H(1) }), E('BOTH', 14, { tv: H(0) }), E('AUGE', 1, { eye: true, bucket: 'watch', tv: H(0) }), E('ALT', 1, { tv: H(6) })], now);
  assert.deepEqual(v.kinds.sigup.map((p) => p.id), ['BOTH', 'SIG']); assert.equal(v.kinds.sigdown.length, 0); assert.equal(v.moving, 1); assert.deepEqual(v.kinds.run[0].why, []);
  assert.equal(tileHits(v, st, 'kind:sigup').hits.length, 2);
}
console.log('upheaval: ok');
