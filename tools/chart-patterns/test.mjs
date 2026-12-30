// Chartformationen, Trendstärke, Trendbreite, GD-Kreuzung mit gezeichneten Kursverläufen. Aufruf: node tools/chart-patterns/test.mjs
import assert from 'node:assert/strict';
import { chartPatterns, channelFloor } from '../../ui/lib/chart-patterns.js';
import { trendPhase, trendBreadth } from '../../ui/lib/trend-strength.js';
import { evalAlert, maSide } from '../../ui/lib/status-logic.js';
import * as server from '../../netlify-backend/netlify/functions/lib/status-logic.js';
import { maCrossLabel } from '../../ui/lib/alerts.js';
import { glossaryById } from '../../ui/lib/glossary.js';
const bar = (c, i) => ({ high: c + 0.5, low: c - 0.5, close: c, volume: 1000 + (i % 5) * 50 });
const path = (pts) => { const out = []; for (let k = 1; k < pts.length; k++) { const [a, p] = pts[k - 1], [b, q] = pts[k]; for (let i = a; i < b; i++) out.push(p + ((q - p) * (i - a)) / (b - a)); } out.push(pts.at(-1)[1]); return out.map(bar); };
const of = (b, o) => chartPatterns(b, o), keys = (b, o) => of(b, o).list.map((x) => `${x.key}:${x.state}`), flat = (n, v) => Array(n).fill(v);
// Pendeln zwischen zwei Geraden: Anfang `s`, Schritte zu 9 Tagen
const swing = (lead, up, lo, n, tail = []) => { const pts = [[0, lead], [40, lo(0)]]; for (let k = 1; k <= n; k++) pts.push([40 + k * 9, k % 2 ? up(k * 9) : lo(k * 9)]); const e = pts.at(-1)[0]; return path([...pts, ...tail.map(([d, v]) => [e + d, v])]); };
const has = (b, k, o) => assert.ok(keys(b, o).includes(k), `${k} fehlt: ${keys(b, o)}`);
has(swing(80, (x) => 112 + x * 0.3, (x) => 100 + x * 0.3, 8), 'channel_up:forming');
has(swing(140, (x) => 112 - x * 0.3, (x) => 100 - x * 0.3, 8), 'channel_down:forming');
has(swing(80, () => 112, () => 100, 8), 'channel_side:forming');
has(swing(80, (x) => 120 - x * 0.13, (x) => 100 + x * 0.13, 7), 'triangle_sym:forming');
has(swing(80, () => 118, (x) => 98 + x * 0.22, 7), 'triangle_asc:forming');
has(swing(80, (x) => 118 - x * 0.22, () => 98, 7), 'triangle_desc:forming');
has(swing(80, (x) => 114 + x * 0.2, (x) => 98 + x * 0.36, 7), 'wedge_up:forming');
has(swing(140, (x) => 118 - x * 0.4, (x) => 100 - x * 0.22, 7), 'wedge_down:forming');
// Ausbruch: Bestätigung oder Umkehr hängt am Trend gegen die SMA200, Ziel = Ausbruch + Kanalhöhe
const brk = swing(80, () => 112, () => 100, 8, [[9, 112], [12, 116]]), ch = (sma) => of(brk, { sma200: flat(brk.length, sma) }).list.find((x) => x.kind === 'channel');
assert.equal(ch(90).sign, 'confirm'); assert.equal(ch(130).sign, 'reverse'); assert.ok(Math.abs(ch(90).goal - 124) < 2.5, ch(90).goal); assert.equal(ch(90).state, 'up');
// Flagge nur mit dem Trend
const flag = path([[0, 100], [70, 104], [78, 126], [90, 120]]); has(flag, 'flag_up:forming', { sma200: flat(flag.length, 95) });
assert.ok(!keys(flag, { sma200: flat(flag.length, 150) }).some((k) => /^(flag|pennant)/.test(k)));
has(path([[0, 118], [60, 120], [72, 95], [82, 115]]), 'vshape:forming');
const bowl = (end) => [...Array(40).fill(100), ...Array.from({ length: end }, (_, i) => 100 - 22 * (1 - ((i - 45) / 45) ** 2))].map(bar);
assert.ok(keys(bowl(91)).some((k) => /^cup/.test(k)), keys(bowl(91)).join()); assert.ok(keys(bowl(80)).some((k) => /^(cup|rounding)/.test(k)));
assert.equal(of(flat(30, 100).map(bar)), null); assert.ok(channelFloor(swing(80, () => 112, () => 100, 8)).p < 102); assert.equal(channelFloor(swing(140, (x) => 112 - x * 0.3, (x) => 100 - x * 0.3, 8)), null);
// Phasen und Breite wie im Buch
assert.deepEqual([-3, 0.5, 1, 5, 12, 25].map((d) => trendPhase(d).quota), [0, 20, 40, 60, 80, 100]); assert.equal(trendPhase(null), null); assert.ok(trendPhase(70).over);
assert.equal(trendBreadth(4, 80).state, 'conv'); assert.equal(trendBreadth(4, 30).state, 'div'); assert.equal(trendBreadth(-4, 100 - 87).share, 87); assert.equal(trendBreadth(-4, 13).tone, 'neg'); assert.equal(trendBreadth(4, null), null);
// GD-Kreuzung: feuert nur beim Seitenwechsel, Kurs mit 1 % Band; App und Server gleich
for (const S of [{ evalAlert, maSide }, ...(server.maSide ? [server] : [])]) {
  const a = { type: 'ma_cross', fast: 'price', slow: 200, from: -1 }, g = { type: 'ma_cross', fast: 50, slow: 200, from: 1 };
  assert.deepEqual([99, 100.5, 101.5].map((price) => S.evalAlert(a, { price, sma200: 100 })), [false, false, true]); assert.equal(S.evalAlert(a, { price: 101 }), false);
  assert.equal(S.evalAlert(g, { sma50: 99.9, sma200: 100 }), true); assert.equal(S.evalAlert(g, { sma50: 100.1, sma200: 100 }), false);
}
assert.equal(maCrossLabel({ fast: 50, slow: 200 }, -1), 'SMA50 steigt über SMA200 (Golden Cross)');
for (const k of ['formation', 'phase', 'trendbreite']) assert.ok(glossaryById(k), k);
console.log('chart-patterns: ok');
