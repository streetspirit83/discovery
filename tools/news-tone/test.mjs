/** Test der Tonalitätsregeln (ui/lib/news-tone.js) und des Prognose-Scores: `node tools/news-tone/test.mjs`. */
import assert from 'node:assert/strict';
import { headlineTone, nameMatcher, newsTone } from '../../ui/lib/news-tone.js';
import { forecastScore } from '../../ui/lib/forecast-score.js';
import { buildForecast } from '../../ui/lib/tv-forecast.js';

const T = [
  ['SAP', 'SAP SE', 'Insider: SAP steht wohl vor größerem Stellenabbau', -1],
  ['RHM', 'Rheinmetall AG', 'Rheinmetall und Diehl erhalten Großauftrag für Suchzündermunition', 1],
  ['RHM', 'Rheinmetall AG', 'Rheinmetall streicht Mittelfristprognose zusammen', -1],
  ['BAYN', 'Bayer AG', 'Bristol Myers Squibb enttäuscht mit Schlaganfallkandidat - Bayer-Aktie zieht an', 1],
  ['INTC', 'Intel Corporation', 'Intel Wins Up to $22 Billion in China AI Chip Pledges as Nvidia Pauses', 1],
  ['NVDA', 'NVIDIA Corporation', 'Nvidia Falls 4.6% as S&P Cuts Its Credit Rating. Who Else Is Exposed?', -1],
  ['INTC', 'Intel Corporation', 'Why are Intel and AMD stocks falling today?', 0],
  ['LLY', 'Eli Lilly and Company', "Eli Lilly's GLP-1 Pill Receives Approval to Treat Type 2 Diabetes in Europe", 1],
  ['SAP', 'SAP SE', 'Deutsche Top-Konzerne wachsen - besonders eine Branche hemmt', null],
  ['SAP', 'SAP SE', 'SAP SE: Veröffentlichung gemäß § 40 Abs. 1 WpHG mit dem Ziel der europaweiten Verbreitung', null],
];
for (const [symbol, name, title, want] of T) assert.equal(headlineTone(title, nameMatcher({ symbol, name })), want, title);

const now = Date.parse('2026-12-26T12:00:00Z'), at = (d) => new Date(now - d * 864e5).toISOString();
const it = (title, d) => ({ title, date: at(d) });
const o = { symbol: 'SAP', name: 'SAP SE', now };
const bad = [it('SAP warnt vor Verlust', 1), it('Cyberangriff auf SAP', 2), it('SAP senkt Prognose deutlich', 3)];
assert.ok(newsTone(bad, o).score < 40);
assert.equal(newsTone(bad.slice(0, 2), o).score, null, 'zu wenige');
assert.equal(newsTone([...bad, it('ROUNDUP: SAP warnt vor Verlust', 1)], o).down, 3, 'Dublette zählt einmal');
assert.equal(newsTone([it('SAP warnt vor Verlust', 40)], o).n, 0, 'älter als 30 Tage');

const fc = buildForecast({ tv: { atrp: 2, perf_1m: 4, perf_3m: 9, perf_6m: 20 }, p0: 100 });
assert.ok(forecastScore({ fc, analyst: { mean: 130 }, fair: 130 }).score > 80);
assert.equal(forecastScore({ fc, analyst: null, fair: null }).score, null);
assert.equal(forecastScore(null).score, null);
console.log('ok');
