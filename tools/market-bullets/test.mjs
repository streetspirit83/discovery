/** Prüft Marktüberblick und Themen-Screening mit festen Eingaben: node tools/market-bullets/test.mjs */
import assert from 'node:assert/strict';
import { marketBullets, plainCap, plainReason } from '../../ui/lib/market-bullets.js';
import { newThemes, regionThemes, allThemes, validateThemes, customThemes, weeklyThemeCheck, KNOWN } from '../../ui/lib/news-themes.js';
const H = 36e5, now = Date.parse('2026-12-28T09:00:00Z');
const it = (title, h, source = 'Reuters', lang = 'de') => ({ title, at: now - h * H, source, lang, url: null });
const NOUNS = ['Pharmawerte', 'Bauwerte', 'Versicherer', 'Autobauer', 'Reedereien', 'Fluglinien', 'Brauereien', 'Molkereien', 'Werften', 'Verlage'];
const base = Array.from({ length: 80 }, (_, i) => it(`Dax ${NOUNS[i % 10]} ${i} ${['steigen', 'fallen', 'pendeln', 'zögern'][i % 4]} ${NOUNS[(i * 7 + 3) % 10]} ${i * 3}`, 30 + i * 4, i % 2 ? 'Reuters' : 'dpa-AFX'));
const strike = [it('Wall Street gibt nach - Hafenstreik legt Containerverkehr lahm', 2), it('Hafenstreik belastet Dax und Exporteure', 4, 'dpa-AFX'), it('Nikkei schwächer, Sorge wegen Hafenstreik in Kalifornien', 6)];
// Neues Thema: drei Geschichten aus zwei Quellen, vorher nie
assert.equal(newThemes([...base, ...strike], now)[0]?.label, 'Hafenstreik');
// eine Quelle oder nur zwei Geschichten reichen nicht
assert.equal(newThemes([...base, ...strike.map((x) => ({ ...x, source: 'Reuters' }))], now).length, 0);
assert.equal(newThemes([...base, ...strike.slice(0, 2)], now).length, 0);
// dieselbe Geschichte dreimal zählt einmal
assert.equal(newThemes([...base, ...[1, 2, 3].map((h) => it('Hafenstreik belastet Dax und Exporteure', h, h % 2 ? 'Reuters' : 'dpa-AFX'))], now).length, 0);
// schon länger im Gespräch = nicht neu
assert.equal(newThemes([...base, ...strike, ...Array.from({ length: 12 }, (_, i) => it(`Hafenstreik Tag ${i} ${NOUNS[i % 10]} warten ${i * 11}`, 40 + i * 20))], now).length, 0);
// zu kurze Vergleichsstrecke = keine Aussage
assert.equal(newThemes(strike, now).length, 0);
// bekanntes Thema je Region
const chips = [it('Wall Street gibt nach, neue Beschränkungen für Chip-Exporte', 3), it('Nasdaq schwach - US-Exportgesetz trifft Chiphersteller', 5, 'dpa-AFX')];
assert.equal(regionThemes(chips, now).us[0].key, 'chips'); assert.equal(regionThemes(chips, now).eu.length, 0);
assert.equal(regionThemes(chips.slice(0, 1), now).us.length, 0);

const q = (change, day, hi = 1, m1 = 1) => ({ close: 100, change, day, open: false, hi52: 100 / hi, m1 });
const T = (regime, dist, turn = null) => ({ regime, dist, turn, light: 'side' });
const d = { q: { SPX: q(0.7, '2026-12-24', 0.95), NDX: q(0.5, '2026-12-24', 0.9), SXXP: q(0.2, '2026-12-28', 0.99), NI225: q(-0.5, '2026-12-28'), KOSPI: q(-2, '2026-12-28'), HSI: q(-1.5, '2026-12-28'), ES: q(-0.5, '2026-12-28'), NQ: q(-1.1, '2026-12-28') },
  trends: { SPX: T('bull', 0.5, 'down'), NDX: T('side', -1, 'down'), SXXP: T('bull', 4), NI225: T('side', -4), KOSPI: T('bear', -21), HSI: T('bear', -9) }, us: { adv: 78, dec: 22 }, above200: { us: 50, eu: 65 }, ...{ themes: regionThemes(chips, now), fresh: [] } };
