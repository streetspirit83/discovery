/**
 * Trendstärke und Trendbreite nach Buch (seit 30.12.2026, Vorgabe David) — reine Logik, kein DOM, kein Netz.
 *   Trendstärke  Abstand des Kurses zur SMA200 in fünf Phasen, jede mit einer Investitionsquote (20 bis 100 %). Unter der SMA200: Quote 0.
 *                Die Quote ist die Regel aus dem Buch, keine auf Vermögen oder Depot bezogene Empfehlung. Sie steigt, je weiter der Kurs gelaufen ist, deshalb steht der Abstand in ATR
 *                daneben und ab T200.over % der Hinweis auf Überdehnung.
 *   Trendbreite  Anteil der Aktien, die in Richtung des Index laufen: Konvergenz ab TB.conv %, Divergenz unter TB.div %, dazwischen gemischt.
 * Schwellen der Phasen aus dem Buch, die der Trendbreite gesetzt (Buch nennt nur Beispiele: 80 und 87 % Konvergenz, 30 % Divergenz). Nicht im Rückblick geprüft, reine Anzeige.
 */
import { T200 } from './trend200.js?v=20261225c';

export const PHASES = [
  { nr: 'I', label: 'keine Stärke', from: 0, quota: 20 }, { nr: 'II', label: 'niedrig', from: 1, quota: 40 }, { nr: 'III', label: 'mittel', from: 5, quota: 60 },
  { nr: 'IV', label: 'hoch', from: 10, quota: 80 }, { nr: 'V', label: 'maximal', from: 20, quota: 100 },
];
export const TB = { conv: 60, div: 40 };
const fin = (v) => typeof v === 'number' && Number.isFinite(v);

/** @param dist Abstand zur SMA200 in %. @param atrp übliche Tagesspanne in % des Kurses. @returns { step 0–5, nr, label, quota, dist, atrs, over } oder null */
export function trendPhase(dist, atrp = null) {
  if (!fin(dist)) return null;
  const i = dist < 0 ? -1 : PHASES.findLastIndex((p) => dist >= p.from), p = PHASES[i];
  // Abstand in ATR bezogen auf den Kurs: (Kurs − SMA200) ÷ (Kurs × ATRP).
  const atrs = fin(atrp) && atrp > 0 ? (dist / (100 + dist)) * 100 / atrp : null;
  return { step: i + 1, nr: p?.nr ?? null, label: p?.label ?? 'kein Aufwärtstrend', quota: p?.quota ?? 0, dist, atrs, over: dist > T200.over };
}

/** @param dist Index gegen SMA200 in %. @param above % der Aktien über ihrer SMA200. @returns { up, share, state: 'conv'|'mixed'|'div', tone, word, why, text } oder null */
export function trendBreadth(dist, above) {
  if (!fin(dist) || !fin(above)) return null;
  const up = dist >= 0, share = up ? above : 100 - above, state = share >= TB.conv ? 'conv' : share < TB.div ? 'div' : 'mixed', n = Math.round(share);
  const word = { conv: 'Konvergenz', div: 'Divergenz', mixed: 'gemischt' }[state], why = { conv: 'Trend breit bestätigt', div: up ? 'wenige große Werte tragen den Index' : 'die meisten Aktien halten sich besser als der Index', mixed: 'keine klare Bestätigung' }[state];
  return { up, share, state, tone: state === 'mixed' ? 'warn' : (state === 'conv') === up ? 'pos' : 'neg', word, why, text: `${up ? 'aufwärts' : 'abwärts'}, ${n} % der Aktien laufen mit` };
}
