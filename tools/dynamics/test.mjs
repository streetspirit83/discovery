import assert from 'node:assert/strict';
import { packStand, posIn, addStand, windowsOf, midStand, flowOf, trendsOf, stageOf, dayOf } from '../../ui/lib/dyn-stands.js';
const P = (o) => Object.entries(o).map(([key, [x, rel]]) => ({ id: key, key, x, rel }));
const many = (f) => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`T${i}:XETR`, f(i)]));
assert.deepEqual([stageOf(0.6, 2), stageOf(0.6, 1), stageOf(0, 9), stageOf(-0.3, 1), stageOf(-0.6, 2)], [0, 1, 2, 3, 4]);
const a = packStand(P(many((i) => [i / 10, 1])), '2026-12-22T21:30:00Z'), b = packStand(P(many((i) => [-i / 10, 1])), '2026-12-23T13:45:00Z'), c = packStand(P(many((i) => [i / 20, 2])), '2026-12-23T16:17:00Z');
assert.deepEqual(posIn(a, 'T3:XETR'), { x: 0.3, rel: 1 }); assert.equal(posIn(a, 'X'), null);
let s = addStand(addStand(addStand([], a), b), c);
assert.equal(s.length, 3); assert.equal(s[0], c);
assert.equal(addStand(s, { ...c, at: '2026-12-23T19:00:00Z' }).length, 3, 'unverändert = kein neuer Stand');
assert.equal(addStand(s, packStand(P(many(() => [0.9, 1])), '2026-12-23T16:20:00Z')).length, 3, 'binnen 10 min ersetzt');
const now = Date.parse('2026-12-23T18:00:00Z');
assert.deepEqual(windowsOf(s, now).map((w) => w.label), ['Seit 17:17', 'Seit 14:45', 'Seit Di 22:30']);
assert.equal(midStand(s, a, now), b);
for (let d = 1; d <= 20; d++) for (let h = 9; h < 20; h++) s = addStand(s, packStand(P(many((i) => [(i + d * h) % 7 / 10, 1])), `2027-01-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00Z`));
assert.ok(s.length <= 8 + 8 + 5, `gekürzt: ${s.length}`); assert.equal(new Set(s.map((x) => dayOf(x.at))).size, 7);
const f = flowOf(P(many((i) => [i / 20, 2])), [a, b]);
assert.equal(f.n, 10); assert.equal(f.cols.length, 3); for (const col of f.cols) assert.equal(col.flat().length, 10); for (const l of f.links) assert.equal(l.reduce((n, x) => n + x.ids.length, 0), 10);
const T = (id, x, rel, sub, focus = []) => ({ id, key: id, x, rel, sector: 'Tech', sub, focus });
const pts = [T('a', 0.5, 2, 'Soft'), T('b', 0.4, 1.5, 'Soft'), T('c', 0.3, 1.4, 'Soft'), T('d', -0.2, 1.3, 'Chips'), T('e', -0.3, 1.3, 'Chips'), T('f', -0.2, 1.3, 'Chips'), T('g', 0.5, 2, 'Solo')];
const prev = packStand([['a', 0], ['b', 0.1], ['c', 0], ['d', 0.5], ['e', 0.5], ['f', 0.4]].map(([key, x]) => ({ key, x, rel: 1.5 })));
assert.deepEqual(trendsOf(pts, prev).map((t) => [t.label, t.dir, t.status]), [['Soft', 1, 'neu'], ['Chips', -1, 'dreht']]);
assert.deepEqual(trendsOf(pts).map((t) => [t.label, t.status]), [['Soft', null]]);
const th = [{ key: 'cy', label: 'Cyber' }]; assert.equal(trendsOf(pts.map((p) => (p.sub === 'Soft' ? { ...p, focus: th } : p))).length, 1, 'gleiche Titel zählen einmal');
console.log('ok');
import { hasChange, currentOnly, slotOf, slotDone } from '../../ui/lib/dyn-stands.js';
import { dynFromRow, preMarketDay } from '../../ui/lib/live-dynamics.js';
import { groupRows, sectorRowOf, THEME_FIELDS } from '../../ui/lib/dyn-groups.js';
import { FOCUS_THEMES } from '../../ui/lib/business-focus.js';
import { berlinHour } from '../../netlify-backend/netlify/functions/dynamics-cron.js';
{
  const st = packStand([{ key: 'A', x: 1, rel: 1, chg: -2.34 }, { key: 'B', x: 0.1, rel: 1 }], '2026-12-28T14:00:00Z', 'auto', { slot: '15' });
  assert.deepEqual(posIn(st, 'A'), { x: 1, rel: 1, chg: -2.34 }); assert.equal(hasChange(st), true); assert.equal(hasChange(a), false);
  // Fenster in Winter- und Sommerzeit, dazu der Netlify-Takt
  assert.deepEqual(['2026-12-28T13:00Z', '2026-12-28T14:00Z', '2026-12-28T18:59Z', '2026-12-28T19:00Z', '2026-07-06T13:00Z', '2026-07-06T18:00Z'].map((d) => slotOf(new Date(d))), [null, '15', '15', '20', '15', '20']);
  const fires = (d) => [13, 14, 18, 19].map((h) => berlinHour(new Date(`${d}T${h}:00:00Z`))).filter((h) => h === 15 || h === 20);
  for (const d of ['2026-12-28', '2026-07-06', '2027-03-26', '2027-03-29', '2026-10-23', '2026-10-26']) assert.deepEqual(fires(d), [15, 20], d);
  assert.equal(slotDone([st], '15', new Date('2026-12-28T17:00Z')), true); assert.equal(slotDone([st], '20', new Date('2026-12-28T19:05Z')), false); assert.equal(slotDone([st], '15', new Date('2026-12-29T14:05Z')), false);
  // Börse zu: fällt weg
  const c = currentOnly([{ day: '2026-12-24' }, { day: '2026-12-23' }, { day: '2026-12-24', pre: true }]);
  assert.deepEqual([c.day, c.points.length, c.closed, c.pre], ['2026-12-24', 2, 1, 1]);
  // US-Vorbörse um 15 Uhr Berlin statt der Vortagesbewegung, nur mit Kurs von heute
  assert.equal(preMarketDay(new Date('2026-12-28T14:00Z')), '2026-12-28'); assert.equal(preMarketDay(new Date('2026-12-28T14:31Z')), null); assert.equal(preMarketDay(new Date('2026-12-26T14:00Z')), null);
  const T0 = Date.parse('2026-12-24T00:00Z') / 1e3, row = [100, 5, 99, 2, 1.4, T0, -1, Date.parse('2026-12-28T09:00Z') / 1e3];
  const p = dynFromRow(row, 1, 0.5, { preDay: '2026-12-28', medPre: 0 });
  assert.deepEqual([p.chg, p.x, p.vol, p.day, p.change, p.rel], [-1, -0.5, 1, '2026-12-28', 5, 1.4]);
  const q = dynFromRow([...row.slice(0, 7), T0 + 32400], 1, 0.5, { preDay: '2026-12-28', medPre: 0 });
  assert.deepEqual([q.chg, q.pre, q.day], [5, false, '2026-12-24']);
  // Gruppen
  const keys = new Set(FOCUS_THEMES.map((t) => t.key));
  for (const f of THEME_FIELDS) for (const k of f.themes) assert.ok(keys.has(k), `Thema ${k} fehlt im Katalog`);
  assert.equal(sectorRowOf({ sector: 'Electronic Technology', sub: 'Aerospace & Defense' }).key, 'defense'); assert.equal(sectorRowOf({ sector: 'Miscellaneous' }), null);
  const mk = (i, sub, chg, x = chg / 2) => ({ key: `k${i}`, sector: 'Technology Services', sub, chg, x, focus: [{ key: 'saas', label: 'S' }, { key: 'crm', label: 'C' }] });
  const ps = [...Array.from({ length: 6 }, (_, i) => mk(i, 'Packaged Software', 1)), mk(7, 'Internet Software/Services', 9), mk(8, 'Data Processing Services', -4)];
  const [r] = groupRows(ps, 'sector', (v) => v.chg - 1);
  assert.equal(r.n, 8); assert.equal(r.avg, 11 / 8); assert.equal(r.prev, r.avg - 1); assert.deepEqual(r.kids.map((k) => [k.label, k.n]), [['Standardsoftware', 6], ['Übrige', 2]]);
  assert.deepEqual([r.low.map((v) => v.key), r.high.map((v) => v.key)], [['k8'], ['k7']]);
  const [t] = groupRows(ps, 'theme'); assert.deepEqual([t.key, t.n, t.kids.length], ['f-soft', 8, 0]);
  console.log('ok: Zeiten, Vorbörse, Gruppen');
}

