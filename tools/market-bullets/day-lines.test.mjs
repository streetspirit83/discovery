// Test: node tools/market-bullets/day-lines.test.mjs
import assert from 'node:assert/strict';
import { dayLines, lineText, regionOf, slotOf } from '../../ui/lib/day-lines.js';
const T = (s) => Date.parse(`${s}:00+01:00`), it = (title, at, source = 'Reuters', lang = 'de') => ({ title, at: T(at), source, lang });
const news = [
  it('Wall Street schließt schwächer, da Zinssorgen belasten', '2026-12-28T22:15'),
  it('US-Aktien-Futures geben nach, da Zinssorgen belasten', '2026-12-29T12:00'),
  it('Wall Street dürfte fester eröffnen, da der Ölpreis fällt', '2026-12-29T14:40'),
  it('Wall Street: IonQ, Gemini', '2026-12-29T16:00'),
  it('S&P 500 flashes death cross', '2026-12-29T16:10', 'MarketWatch', 'en'),
];
// Schluss bleibt mit der ersten neuen Zeile stehen, danach gilt der neue Tag
assert.deepEqual(dayLines(news, T('2026-12-29T06:00')).us.map((l) => l.day), ['2026-12-28']);
assert.deepEqual(dayLines(news, T('2026-12-29T12:30')).us.map((l) => l.day), ['2026-12-28', '2026-12-29']);
assert.deepEqual(dayLines(news, T('2026-12-29T15:00')).us.map((l) => l.day), ['2026-12-29', '2026-12-29']);
// Englisch erst ab zwei Quellen
assert.ok(dayLines(news, T('2026-12-29T17:00')).us.every((l) => l.lang === 'de'));
const two = dayLines([...news, it("Dow, S&P 500 see 'death crosses'", '2026-12-29T16:20', 'CNBC TV18', 'en')], T('2026-12-29T17:00')).us;
assert.equal(two.filter((l) => l.lang === 'en').length, 1); assert.equal(two.find((l) => l.lang === 'en').n, 2);
// Wochenende: Freitag bleibt
assert.equal(dayLines([it('Dax schließt höher, Ölpreis stützt', '2026-12-18T17:50')], T('2026-12-20T12:00')).eu[0].day, '2026-12-18');
assert.equal(regionOf('Dax im Plus, Wall Street im Blick'), 'eu'); assert.equal(regionOf('IonQ, Gemini'), null);
assert.deepEqual(slotOf('us', T('2026-12-29T00:34')), { day: '2026-12-29', slot: 0 });
assert.equal(lineText('ROUNDUP/Aktien New York Schluss: KI- und Chip-Sorgen lasten auf Tech-Kursen'), 'Schluss: KI- und Chip-Sorgen lasten auf Tech-Kursen');
assert.equal(lineText('S&P 500 Futures Trade Mixed After Death Cross — PANW, POLA, DCGO in Focus'), 'S&P 500 Futures Trade Mixed After Death Cross');
assert.deepEqual(dayLines([], Date.now()), { us: [], eu: [], asia: [] });
console.log('ok');
