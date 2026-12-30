/* node tools/trade-rules/test.mjs — Urteile, Einzelausweis des Marktumfelds und Risikoteil der Handelsregeln (Fassung 2). */
import assert from 'node:assert/strict';
import { tradeRule } from '../../ui/lib/trade-rules.js';
import { nodeFit } from '../../ui/lib/market-fit.js';
import { glossaryByKey, glossaryById } from '../../ui/lib/glossary.js';
import { RULES } from '../../ui/components/score-map.js';

const SUB = 'Electronic Technology\u0001Semiconductors';
export const market = (o = {}) => ({ region: 'US', label: 'USA', name: 'S&P 500', dist: 6, breadth: 58, weak: false, p3hi: 10, p3mid: 4, pwlo: -1,
  sectors: { 'Electronic Technology': [210, 55] }, subs: { [SUB]: [80, 62] }, ...o });
const hist = (step) => Array.from({ length: 21 }, (_, i) => { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), v = 100 * (1 - step) ** i; return [d, v, v, v, v, v]; });
/** Titel mit starkem Momentum, steigender SMA200 und schwacher Woche. */
export const title = (tv = {}, o = {}) => ({ symbol: 'TST', exchange: 'NASDAQ', sector: 'Electronic Technology', sub_sector: 'Semiconductors', asset_type: 'stock',
  company_profile: { description: 'Test Inc. designs semiconductors for artificial intelligence data centers. Its GPUs power AI infrastructure and data centers.' },
  tv_data: { close: 130, sma200: 100, price_52_week_high: 140, perf_y: 160, perf_6m: 70, perf_3m: 25, perf_1m: 5, perf_w: -3, perf_all: 900, atrp: 3, sma_hist: hist(0.002), ...tv }, ...o });
const of = (tv, m = market(), ctx, o) => tradeRule(title(tv, o), m, ctx);
const rate = (x) => x.rules.map((r) => r.rating);

const go = of();
assert.deepEqual([go.key, go.tone, go.title], ['go', 'pos', 'Einstieg günstig']);
assert.deepEqual(rate(go), ['unkritisch', 'bestätigt', 'günstig']);
assert.equal(go.rules.length, 3); assert.equal(go.risk.env.rating, 'Rückenwind'); assert.equal(go.risk.stop, 15); assert.ok(go.risk.size > 0); assert.equal(go.risk.over, false);

// Fehlende Bedingung wird benannt, mit Ziel und Istwert.
const early = of({ perf_w: 4 }); assert.equal(early.key, 'early'); assert.match(early.text, /höchstens −1,0 %, jetzt \+4,0 %/); assert.equal(early.rules[2].note, 'Kurzfristig noch zu stark');
const mid = of({ perf_3m: 2 }); assert.equal(mid.key, 'mid'); assert.match(mid.text, /\+4,0 % erreicht, jetzt \+2,0 %/); assert.equal(mid.rules[2].note, 'Mittelfristige Stärke fehlt');
const both = of({ perf_3m: 2, perf_w: 4 }); assert.equal(both.key, 'mid'); assert.equal(both.rules[2].note, 'Einstieg noch nicht günstig'); assert.match(both.text, /Auch offen: Woche/);
const mom = of({ perf_y: 6, perf_6m: 6 }); assert.equal(mom.key, 'mom'); assert.equal(mom.rules[2].rating, 'ungeeignet');
// Stufe „möglich“: 3M in der oberen Hälfte reicht, die Woche bleibt Pflicht; ohne `p3mid` (alter Stand) gilt nur „günstig“.
const maybe = of({ perf_3m: 6 }); assert.deepEqual([maybe.key, maybe.tone, maybe.rules[2].rating, maybe.rules[2].state], ['maybe', 'pos', 'möglich', 'near']); assert.match(maybe.text, /Stärke 3M ab \+10,0 %/);
assert.equal(of({ perf_3m: 6, perf_w: 4 }).key, 'early'); assert.equal(of({ perf_3m: 6 }, market({ p3mid: undefined })).key, 'mid');
let mm = null; for (let y = 6; y < 160 && !mm; y++) { const x = of({ perf_y: y, perf_6m: y / 2 }), v = parseInt(x.rules[2].conds[0].val, 10); if (v >= 67 && v < 80) mm = x; }
assert.equal(mm.key, 'maybe'); assert.match(mm.text, /Stärke 6–12M ab 80/);
// Schwach gegen die Region, aber kein Kursrückgang.
assert.match(of({ perf_w: 1 }, market({ pwlo: 2 })).text, /ohne Kursrückgang/);

// Die Branche sperrt nicht mehr (29.12.2026): Urteil und Farbe bleiben, der Satz nennt den Gegenwind.
const weakMarket = market({ subs: { [SUB]: [80, 27] } });
const brake = of({}, weakMarket); assert.deepEqual([brake.key, brake.tone, brake.block, brake.risk.env.state], ['go', 'pos', false, 'stop']); assert.match(brake.text, /Die Branche hat Gegenwind/);
assert.match(of({}, market({ weak: true })).text, /Gesamtmarkt ist schwach/); assert.doesNotMatch(go.text, /Gegenwind|Gesamtmarkt/);
const knife = of({ close: 60, price_52_week_high: 140 }); assert.deepEqual([knife.key, knife.block], ['knife', true]); assert.equal(knife.rules[0].rating, 'kritisch');
assert.equal(of({ close: 60, price_52_week_high: 140 }, weakMarket).block, true);
assert.equal(of({ close: 95, price_52_week_high: 110, sma_hist: hist(-0.002) }).key, 'trend');
assert.deepEqual([of({ sma_hist: hist(-0.002) }).key, of({ sma_hist: hist(-0.002) }).rules[1].rating], ['wait', 'unbestätigt']);

