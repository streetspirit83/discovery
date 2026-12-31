// node tools/card-driver/test.mjs
import assert from 'node:assert/strict';
import { cardDriver, followText, ipoText } from '../../ui/lib/card-driver.js';
const now = Date.parse('2026-12-30T22:00:00Z'), tv = (d, w, m, x = {}) => ({ atrp: 3, change_1d: d, perf_w: w, perf_1m: m, bar_day: '2026-12-30', fetched_at: '2026-12-30T21:30:00Z', ...x });
const T = (symbol, t, x = {}) => ({ symbol, name: `${symbol} Werke`, exchange: 'NASDAQ', sub_sector: 'Semiconductors', tv_data: t, ...x });
const flat = Array.from({ length: 25 }, (_, i) => T(`F${i}`, tv(0.1, 0.2, 0.3), { sub_sector: 'Biotechnology' })), chips = [6, 5, 7, 4, 6].map((v, i) => T(`C${i}`, tv(0.2, v, v)));
const msg = (title, date = '2026-12-30T13:00:00Z', x = {}) => ({ title, date, ...x });
const c = T('ACME', tv(0.5, 9, 9)), run = (cand, items = [], pool = [...flat, ...chips]) => cardDriver(cand, { items, pool, now });
// 1. Firma vor Gruppe, nur wenn Ton und Zeitraum passen
assert.match(run(c, [msg('ACME wins record order from Navy')]).text, /^Auftrag oder Vertrag \(30\.12\.\)$/);
assert.equal(run(c, [msg('ACME shares fall after guidance cut')]).kind, 'group');
assert.equal(run(c, [msg('ACME wins record order from Navy', '2026-12-10T13:00:00Z')]).kind, 'group');
assert.equal(run(c, [msg('ACME wins order', '2026-12-30T21:40:00Z')]).kind, 'group');   // erst nach Börsenschluss
assert.match(run(T('ACME', tv(-8, -8, -8, { earnings_last_date: Date.parse('2026-12-29T21:10:00Z') / 1000 }))).text, /^Quartalszahlen/);
// 2. Gruppe
const g = run(c); assert.equal(g.kind, 'group'); assert.match(g.text, /Halbleiter: im Median \+6,0/); assert.match(g.move, /5 Tage \+9,0/); assert.match(g.brief, /^Halbleiter \+6,0.% · 5 T$/);
assert.equal(run(T('ACME', tv(0.5, -9, -9))), null);   // Gruppe läuft anders
// 3. Sonstige, sonst leer
assert.match(run(T('ACME', tv(0.1, 5, 5)), [], Array.from({ length: 25 }, (_, i) => T(`M${i}`, tv(0.1, 4, 4), { sub_sector: 'Steel' }))).text, /^Gesamtmarkt/);
assert.equal(run(T('ACME', tv(0.5, 1, 2))), null); assert.equal(run(c, [], []), null); assert.equal(cardDriver({}), null);
const corr = { r: 0.854, etf: { sym: 'XLK' } }; assert.equal(followText(corr), 'Folgt vor allem der Branche Technologie (Korr. 0,85)');
assert.equal(followText({ ...corr, r: 0.59 }), null); assert.equal(followText(null), null);
assert.equal(ipoText({ company_profile: { facts: { ipo_date: '1980-12-12' } } }), '12/1980'); assert.equal(ipoText({ tv_data: { ipo_offer_date: 1743120000 } }), '03/2025'); assert.equal(ipoText({}), null);
// Infozeilen der Karte: Platz im Mega-Cluster, Funkbalken, Quartal
import { clusterStats, corrBars, earningsIn } from '../../ui/lib/card-info.js';
const E = (x) => ({ ...x, sector: 'Electronic Technology' }), cl = clusterStats(E(T('ACME', tv(0, 0, 5.5))), chips.map(E));
assert.deepEqual([cl.label, cl.rank, cl.n, cl.dots.length], ['Tech & Comms', 4, 6, 5]); assert.ok(cl.own > 0 && cl.own < 1);
assert.equal(clusterStats(c, chips), null); assert.equal(clusterStats(E(c), []).rank, undefined);
assert.deepEqual([-0.2, 0.3, 0.6, 0.85, 0.9].map(corrBars), [1, 2, 3, 4, 5]); assert.equal(corrBars(null), null);
assert.equal(earningsIn(Date.parse('2027-02-03T21:00:00Z') / 1000, now).days, 35); assert.equal(earningsIn(Date.parse('2026-12-29T21:00:00Z') / 1000, now), null); assert.equal(earningsIn(null, now), null);
console.log('card-driver: ok');
