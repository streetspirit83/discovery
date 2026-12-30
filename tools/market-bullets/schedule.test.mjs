/** Prüft Zeitplan der Regionen, Gretas Regionentexte und die Fettung neuer Themen: node tools/market-bullets/schedule.test.mjs */
import assert from 'node:assert/strict';
import { regionPlan, indexOpen } from '../../ui/lib/market-schedule.js';
import { marketStatus } from '../../ui/lib/market-open.js';
import { validateRegions, pruneNew, regionNotes, boldParts, tradingDaysBack } from '../../ui/lib/region-notes.js';
import { digestNews, marketBullets, newWindow } from '../../ui/lib/market-bullets.js';
const plan = (iso) => { const p = regionPlan(new Date(iso)); return `${p.order.join()}|${p.strip.join()}`; };
// Winterzeit, gewöhnlicher Dienstag
assert.equal(plan('2026-12-15T02:00+01:00'), 'asia,eu,us|NI225,KOSPI,HSI');
assert.equal(plan('2026-12-15T08:59+01:00'), 'asia,eu,us|NI225,KOSPI,HSI');
assert.equal(plan('2026-12-15T09:00+01:00'), 'eu,us,asia|DAX,SX5E,ES,NQ');
assert.equal(plan('2026-12-15T15:30+01:00'), 'us,eu,asia|SPX,NDX,DAX,SX5E');
assert.equal(plan('2026-12-15T17:30+01:00'), 'us,eu,asia|SPX,NDX');
assert.equal(plan('2026-12-15T22:00+01:00'), 'asia,us,eu|SPX,NDX,ES,NQ');
assert.equal(plan('2026-12-19T12:00+01:00'), 'asia,us,eu|SPX,NDX,ES,NQ');   // Samstag
// Sommerzeit: Hongkong bis 10:00, Europa hat ab 9:00 Vorrang; Umstellung USA vor Europa: Eröffnung 14:30
assert.equal(plan('2026-07-14T01:30+02:00'), 'asia,us,eu|SPX,NDX,ES,NQ'); assert.equal(plan('2026-07-14T02:00+02:00'), 'asia,eu,us|NI225,KOSPI,HSI');
assert.equal(plan('2026-07-14T09:00+02:00'), 'eu,us,asia|DAX,SX5E,ES,NQ'); assert.equal(plan('2027-03-16T14:30+01:00'), 'us,eu,asia|SPX,NDX,DAX,SX5E');
// Jahresschluss: Xetra am 30.12. bis 14:00, am 31.12. zu; 2023 war der 29.12. der letzte Handelstag
assert.equal(plan('2026-12-30T13:59+01:00'), 'eu,us,asia|DAX,SX5E,ES,NQ'); assert.equal(plan('2026-12-30T14:00+01:00'), 'us,eu,asia|DAX,SX5E,ES,NQ');
assert.equal(plan('2026-12-31T10:00+01:00'), 'us,eu,asia|SPX,NDX,ES,NQ'); assert.equal(plan('2026-12-31T16:00+01:00'), 'us,eu,asia|SPX,NDX');
assert.equal(marketStatus(new Date('2023-12-29T15:00+01:00')).regions[1].state, 'Schluss'); assert.equal(marketStatus(new Date('2026-12-29T15:00+01:00')).regions[1].state, 'offen');
// Nikkei schließt vor dem Hang Seng; Kurs vom Vortag = Feiertag
const at = new Date('2026-12-15T08:00+01:00'), row = (day, open = true) => ({ day, open });
assert.ok(indexOpen('HSI', row('2026-12-15'), at)); assert.ok(!indexOpen('NI225', row('2026-12-15'), at)); assert.ok(!indexOpen('HSI', row('2026-12-14'), at)); assert.ok(indexOpen('ES', row(null), at));