// LS-Kurse der Tagesbewegung (28.12.2026)
import { loadOrder, readQuote, withPosition, isStale, nextMemory, beforeOf, fetchQuotes, LSD } from '../../ui/lib/ls-dynamics.js';
import lsQuotes, { quoteOf } from '../../netlify-backend/netlify/functions/ls-quotes.js';
{
  const L = ['a1', 'a2', 'a3', 'b1', 'c1', 'c2'].map((k) => ({ k }));
  assert.deepEqual(loadOrder(L, (p) => p.k[0], (p) => -Number(p.k[1])).map((p) => p.k), ['a1', 'b1', 'c1', 'a2', 'c2', 'a3']);
  const ts = Date.UTC(2026, 11, 28, 7, 31);
  assert.deepEqual(quoteOf({ info: { plotlines: [{ id: 'previousDay', value: 100 }] }, series: { intraday: { data: [[1, 99], [ts, 102], [ts + 1, null]] } } }), [102, 100, ts]);
  assert.equal(quoteOf({ series: { intraday: { data: [] } } }), null);
  assert.equal(readQuote([102, 100, ts, 7]).day, '2026-12-28'); assert.ok(Math.abs(readQuote([102, 100, ts, 7]).chg - 2) < 1e-9); assert.equal(readQuote([102, null, ts]), null);
  const w = withPosition([...Array.from({ length: 10 }, (_, i) => ({ key: `u${i}`, ex: 'NYSE', chg: 2, atrp: 2, day: '2026-12-28' })), { key: 'x', ex: 'NYSE', chg: 6, atrp: 2, day: '2026-12-28' }, { key: 'alt', ex: 'XETR', chg: 9, day: '2026-12-23' }]);
  assert.equal(w.old, 1); assert.equal(w.points.at(-1).x, 2);
  const B = (s) => Date.parse(`${s}+01:00`);
  assert.equal(isStale(B('2026-12-28T10:00'), B('2026-12-28T10:10')), false); assert.equal(isStale(B('2026-12-28T10:00'), B('2026-12-28T10:20')), true);
  assert.equal(isStale(B('2027-01-01T23:30'), B('2027-01-03T12:00')), false, 'Wochenende'); assert.equal(isStale(B('2027-01-01T22:00'), B('2027-01-02T12:00')), true);
  let m = { cur: null, was: [] };
  for (let i = 0; i < 12; i++) m = nextMemory(m, { at: B('2026-12-28T10:00') + i * 15 * 60e3, day: '2026-12-28', t: {} });
  const b = beforeOf(m, m.cur.at, '2026-12-28'); assert.ok(b && m.cur.at - b.at >= LSD.gapMs && m.cur.at - b.at <= 105 * 60e3, 'Vergleich 45–105 min'); assert.ok(m.was.length <= 4);
  assert.equal(nextMemory(m, { at: B('2026-12-29T10:00'), day: '2026-12-29', t: {} }).was.length, 0);
  process.env.DISCOVERY_SECRET = 's'; const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => (String(u).startsWith('https://www.ls-tc.de/') ? new Response(JSON.stringify(String(u).includes('search') ? [{ isin: 'US67066G1040', instrumentId: 5 }] : String(u).includes('Id=9&') ? {} : { info: { plotlines: [{ id: 'previousDay', value: 50 }] }, series: { intraday: { data: [[ts, 51]] } } })) : lsQuotes(new Request(u, o)));
  const call = (items, secret = 's') => lsQuotes(new Request('http://x/', { method: 'POST', headers: { 'x-discovery-secret': secret }, body: JSON.stringify({ items }) }));
  assert.equal((await call(['1'], 'nein')).status, 401); assert.equal((await call(['../böse'])).status, 400);
  assert.deepEqual(await (await call(['1', 'US67066G1040', '9'])).json(), { ok: true, q: { 1: [51, 50, ts, 1], US67066G1040: [51, 50, ts, 5] }, miss: ['9'] });
  const seen = []; await fetchQuotes({ backendUrl: 'http://x', secret: 's' }, Array.from({ length: 100 }, (_, i) => ({ key: `k${i}`, ls: 100 + i })), (mp) => seen.push(mp.size)); assert.deepEqual(seen.sort((p, q) => p - q), [4, 48, 48]);
  await assert.rejects(fetchQuotes({ backendUrl: 'http://x', secret: 'falsch' }, [{ key: 'a', ls: 1 }], () => {}), /Unauthorized/);
  globalThis.fetch = real; console.log('ok (LS)');
}
