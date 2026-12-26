/**
 * Fertige Werte je Titel aus `score-neu.js` mit den ausgelieferten Vergleichstabellen, einmal je tv_data-Stand gerechnet.
 * Genutzt von Tabelle, Detail-Sheet, Vergleich und Kontrolle, damit überall dieselbe Zahl steht.
 */
import { computeScoreNeu, computeSubstanz, sizeFactorOf } from './score-neu.js?v=20261225d';
import { SCORE_REF } from './score-ref.js?v=20261225c';

const cache = new WeakMap();
/** { score, sub } eines Kandidaten (Form wie computeScoreNeu / computeSubstanz). */
export function newScores(c) {
  const hit = c?.tv_data && cache.get(c.tv_data);
  if (hit) return hit;
  const r = { score: computeScoreNeu(c, SCORE_REF), sub: computeSubstanz(c, SCORE_REF) };
  if (c?.tv_data) cache.set(c.tv_data, r);
  return r;
}
/** Größe gegen eine übliche Position nach ATRP: { factor, usual, atrp, region } oder null. */
export const sizeFactor = (c) => sizeFactorOf(c, SCORE_REF);
export const NEW_SCORE_CLASS = { stark: 'STRONG', mittel: 'MIXED', schwach: 'WEAK' };
