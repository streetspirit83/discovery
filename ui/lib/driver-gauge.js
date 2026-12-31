/**
 * Treiber-Skala (seit 31.12.2026, Vorgabe David): ein Treiber je Feld, mehrere nebeneinander in einer Zeile. Name · kurze Schiene mit Punkt · ein Wort.
 * Der Punkt zeigt, wo der Wert liegt (links wenig, rechts viel), die Farbe, ob er für den Kurs günstig oder heikel war. Reine Anzeige, zählt nirgends mit.
 * Neuer Treiber: Funktion, die { label, pos: 0…1, word, tone: 'pos'|'warn'|'muted', gl: Glossar-ID, title } liefert, und in `driversOf` eintragen.
 */
import { newScores } from './new-scores.js?v=20261225c';
import { volumeRead } from './chart-patterns.js?v=20261231zc';
import { formationOf } from './formation-store.js?v=20261231zc';

export const SHORT = { low: 20, high: 80, strong: 67, weak: 33, maxAge: 45 };
const clamp = (v) => Math.max(0, Math.min(1, v)), de = (v) => v.toFixed(1).replace('.', ',');

/**
 * Leerverkäufe eines US-Titels aus `c.short` { pct: Rang 0–100 unter den großen US-Aktien, dtc: Bestand ÷ Tagesumsatz, date } (tools/formations/short.mjs).
 * Gemessen (tools/backtest/shorts): starke Aktie mit wenig = günstig; viel bei starker oder schwacher Aktie = heikel. Sonst nur die Menge.
 */
export function shortGauge(c, now = Date.now()) {
  const s = c?.short; if (!(s?.pct >= 0) || !((now - Date.parse(`${s.date}T00:00:00Z`)) / 864e5 <= SHORT.maxAge)) return null;
  const m = newScores(c).score, mom = m?.proxy ? null : m?.momentum ?? null, low = s.pct <= SHORT.low, high = s.pct >= SHORT.high;
  const good = low && mom >= SHORT.strong, bad = high && mom != null && (mom >= SHORT.strong || mom <= SHORT.weak), amount = low ? 'wenig' : high ? 'viel' : 'üblich';
  return { label: 'Leerverkäufe', pos: s.pct / 100, word: good ? 'günstig' : bad ? 'heikel' : amount, tone: good ? 'pos' : bad ? 'warn' : 'muted', gl: 'leerverkauf',
    title: `Leerverkäufe ${amount}: ${de(s.dtc)} Tagesumsätze, mehr als bei ${s.pct} % der großen US-Aktien, Stand ${s.date.split('-').reverse().join('.')}` };
}
/** Volumen am Ausbruchstag, Schiene von 0,5- bis 5-fach (logarithmisch). */
export function volumeGauge(x) {
  const v = volumeRead(x); if (!v) return null;
  return { label: 'Volumen', pos: clamp(Math.log(x.vol / 0.5) / Math.log(10)), word: v.word, tone: v.tone, gl: 'form_break', title: `${v.text} am Ausbruchstag` };
}
export const driversOf = (c) => [shortGauge(c), volumeGauge(formationOf(c)?.best)].filter(Boolean);

/** Eine Zeile mit allen Treibern, leer ohne Treiber. */
export const gaugeRow = (list) => (!list.length ? '' : `<div class="dg-row">${list.map((g) => `<button type="button" class="dg" data-gl="${g.gl}" title="${g.title}" aria-label="${g.title}: ${g.word}. Im Glossar öffnen"><span>${g.label}</span><svg viewBox="6 0 36 10" aria-hidden="true"><path d="M8 5H40"/><path d="M24 3v4"/><circle cx="${(10 + 28 * clamp(g.pos)).toFixed(1)}" cy="5" r="3.5" class="dg-${g.tone}"/></svg><b class="dg-${g.tone}">${g.word}</b></button>`).join('')}</div>`);
