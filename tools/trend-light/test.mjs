/* node tools/trend-light/test.mjs — Zustände, frischer Wechsel und beide Datenquellen der Trend-Ampel. */
import assert from 'node:assert/strict';
import { trendLight, trendLightText, trendLightSVG, pointsOf, lightAt } from '../../ui/lib/trend-light.js';
import { upsertSmaHist } from '../../ui/lib/sma-trend-score.js';

const NOW = Date.now(), day = (k) => { const d = new Date(NOW); while (k > 0 || [0, 6].includes(d.getUTCDay())) { d.setUTCDate(d.getUTCDate() - 1); if (![0, 6].includes(d.getUTCDay())) k--; } return d.toISOString().slice(0, 10); };
const path = (n, step, start = 100) => Array.from({ length: n }, (_, i) => start * (1 + step) ** i);
const bars = (cl, extra = {}) => ({ tv_data: { close: cl.at(-1), ...extra }, swing_analysis: { ohlc: cl.map((c, i) => ({ date: day(cl.length - 1 - i), c })) } });
const add = (cl, ...f) => f.reduce((a, x) => [...a, a.at(-1) * x], cl);
const key = (cl) => trendLight(bars(cl), NOW)?.key;

const rise = path(120, 0.004), fall = path(120, -0.004);
assert.equal(key(rise), 'up'); assert.equal(key(fall), 'down'); assert.equal(key(path(120, 0)), 'side');
assert.equal(trendLight(bars(rise), NOW).fresh, false);
const tip = trendLight(bars(add(rise, 0.9)), NOW);          // ein Tag −10 %: unter die SMA50
assert.deepEqual([tip.key, tip.fresh, tip.since, tip.prev], ['up_risk', true, 0, 'up']);
const turn = trendLight(bars(add(fall, 1.12)), NOW);
assert.deepEqual([turn.key, turn.fresh, turn.prev], ['down_turn', true, 'down']);
// Grenze: Wechsel vor 4 Handelstagen (since 3) ist frisch, vor 5 nicht mehr.
assert.equal(trendLight(bars(add(rise, 0.85, 1, 1, 1)), NOW).since, 3);
assert.equal(trendLight(bars(add(rise, 0.85, 1, 1, 1, 1)), NOW).fresh, false);
assert.match(trendLightText(tip).join(' '), /droht zu kippen.*Neu am letzten Handelstag, vorher: Aufwärtstrend/); assert.match(trendLightSVG(tip), /is-fresh/);

// Nur TV-Tageswerte: gleiche Antwort wie aus den Kerzen, auch mit Feiertag (unveränderte Werte) und Zeilen ohne Schlusskurs.
for (const cl of [rise, fall, add(rise, 0.9), add(fall, 1.12), add(rise, 0.85, 1, 1)]) {
  const p = pointsOf(cl), n = p.length; let hist = null; const snap = [];
  for (let k = 20; k >= 0; k--) {
    const x = p[n - 1 - k], tv = { sma20: x.s20, sma50: x.s50, sma100: 1, sma200: 1, close: x.c, fetched_at: `${day(k + 1)}T21:00:00Z` };
    hist = upsertSmaHist(hist, tv); snap.unshift({ d: day(k + 1), close: x.c, sma20: x.s20, sma50: x.s50 });
    if (!k) hist = upsertSmaHist(hist, { ...tv, fetched_at: `${day(0)}T06:00:00Z` });
  }
  assert.equal(hist.length, 21); assert.equal(hist[0].length, 6);
  const want = trendLight(bars(cl), NOW), tv = { close: cl.at(-1), sma20: p[n - 1].s20, sma50: p[n - 1].s50 };
  const a = trendLight({ tv_data: { ...tv, sma_hist: hist } }, NOW), b = trendLight({ tv_data: { ...tv, sma_hist: hist.map((r) => r.slice(0, 5)), snapshot: snap.slice(0, 5) } }, NOW);
  for (const r of [a, b]) assert.deepEqual([r.key, r.fresh, r.since, r.prev], [want.key, want.fresh, want.since, want.prev]);
}
// Zu wenig Daten und fremde Einheit (Pence gegen Pfund).
assert.equal(trendLight({ tv_data: { close: 10 } }), null); assert.equal(trendLight({}), null);
assert.equal(trendLight({ ...bars(rise), tv_data: { close: rise.at(-1) * 100 } }, NOW), null);
assert.equal(lightAt(pointsOf(rise.slice(0, 52))), null);
console.log('trend-light: ok');