// Fehlende Daten sind kein negatives Signal.
for (const x of [of({ perf_w: null }), of({}, null), of({ sma_hist: null })]) { assert.equal(x.key, 'na'); assert.equal(x.tone, 'muted'); assert.equal(x.block, false); }
assert.equal(tradeRule({ ...title(), asset_type: 'etf' }), null);

// Überdehnung ändert nur den Risikoteil.
const over = of({ close: 170, price_52_week_high: 175 }); assert.deepEqual([over.key, over.risk.over], ['go', true]); assert.match(over.text, /kleiner einsteigen/);

// Marktumfeld: jede Ebene einzeln, der Sub-Sektor ist maßgeblich, sonst der Sektor.
const kinds = (x) => x.risk.env.parts.map((p) => p.kind), part = (x, k) => x.risk.env.parts.find((p) => p.kind === k);
assert.deepEqual([...new Set(kinds(go))], ['Sektor', 'Sub-Sektor', 'Thema', 'These', 'Gesamtmarkt']);
assert.ok(kinds(go).filter((k) => k === 'Thema').length > 1);
assert.deepEqual([part(go, 'Sektor').breadth, part(go, 'Sub-Sektor').breadth, part(go, 'Sektor').lead, part(go, 'Sub-Sektor').lead], [55, 62, false, true]);
const noSub = of({}, market({ subs: {} })); assert.equal(part(noSub, 'Sektor').lead, true); assert.equal(part(noSub, 'Sub-Sektor').text, 'unter 10 Titel');
const themes = { day: new Date().toISOString().slice(0, 10), lists: { up: [], down: [{ key: 'ai-infra' }], check: [] } };
const th = of({}, market(), { themes }); assert.equal(th.risk.env.rating, 'gemischt'); assert.equal(th.risk.env.parts.find((p) => p.name === 'KI-Infrastruktur').vote, -1); assert.equal(th.tone, 'pos');
const desk = { hypo: { 'Electronic Technology': [{ stance: 'negativ', status: 'neu' }] } };
assert.deepEqual([part(of({}, market(), { desk }), 'These').vote, part(of({}, market(), { desk }), 'These').name], [-1, 'Electronic Technology']);
assert.equal(of({}, market({ weak: true, breadth: 35 })).risk.env.rating, 'gemischt');

// Monitor-Filter kennt jedes Urteil, das Glossar öffnet über den i-Knopf.
for (const x of [go, maybe, early, mid, mom, knife]) assert.ok(RULES.some(([k, t]) => k === x.key && t === x.title));
const g = glossaryByKey('handelsregel'); assert.equal(g.id, 'regel'); assert.ok(!g.warn); assert.ok(g.rel.every(glossaryById));

// Sektor-Map: gleiche Rechnung je Knoten, Themen nur beim Sub-Sektor, ohne genug Titel kein Wert.
const sec = { level: 'sector', name: 'Electronic Technology' }, sb = { level: 'sub', name: 'Semiconductors', sector: 'Electronic Technology' };
const down = { day: themes.day, lists: { up: [], down: [{ key: 'chips', sector: sb.sector, sub_sector: sb.name }], check: [] } };
assert.deepEqual([nodeFit(sb, market()).state, nodeFit(sb, market(), { themes: down }).state, nodeFit(sec, market(), { themes: down }).state], ['ok', 'warn', 'ok']);
assert.equal(nodeFit(sb, weakMarket).state, 'stop'); assert.equal(nodeFit(sb, market({ weak: true })).state, 'warn'); assert.equal(nodeFit(sec, market(), { desk }).state, 'warn');
assert.equal(nodeFit(sb, market({ subs: {} })), null); assert.equal(nodeFit(sb, null), null);
assert.ok(glossaryById('wind'));
console.log('trade-rules: ok');

// Einstiegsbereich (30.12.2026): am oberen Rand sagt die neu gerechnete Regel Ja, darüber und unter der Untergrenze nicht; fünf Punkte passen zum Urteil.
const at = (tv, q) => { const b = title(tv).tv_data, f = q / b.close, p = {}; for (const k of ['perf_w', 'perf_1m', 'perf_3m', 'perf_6m', 'perf_y']) p[k] = ((1 + b[k] / 100) * f - 1) * 100; return of({ ...tv, ...p, close: q }); };
for (const tv of [{}, { perf_w: 4 }, { perf_3m: 6 }]) {
  const x = of(tv), r = x.range; assert.ok(r && !r.empty);
  assert.equal(at(tv, r.hi * 0.9999).tone, 'pos'); assert.equal(at(tv, r.hi * 1.001).key, 'early'); assert.notEqual(at(tv, r.lo * 0.999).tone, 'pos');
  assert.equal(x.met === 5, x.tone === 'pos'); assert.equal(x.tone === 'pos', 130 >= r.lo && 130 <= r.hi);
}
assert.equal(early.met, 4); assert.equal(early.dots.length, 5); assert.equal(mid.range, null); assert.equal(mom.range, null);
assert.equal(of({ perf_w: 30, perf_3m: 10 }).range.empty, true);
console.log('Einstiegsbereich: ok');
