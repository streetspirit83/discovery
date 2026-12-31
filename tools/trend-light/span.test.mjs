/* node tools/trend-light/span.test.mjs — Trenddauer, Entwicklung seit Beginn und SMA20-Steigung (ui/lib/trend-span.js). */
import assert from 'node:assert/strict';
import { spanOf, slope20Of, trendSpan, sma20Slope, trendLine200, LINE_DAYS } from '../../ui/lib/trend-span.js';
import { pointsOf } from '../../ui/lib/trend-light.js';
import { growthOf, growthPoints } from '../../ui/components/growth-map.js';
import { spanPoints } from '../../ui/components/span-map.js';

const day = (k) => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10);
// 120 Tage fallend, dann 60 steigend: genau eine Kreuzung, von Hand nachgesucht.
const closes = Array.from({ length: 180 }, (_, i) => (i < 120 ? 200 - i * 0.5 : 140.5 + (i - 119) * 1.5)), days = closes.map((_, i) => day(179 - i));
const p = pointsOf(closes, days), i0 = p.findIndex((x, i) => i > 60 && x.s20 > x.s50), s = spanOf(p);
assert.deepEqual([s.dir, s.days, s.min, s.from], [1, 179 - i0, false, days[i0]]);
assert.ok(Math.abs(s.perf - (closes[179] / closes[i0] - 1) * 100) < 1e-9);
assert.ok(Math.abs((1 + s.pace / 100) ** (s.days / 21) - closes[179] / closes[i0]) < 1e-9);
// Durchgehender Trend: Mindestdauer; bei zu kurzer Historie kein Wert.
const up = pointsOf(closes.map((_, i) => 100 + i), days), o = spanOf(up); assert.deepEqual([o.min, o.days], [true, 130]);
assert.equal(spanOf(up.slice(-60)), null);
// Mit gespeicherten SMA-Reihen zählen auch die ersten 49 Kerzen.
const c = { id: 'a', symbol: 'A', tv_data: { close: 279, perf_6m: 30, total_revenue_yoy_growth_ttm: null, total_revenue_yoy_growth_fy: 12, net_income_yoy_growth_fq: -8 },
  swing_analysis: { ohlc: days.map((d, i) => ({ date: d, c: 100 + i })), sma: { 20: days.map((_, i) => 90.5 + i), 50: days.map((_, i) => 75.5 + i) } } };
assert.equal(trendSpan(c).days, 179);
const v = sma20Slope(c); assert.ok(Math.abs(v.p5 - (269.5 / 264.5 - 1) * 100) < 1e-9); assert.ok(Math.abs(v.p20 - (269.5 / 249.5 - 1) * 100) < 1e-9); assert.equal(v.dir, 'up');
assert.equal(slope20Of(p.slice(0, 22)), null); assert.equal(trendSpan({ tv_data: {} }), null); assert.equal(sma20Slope({}), null);
// Wachstum: 12 Monate mit Rückfall auf das Geschäftsjahr, Quartal ohne Rückfall.
assert.deepEqual([growthOf(c.tv_data, 'rev', 'ttm'), growthOf(c.tv_data, 'rev', 'fq'), growthOf(c.tv_data, 'profit', 'fq')], [12, null, -8]);
assert.deepEqual([growthPoints([c], { what: 'rev', per: 'ttm' }).length, growthPoints([c], { what: 'rev', per: 'fq' }).miss, spanPoints([c], { dir: 'down' }).length], [1, 1, 0]);
// SMA200 der Kartenlinie: TV-Tageswert vor gespeicherter Reihe, ohne beides nur der heutige Wert.
{
  const a = structuredClone(c); a.swing_analysis.sma[200] = days.map((_, i) => 50 + i); a.tv_data.sma200 = 230; a.tv_data.sma_hist = [[days[179], 269.5, 254.5, 240, 231, 279]];
  const l = trendLine200(a); assert.deepEqual([l.length, l[0], l.at(-2), l.at(-1)], [LINE_DAYS + 1, 50 + 179 - LINE_DAYS, 228, 231]);
  delete a.swing_analysis.sma[200]; a.tv_data = { close: 279, sma200: 230 };
  assert.deepEqual(trendLine200(a).filter((x) => x != null), [230]);
}
console.log('trend-span: ok');