// Gretas Texte
assert.equal(tradingDaysBack('2026-12-28', 1), '2026-12-24'); assert.equal(tradingDaysBack('2026-12-28', 2), '2026-12-23');
const r = { key: 'us', lage: 'Breite Gewinne.', trend: 'Hafenstreik belastet Reeder.', folge: 'Logistik betroffen.', neu: [{ term: 'Hafenstreik', since: '2026-12-29' }] };
assert.deepEqual(validateRegions([r], '2026-12-30'), []); assert.deepEqual(validateRegions(undefined, '2026-12-30'), []);
for (const bad of [{ ...r, key: 'uk' }, { ...r, lage: '' }, { ...r, trend: 'x'.repeat(221) }, { ...r, neu: [{ term: 'Zölle', since: '2026-12-29' }] }, { ...r, neu: [{ term: 'Hafenstreik', since: '2026-12-22' }] }]) assert.ok(validateRegions([bad], '2026-12-30').length, JSON.stringify(bad));
assert.ok(validateRegions([r, r], '2026-12-30').length);
const e = structuredClone({ kind: 'daily', day: '2026-12-30', regions: [r] });
assert.deepEqual(pruneNew(e, [{ kind: 'daily', day: '2026-12-29', regions: [r] }]), []);   // Tag der ersten Meldung selbst zählt nicht
assert.deepEqual(pruneNew(e, [{ day: '2026-12-23', regions: [{ key: 'eu', lage: 'Hafenstreik droht.' }] }]), ['Hafenstreik']); assert.equal(e.regions[0].neu.length, 0);
assert.equal(regionNotes({ day: '2026-12-30', regions: [r] }, '2026-12-30').us.lines.length, 3); assert.deepEqual(regionNotes({ day: '2026-12-29', regions: [r] }, '2026-12-30'), {});
assert.deepEqual(boldParts(r.trend, ['Hafenstreik']), [{ t: 'Hafenstreik', b: true }, { t: ' belastet Reeder.', b: false }]);

// Neu = zwei Handelstage lang fett, wenn es fünf Handelstage davor fehlte
const now = Date.parse('2026-12-30T09:00Z'), w = newWindow(now), H = 36e5;
assert.equal(new Date(w.from).toISOString().slice(0, 10), '2026-12-29'); assert.equal(new Date(w.base).toISOString().slice(0, 10), '2026-12-21');
const it = (title, h, source = 'Reuters') => ({ title, at: now - h * H, source, lang: 'de', url: null });
const N = ['Pharmawerte', 'Bauwerte', 'Versicherer', 'Autobauer', 'Reedereien', 'Fluglinien', 'Brauereien', 'Molkereien', 'Werften', 'Verlage'];
const base = Array.from({ length: 90 }, (_, i) => it(`Dax ${N[i % 10]} ${i} ${N[(i * 7 + 3) % 10]} ${i * 3}`, 34 + i * 3, i % 2 ? 'Reuters' : 'dpa-AFX'));
const strike = [it('Hafenstreik belastet Dax und Exporteure', 2), it('Hafenstreik: Dax-Reeder unter Druck in Hamburg', 4, 'dpa-AFX'), it('Frankfurt schwächer, Sorge wegen Hafenstreik in Kalifornien', 6)];
const oil = [it('Dax fällt, Ölpreis springt nach Angriff', 3), it('Frankfurt: Ölpreis bremst Autowerte', 5, 'dpa-AFX')];
const boldOf = (items) => marketBullets({ q: { DAX: { close: 1, change: 1, day: '2026-12-30' } }, ...digestNews(items, now) }, { today: '2026-12-30' }).bullets[0].bold;
assert.deepEqual(boldOf([...base, ...strike, ...oil]).sort(), ['Hafenstreik', 'Ölpreis']);
assert.deepEqual(boldOf([...base, ...strike, ...oil, it('Dax: Ölpreis zieht an', 100), it('Ölpreis drückt Frankfurt erneut ins Minus', 130)]), ['Hafenstreik']);   // Öl war schon Thema
assert.deepEqual(boldOf([...base.filter((x) => now - x.at < 120 * H), ...oil]), []);   // Feeds reichen nicht weit genug zurück
// News-Liste nach Zeitplan
const { newsRegions, newsBySchedule, NEWS_FEEDS } = await import('../../ui/lib/market-schedule.js');
assert.deepEqual(newsRegions(new Date('2026-12-15T08:00+01:00')), ['asia', 'eu']); assert.deepEqual(newsRegions(new Date('2026-12-15T12:00+01:00')), ['eu', 'us']); assert.ok(NEWS_FEEDS.asia.length === 4);
const nw = (p, k, h0 = 1) => Array.from({ length: k }, (_, i) => ({ title: `${p}${i}`, date: new Date(now - (h0 + i) * H).toISOString() })), names = (l) => l.map((x) => x.title).join();
assert.equal(names(newsBySchedule({ asia: nw('a', 9, 5), eu: nw('e', 9) }, ['asia', 'eu'], now)), 'a0,a1,a2,a3,a4,e0,e1,e2');
assert.equal(names(newsBySchedule({ asia: nw('a', 2), eu: nw('e', 9) }, ['asia', 'eu'], now)), 'a0,a1,e0,e1,e2,e3,e4,e5');
assert.equal(names(newsBySchedule({ asia: nw('a', 9) }, ['asia', 'eu'], now)), 'a0,a1,a2,a3,a4,a5,a6,a7');
assert.equal(newsBySchedule({ asia: [...nw('a', 1), ...nw('a', 1, 3)], eu: nw('x', 2, 90) }, ['asia', 'eu'], now).length, 1);
console.log('ok (Zeitplan, Regionentexte, neue Themen)');
