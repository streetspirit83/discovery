/**
 * Marktregime je Index (seit 26.12.2026, Vorgabe David) — reine Logik, kein Netz. Zwei Fragen, zwei Zeiträume:
 *
 *   Regime (lang)   Bulle     Kurs über der SMA200, die Linie steigt
 *                   Bär       Kurs unter der SMA200, die Linie steigt nicht
 *                   seitwärts alles andere (Linie flach oder Kurs und Linie widersprechen sich)
 *                   Dieselbe Rechnung wie der 200er-Trend je Titel (`trend200.js`: 20 Handelstage, flach bis ±0,5 %).
 *   Ampel (Wochen)  die Trend-Ampel (`trend-light.js`) auf den Index, mit engerer Schwelle `MT.band`, weil Indizes ruhiger laufen.
 *
 * `turn` = die Ampel zeigt in jüngerer Zeit gegen das Regime: 'down' (dreht nach unten) · 'up' (dreht nach oben) · null.
 * `soft` = Vorstufe: noch in Richtung des Regimes, der Kurs steht aber schon auf der falschen Seite (Dreieck der Ampel).
 * Markttag-Ampel: Drehen S&P 500 und Nasdaq 100 beide nach unten, ist sie höchstens gelb (`turnCap`). Rückblick `tools/backtest/market-trend.mjs`.
 */
import { lightAt, pointsOf, TL } from './trend-light.js?v=20261226e';

export const MT = { band: 0.4, slope: 20, flat: 0.5, spark: 130, minDays: 221 };
export const REGIME_OF = {
  bull: { label: 'Bullenmarkt', short: 'Bulle', tone: 'pos' },
  side: { label: 'Seitwärts', short: 'seitwärts', tone: 'warn' },
  bear: { label: 'Bärenmarkt', short: 'Bär', tone: 'neg' },
};
export const MT_REGIONS = [
  { key: 'us', label: 'USA', codes: ['SPX', 'NDX'] },
  { key: 'eu', label: 'Europa', codes: ['SXXP', 'DAX'] },
  { key: 'asia', label: 'Asien', codes: ['NI225', 'KOSPI', 'HSI'] },
];
export const MT_INDEX = {
  SPX: { label: 'S&P 500', yahoo: '^GSPC', tv: 'SP:SPX' }, NDX: { label: 'Nasdaq 100', yahoo: '^NDX', tv: 'NASDAQ:NDX' },
  SXXP: { label: 'STOXX 600', yahoo: '^STOXX', tv: 'TVC:SXXP' }, DAX: { label: 'DAX', yahoo: '^GDAXI', tv: 'XETR:DAX' },
  NI225: { label: 'Nikkei', yahoo: '^N225', tv: 'TVC:NI225' }, KOSPI: { label: 'KOSPI', yahoo: '^KS11', tv: 'TVC:KOSPI' }, HSI: { label: 'Hang Seng', yahoo: '^HSI', tv: 'TVC:HSI' },
};

const TURN = { bull: { down: 'down', down_turn: 'down' }, bear: { up: 'up', up_risk: 'up' }, side: { down: 'down', down_turn: 'down', up: 'up', up_risk: 'up' } };
const SOFT = { bull: { up_risk: 'down' }, bear: { down_turn: 'up' }, side: {} };

/** Tagesschlüsse (älteste zuerst) → { regime, dist, s20, light, fresh, turn, soft, day, spark } oder null bei unter `MT.minDays` Tagen. */
export function marketTrend(closes, days = []) {
  const n = closes?.length ?? 0;
  if (n < MT.minDays) return null;
  const avg = (end) => { let s = 0; for (let i = end - 200; i < end; i++) s += closes[i]; return s / 200; };
  const s200 = avg(n), dist = (closes[n - 1] / s200 - 1) * 100, s20 = (s200 / avg(n - MT.slope) - 1) * 100;
  const regime = dist > 0 ? (s20 > MT.flat ? 'bull' : 'side') : s20 > MT.flat ? 'side' : 'bear';
  const p = pointsOf(closes.slice(-120)), k = p.length - 1, light = lightAt(p, k, MT.band)?.key ?? null;
  let fresh = false;
  for (let i = 1; i <= TL.fresh; i++) if (lightAt(p, k - i, MT.band)?.key !== light) fresh = true;
  const line = Array.from({ length: MT.spark }, (_, i) => n - MT.spark + i).filter((i) => i >= 200 && i % 2 === (n - 1) % 2);
  const r1 = (v) => Math.round(v * 10) / 10, r4 = (v) => Number(v.toPrecision(5));
  return { regime, dist: r1(dist), s20: Math.round(s20 * 100) / 100, light, fresh, turn: TURN[regime][light] ?? null, soft: SOFT[regime][light] ?? null,
    day: days[n - 1] ?? null, spark: { c: line.map((i) => r4(closes[i])), s: line.map((i) => r4(avg(i + 1))) } };
}

/** Ein Satz zur jüngeren Richtung. */
export function trendWord(t) {
  if (!t?.light) return '';
  if (t.turn && t.light === 'down_turn') return 'abwärts, fängt sich';
  if (t.turn && t.light === 'up_risk') return 'aufwärts, wackelt';
  if (t.turn) return t.regime === 'side' ? (t.turn === 'up' ? 'Tendenz aufwärts' : 'Tendenz abwärts') : t.turn === 'up' ? 'dreht nach oben' : 'dreht nach unten';
  if (t.soft) return t.regime === 'bull' ? 'schwächelt' : 'fängt sich';
  return t.regime === 'side' ? 'ohne Richtung' : t.light === 'side' ? 'verliert Tempo' : 'intakt';
}

/** Region aus ihren Indizes: gleiches Regime der Mehrheit, sonst seitwärts mit `mixed`. `turn` nur, wenn die Mehrheit dreht. */
export function regionTrend(list) {
  const l = list.filter(Boolean);
  if (!l.length) return null;
  const most = (k) => { const c = {}; for (const t of l) if (t[k]) c[t[k]] = (c[t[k]] ?? 0) + 1; const [v, m] = Object.entries(c).sort((a, b) => b[1] - a[1])[0] ?? []; return m > l.length / 2 ? v : null; };
  const regime = most('regime');
  return { regime: regime ?? 'side', mixed: !regime, turn: most('turn'), n: l.length };
}

/** Deckel der Markttag-Ampel: S&P 500 und Nasdaq 100 drehen beide nach unten → Text, sonst null. */
export const turnCap = (spx, ndx) => (spx?.turn === 'down' && ndx?.turn === 'down' ? 'S&P 500 und Nasdaq 100 drehen nach unten (Trend-Ampel)' : null);
