// node tools/bars-store/test.mjs
import assert from 'node:assert/strict';
import { blobs, call } from './fake-backend.mjs';
import { attachBars, copyOf, packBars, unpackBars } from '../../ui/lib/bars-store.js';
import { analysisOf } from '../../ui/lib/tv-swings.js';
import { trendLine } from '../../ui/lib/trend-span.js';
import { compare, valuesOf } from '../maintenance/migrate-bars.mjs';
const N = 420, days = []; for (let t = Date.now(); days.length < N; t -= 864e5) { const d = new Date(t); if (d.getUTCDay() % 6) days.unshift(d.toISOString().slice(0, 10)); }
const mk = (i) => { let s = 7 + i, p = 40 + i * 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; const bars = days.map((date) => { p *= 1 + (rnd() - 0.48) * 0.04; return { date, open: Math.fround(p * 0.99), high: Math.fround(p * 1.02), low: Math.fround(p * 0.97), close: Math.fround(p), volume: Math.round(1e6 * rnd()) }; });
  const c = { id: `id${i}`, symbol: `T${i}`, exchange: 'NASDAQ', currency: 'USD', sources: [], sector: 'Tech', sub_sector: 'Chips', note: `n${i}` }, a = analysisOf(c, bars, { currency: 'USD' }), m = (n) => bars.slice(-n).reduce((x, b) => x + b.close, 0) / n;
  c.tv_data = { close: bars.at(-1).close, sma20: m(20), sma50: m(50), sma100: m(100), sma200: m(200), ema20: m(20), rsi: 50, atr: p * 0.03, perf_3m: 5, perf_1m: 2, perf_w: 1, change_1d: 0.3, high_all: p * 1.4, price_52_week_high: p * 1.3, price_52_week_low: p * 0.7, volume: 1e6 };
  return { ...c, swing_analysis: a }; };
const list = [0, 1, 2, 3, 4, 5].map(mk), extra = { ...mk(9), swing_analysis: undefined };
const orig = JSON.parse(JSON.stringify([...list, extra]));
assert.deepEqual(unpackBars(packBars(orig[0].swing_analysis)).bias_history, orig[0].swing_analysis.bias_history);
blobs.set('discovery-watch', JSON.stringify({ blob_type: 'watch', candidates: orig })); blobs.set('discovery-archive', JSON.stringify({ blob_type: 'archive', candidates: [] }));
const rd = async (b) => (await call({ op: 'read', blob_type: b })).data;
// Sichern, kopieren, vergleichen, entfernen
assert.ok((await call({ op: 'migrate_bars', step: 'backup', list: 'watch', name: 't' })).ok); assert.equal(blobs.get('backup-t-discovery-watch'), blobs.get('discovery-watch'));
assert.equal((await call({ op: 'migrate_bars', step: 'copy', list: 'watch' })).n, 6); assert.ok((await rd('watch')).candidates[0].swing_analysis);
const before = blobs.get('discovery-watch').length; assert.equal((await call({ op: 'migrate_bars', step: 'cut', list: 'watch' })).n, 6);
let w = await rd('watch'); assert.ok(w.lite && !w.candidates.some((c) => c.swing_analysis)); assert.equal(w.candidates[0].note, 'n0'); assert.ok(before > 3 * blobs.get('discovery-watch').length);
assert.equal(trendLine(w.candidates[0]).length, 64);                                   // Kurslinie ohne Kerzen
const bars = await rd('bars'); attachBars(w.candidates, bars);
assert.deepEqual(compare(valuesOf(orig), valuesOf(w.candidates)), []);                 // alle Werte wie vorher
assert.ok(!('swing_analysis' in JSON.parse(JSON.stringify(w.candidates[0])))); assert.ok(copyOf(w.candidates[0], { a: 1 }).swing_analysis.ohlc.length === 180);
// Alte App-Fassung schickt Kerzen an die Liste → landen im Speicher
const neu = { ...orig[1].swing_analysis, checked_at: new Date(Date.now() + 1e3).toISOString(), source: 'neu' };
await call({ op: 'update_candidate', blob_type: 'watch', candidate_id: 'id1', updates: { swing_analysis: neu, note: 'x' } });
await call({ op: 'bulk_update_candidates', blob_type: 'watch', updates: [{ candidate_id: 'id2', updates: { swing_analysis: neu } }, { candidate_id: 'id3', updates: { note: 'y' } }] });
w = await rd('watch'); let b = await rd('bars'); assert.ok(!w.candidates.some((c) => c.swing_analysis)); assert.equal(w.candidates[1].note, 'x'); assert.equal(w.candidates[3].note, 'y'); assert.equal(b.bars.id1.source, 'neu'); assert.equal(b.bars.id2.source, 'neu'); assert.equal(b.bars.id0.source, 'yahoo');
// Jüngere eigene Kerzen bleiben, Setzen über den Zugriff geht
const c1 = w.candidates[1]; attachBars([c1], b); c1.swing_analysis = { checked_at: '2099-01-01' }; assert.equal(attachBars([c1], b), 0); assert.equal(c1.swing_analysis.checked_at, '2099-01-01');
// Lesefehler im Kerzen-Speicher löscht nichts
globalThis.__failKey = 'discovery-bars'; await assert.rejects(call({ op: 'patch_bars', items: { q: { ohlc: null } } })); globalThis.__failKey = null; assert.equal(Object.keys((await rd('bars')).bars).length, 6);
assert.equal((await call({ op: 'patch_bars', items: {}, keep: ['id0', 'id1'] })).pruned, 4);
// Rückweg
await call({ op: 'migrate_bars', step: 'paste', list: 'watch' }); w = await rd('watch'); assert.ok(!w.lite && w.candidates[0].swing_analysis.ohlc.length === 180 && !w.candidates[0].line);
console.log('bars-store: ok');
