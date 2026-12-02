/**
 * res-break.js — „Resistance gebrochen (1 T)“ (seit 02.12.2026), Spalte „Res↑“ in der Score-Ansicht und Zeile
 * „Res gebrochen“ in der Setup-Matrix (Monitor › Dynamik). Rein, ohne Zustand, alles in Instrumentwährung.
 *
 * Frage: Hat der Kurs seit dem Vortagesschluss eine Resistance-Zone überwunden?
 *   · Vortagesschluss = TV-Schluss ÷ (1 + Tagesveränderung) (`tv_data.close`, `change_1d`).
 *   · Resistances von gestern = Levels ÜBER dem Vortagesschluss: Cluster-Zonen wie Watch Ranges
 *     (`computePriceClusters`, Referenz = Vortagesschluss) und gewichtige Einzel-Levels (Gewicht ≥ 1,5 in
 *     price-cluster.js: SMA50/100/200, R1/R2 1M, DeMark R1 1W). Weggelassen werden die rollierenden Hochs (H1M/H3M/H6M,
 *     52W-H, ATH, Donchian 20, oberes Bollinger-Band): Sie schliessen den heutigen Tag ein und liegen deshalb nie
 *     unter dem Kurs – das alte Hoch von gestern ist in den TV-Daten nicht mehr enthalten.
 *   · Gemeldet wird das höchste gebrochene Level.
 *   · Ein manuelles Level (`range_override.res`) zählt zuerst, wenn es zwischen Vortagesschluss und Kurs liegt.
 *   · Bruch = Kurs mehr als 0,5 % über dem Level (`BRK` wie in range-levels.js). Kurs = TV-Schluss.
 * So bleibt das Signal einen Handelstag stehen: am Abend des Ausbruchs und am Morgen danach (der TV-Schluss ist
 * dann noch der des Ausbruchstags), danach rechnet der neue Tag vom neuen Vortagesschluss.
 *
 * resBreak1d(c) → null | { lvl, prev, close, pct, label, manual }   (je Objekt gecacht, solange tv_data gleich ist)
 */

import { computePriceClusters, collectLevels } from './price-cluster.js?v=20260807a';
import { BRK } from './range-levels.js?v=20261104a';

const ROLLING = ['high_all', 'price_52_week_high', 'high_6m', 'high_3m', 'high_1m', 'high_20d', 'bb_upper'];
const SINGLE_W = 1.5;
const num = (v) => (v != null && Number.isFinite(+v) && +v > 0 ? +v : null);
const cache = new WeakMap();

export function resBreak1d(c) {
  const tv = c?.tv_data;
  if (!tv) return null;
  const hit = cache.get(c);
  if (hit && hit.tv === tv && hit.ov === c.range_override) return hit.v;
  const v = compute(c, tv);
  cache.set(c, { tv, ov: c.range_override, v });
  return v;
}

function compute(c, tv) {
  const close = num(tv.close), chg = Number(tv.change_1d);
  if (!close || !Number.isFinite(chg) || chg <= 0) return null;          // ohne Plus am Tag kein frischer Bruch
  const prev = close / (1 + chg / 100);
  const done = (lvl, label, manual) => (close > lvl * (1 + BRK) && lvl > prev
    ? { lvl, prev, close, pct: (close / lvl - 1) * 100, label, manual } : null);
  const man = num(c.range_override?.res);
  if (man && man > prev) { const m = done(man, 'manuelles Level', true); if (m) return m; }
  const y = { ...tv };
  for (const k of ROLLING) y[k] = null;
  const lv = [];
  for (const z of computePriceClusters(y, { refPrice: prev })?.clusters ?? []) {
    if (z.side === 'res') lv.push({ p: z.mid, label: z.members.map((m) => m.label).join(' · ') });
  }
  for (const l of collectLevels(y)) if (l.w >= SINGLE_W && l.price > prev) lv.push({ p: l.price, label: l.label });
  const broken = lv.filter((l) => close > l.p * (1 + BRK)).sort((a, b) => b.p - a.p)[0];
  return broken ? done(broken.p, broken.label, false) : null;
}