d.us.vol = 90.3;
const [us, eu, asia] = marketBullets(d, { today: '2026-12-28', usPhase: 'pre' }).bullets;
assert.equal(us.head, 'Erholung, heute Gegenwind'); assert.deepEqual(us.themes, ['US-Exportregeln für Chips']);
assert.match(us.tech.join(' · '), /Nasdaq \+0,5 % \(24\.12\.\) · Futures heute: S&P −0,5 %, Nasdaq −1,1 % · 78 % der Aktien im Plus · Volumen 90 % aufwärts/);
assert.match(eu.tech.join(' · '), /Abstand Jahreshoch: STOXX 600 −1 % · über 200-Tage-Schnitt/); assert.equal(eu.breadth.state, 'conv'); assert.equal(us.breadth.state, 'mixed'); assert.equal(asia.breadth, null); assert.equal(asia.phase.quota, 0); assert.equal(eu.phase.quota, 40); assert.deepEqual(eu.themes, []);
assert.match(asia.tech.join(' · '), /alle unter 200-Tage-Schnitt \(KOSPI −21,0 %\)/);
const nu = marketBullets({ ...d, fresh: newThemes([...base, ...strike], now) }, { today: '2026-12-28' }).bullets; assert.ok(nu.every((x) => x.themes.includes('Hafenstreik')));
// Sammelthema neben einem genaueren nur mit eigenen Meldungen
assert.deepEqual(regionThemes(chips, now).us.map((x) => x.key), ['chips']);
assert.deepEqual(regionThemes([...chips, it('Nasdaq im Minus wegen KI-Sorgen', 2), it('Wall Street schwächer, Nvidia verliert', 6)], now).us.map((x) => x.key).sort(), ['ai', 'chips']);
// Lücken: nur der jeweilige Teil fehlt, nie „undefined“ oder „NaN“
for (const x of [{ q: { DAX: q(1, '2026-12-23') } }, { q: d.q }, { ...d, themes: undefined, us: null, above200: null }, { q: {} }]) for (const b of marketBullets(x, { today: '2026-12-28' }).bullets) assert.doesNotMatch(`${b.head} ${b.themes} ${b.tech}`, /undefined|NaN|null/);
assert.match(plainReason('+ Volumen: 90,3 % der volumengewichteten Bewegung nach oben'), /90,3 % aufwärts \(stark/);
for (const c of ['Deckel: VIX über 30', 'S&P 500 und Nasdaq 100 unter SMA200', 'nur 35,2 % der US-Aktien über SMA200', 'Daten unvollständig (80 von 100 Punkten)']) assert.doesNotMatch(plainCap(c), /Deckel|SMA200/);
assert.equal(plainReason('+ Trend: gut'), '+ Trend: gut');
// gepflegte Liste: Prüfung, Wirkung, Vorrang
const own = { key: 'hafenstreik', label: 'Hafenstreik', words: ['hafenstreik', 'port + strike'], since: '2026-12-28', why: 'Test', examples: ['Hafenstreik belastet Dax'] };
assert.deepEqual(validateThemes([own]), []); assert.deepEqual(validateThemes(undefined), []);
for (const bad of [{ ...own, key: 'chips' }, { ...own, words: ['ki'] }, { ...own, examples: ['Dax steigt'] }, { ...own, words: [] }, { ...own, label: '' }]) assert.ok(validateThemes([bad]).length, JSON.stringify(bad));
assert.ok(validateThemes([own, own]).length); assert.equal(allThemes([]).length, KNOWN.length);
assert.equal(newThemes([...base, ...strike], now, allThemes([own])).length, 0);
assert.equal(regionThemes([...strike, it('Dax leidet unter Hafenstreik', 3)], now, allThemes([own])).eu[0].label, 'Hafenstreik');
assert.ok(allThemes([own])[0].re.test('US port workers strike') && !allThemes([own])[0].re.test('Airport opens'));
assert.equal(customThemes([{ kind: 'hypo', day: '2026-12-20', news_themes: [own] }, { kind: 'hypo', day: '2026-12-27' }]).length, 1);
assert.equal(customThemes([{ kind: 'hypo', day: '2026-12-20', news_themes: [own] }, { kind: 'hypo', day: '2026-12-27', news_themes: [] }]).length, 0);
const wc = weeklyThemeCheck([...base, ...strike], [], now); assert.equal(wc.candidates[0].label, 'Hafenstreik');
console.log('ok');

// Gleiches Land in beiden Sprachen und Schreibweisen = ein Thema mit deutschem Namen, auch aus gespeicherten Ständen
{
  const { mergeThemes } = await import('../../ui/lib/news-themes.js');
  const t = (lang, words, at) => ({ lang, words, label: words.join(' · '), stem: words[0].toLowerCase(), n: 3, ratio: 5, sources: [lang], since: at, titles: [{ title: `${words[0]} ${lang}`, at, source: lang }] });
  const m = mergeThemes([t('en', ['Cuba'], 1), t('de', ['Kuba'], 2), t('en', ['cuba strikes'], 3), t('en', ['Oracle'], 4)]);
  assert.deepEqual(m.map((x) => x.label), ['Kuba', 'Oracle']); assert.equal(m[0].n, 9); assert.equal(m[0].titles.length, 3);
  assert.deepEqual(mergeThemes(m).map((x) => x.label), ['Kuba', 'Oracle']);
  assert.equal(mergeThemes([t('en', ['Turkey'], 1)])[0].label, 'Türkei');
}
console.log('ok (Länder)');
