/**
 * Prognose-Score 0–100 für den Reiter „Prog.“ (seit 26.12.2026, Vorgabe David) — reine Logik auf den Werten, die der Reiter ohnehin zeigt:
 *   Modell     40  Wahrscheinlichkeit, dass der Kurs in 6 Monaten über dem heutigen liegt (`probAtOrAbove`): 35 % → 0, 65 % → 100
 *   Analysten  35  Abstand des Konsensziels zum Kurs: −10 % → 0, +30 % → 100 (Ziele liegen im Schnitt über dem Kurs, daher nicht um 0)
 *   Fairer Kurs 25 Abstand des Reverse-DCF-Werts: −30 % → 0, +30 % → 100
 * Fehlende Teile werden herausgerechnet, unter 60 Punkten Gewicht gibt es keinen Wert. Gewichte sind gesetzt, nicht im Rückblick
 * geprüft; für Analystenziele allein fand sich dort keine verlässliche Vorhersagekraft. Reine Anzeige, zählt nirgends mit.
 */
import { probAtOrAbove } from './tv-forecast.js?v=20260819a';

export const FS = {
  parts: [
    { key: 'model',   label: 'Modell',      w: 40, lo: 35,  hi: 65 },
    { key: 'analyst', label: 'Analysten',   w: 35, lo: -10, hi: 30 },
    { key: 'fair',    label: 'Fairer Kurs', w: 25, lo: -30, hi: 30 },
  ],
  minWeight: 60, strong: 67, weak: 33,
};
const gap = (v, p0) => (v > 0 && p0 > 0 ? (v / p0 - 1) * 100 : null);

/** `fi` = forecastInput: { fc, analyst, fair } in einer Währung → { score, level, parts: [{label, raw, pts}], why? }. */
export function forecastScore(fi) {
  const p0 = fi?.fc?.p0;
  const raw = p0 ? { model: probAtOrAbove(fi.fc, p0), analyst: gap(fi.analyst?.mean, p0), fair: gap(fi.fair, p0) } : {};
  const parts = FS.parts.filter((p) => Number.isFinite(raw[p.key]))
    .map((p) => ({ ...p, raw: raw[p.key], pts: Math.round(100 * Math.min(1, Math.max(0, (raw[p.key] - p.lo) / (p.hi - p.lo)))) }));
  const w = parts.reduce((s, p) => s + p.w, 0);
  if (w < FS.minWeight) return { score: null, level: null, parts, why: 'Analystenziel und fairer Kurs fehlen' };
  const score = Math.round(parts.reduce((s, p) => s + p.w * p.pts, 0) / w);
  return { score, level: score >= FS.strong ? 'strong' : score < FS.weak ? 'weak' : 'mid', parts };
}
