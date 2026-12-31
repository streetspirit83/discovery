// node tools/formation-scenarios/test.mjs — Szenarien, Glossar-Schema, Prog.-Schema
import assert from 'node:assert/strict';
import { FM, scenariosOf, formationMarks, scenarioRows, bookDir, markText } from '../../ui/lib/formation-scenarios.js';
import { CP_NAME, volumeRead } from '../../ui/lib/chart-patterns.js';
import { glossaryById } from '../../ui/lib/glossary.js';
import { formationFigure } from '../../ui/components/formation-figure.js';
import { forecastSchemaSVG } from '../../ui/components/forecast-schema.js';
import { buildForecast, probAtOrAbove } from '../../ui/lib/tv-forecast.js';
assert.deepEqual(Object.keys(FM).sort(), Object.keys(CP_NAME).sort());
for (const k of Object.keys(CP_NAME)) { const f = FM[k]; assert.ok(f.up + f.down <= 100); assert.ok(glossaryById(`form_${k}`).seen.includes(String(f.up))); const s = formationFigure(k); assert.ok(s.includes('Lehrbuch') || k === 'channel_side' || k === 'triangle_sym', k); assert.ok(!/NaN|undefined/.test(s), k); }
const base = { key: 'triangle_asc', kind: 'triangle', dir: 0, trend: 'up', hi: 110, lo: 105, atr: 2, up: 125, down: 90, hit: false, close: 108 }, S = (o, x) => scenariosOf({ ...base, ...o }, x), fmt = String;
const a = S({ state: 'forming' }); assert.deepEqual(a.map((x) => x.id), ['up', 'down', 'back']); assert.ok(a[0].book && !a[1].book && !a[0].thin && !a[1].thin && a[2].thin);
assert.equal(a[0].mark, 111); assert.equal(a[0].goal, 125); assert.equal(a[1].goal, 90); assert.equal(a[0].freq, 41); assert.equal(a[1].freq, 56); assert.equal(markText(a[0], fmt), 'über 111 → 125'); assert.equal(markText(a[2], fmt), 'wieder unter 110');
const b = S({ state: 'up', dir: 1 }, { price: 112 }); assert.deepEqual(b.map((x) => x.id), ['on', 'retest', 'back']); assert.equal(b[0].freq, 29); assert.equal(b[0].pts[0][1], 112);
assert.deepEqual(S({ state: 'up', dir: 1, hit: true }).map((x) => x.id), ['retest', 'back'], 'erreichtes Ziel: kein Weg mehr dorthin');
assert.deepEqual(S({ state: 'failed', dir: 1 }).map((x) => x.dir), [-1, 1]); assert.ok(S({ state: 'down', dir: -1 }).every((x) => x.id !== 'on' || x.goal === 90));
const v = S({ key: 'vshape', kind: 'vshape', state: 'forming', up: null, down: null }); assert.ok(v[0].open && v[0].goal === null && v[0].mark === 110); assert.equal(S({ state: 'forming' }, { k: 2 })[0].goal, 250);
assert.equal(bookDir('triangle_sym', 'down'), -1); assert.equal(bookDir('triangle_sym'), 0); assert.deepEqual(scenariosOf(null), []); assert.equal(formationMarks({}), null);
assert.equal(formationMarks({ formation: { v: 1, date: new Date().toISOString().slice(0, 10), close: 1, best: { key: 'cup', state: 'forming' }, lines: [] } }), null, 'alter Nachtlauf ohne Marken');
assert.ok(scenarioRows(a, fmt, 'button').includes('41 von 100'));
const fc = buildForecast({ tv: { atrp: 2, perf_1m: 4, perf_3m: 9, perf_6m: 20 }, p0: 108 }); assert.notEqual(probAtOrAbove(fc, 130), probAtOrAbove(fc, 130, 252));
const x = forecastSchemaSVG({ closes: [100, 105, 108], fc, analyst: { mean: 130, low: 90, high: 160 }, ath: 400, fair: 112, scen: a }); assert.ok(x.includes('Allzeithoch ↑') && x.includes('Aufwärts') && !/NaN/.test(x)); forecastSchemaSVG({ fc });
const V = (state, vol) => volumeRead({ state, vol })?.word ?? null;
assert.deepEqual([V('up', 2.8), V('up', 1.6), V('up', 0.7), V('down', 3), V('down', 0.7), V('forming', 3), V('failed', 3), V('up', null)], ['stabiler', 'neutral', 'wackelig', 'gebremst', 'neutral', null, null, null]);
assert.equal(volumeRead({ state: 'up', vol: 2.8 }).text, 'Volumen 2,8-fach');
console.log('formation-scenarios: ok');
// Kegel: Breite, Gewichte, Deckel, fehlende Ansätze
{
  const { buildCone, formationPull, coneSVG } = await import('../../ui/lib/forecast-cone.js');
  const k = buildCone({ sigmaD: 0.02, driftD: 0.001, analyst: 1.2, fair: 0.9, marks: { ...base, state: 'forming' } }), q = k.at(63);
  assert.ok(q.lo80 < q.lo50 && q.lo50 < q.mid && q.mid < q.hi50 && q.hi50 < q.hi80); assert.equal(k.parts.reduce((a, p) => a + p.w, 0), 100); assert.equal(k.at(0).mid, 1);
  assert.ok(Math.abs(k.above(q.hi80, 63) - 10) < 0.1 && Math.abs(k.above(q.mid, 63) - 50) < 0.1); assert.ok(k.at(252).hi80 / k.at(252).lo80 > q.hi80 / q.lo80);
  const m = buildCone({ sigmaD: 0.02 }); assert.equal(m.parts.find((p) => p.key === 'market').w, 75); assert.ok(m.above(1, 126) > 50 && m.above(1, 126) < 60);
  const wild = buildCone({ sigmaD: 0.02, analyst: 50, fair: 50 }); assert.ok(wild.above(1, 252) < 70, 'Ausreißer sind gedeckelt');
  assert.equal(buildCone({ sigmaD: 0 }), null); assert.equal(formationPull(null), null); assert.ok(m.touch(1.3, 63) < m.touch(1.1, 63)); assert.ok(!/NaN/.test(coneSVG(k, 100, 252, (t) => t, (v) => v).bands));
}
console.log('forecast-cone: ok');
