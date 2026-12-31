/**
 * Maßgebliches charttechnisches Signal eines Titels für die Karten der Liste (seit 31.12.2026, Vorgabe David) — reine Logik, reine Anzeige.
 *
 * Reihenfolge, nur das erste zählt:
 *   1. Ausbruch aus einer Chartformation (`formationOf`: eigene Kerzen oder Nachtlauf, höchstens CP.fresh Handelstage alt)
 *   2. Wechsel der Trend-Ampel (`trendLight().fresh`)
 *   3. Kurs kreuzt die SMA200 (`tv_data.sma_hist`)
 * Ohne frisches Signal: Formation im Aufbau oder Fehlausbruch, dann `dir` 0 (kein Farbband).
 * Das Alter zählt bis zum letzten Kurs der App: Sind die Kerzen älter, kommen die Werktage dazwischen dazu. Nicht im Rückblick geprüft.
 */
import { CP } from './chart-patterns.js?v=20261231zc';
import { formationOf } from './formation-store.js?v=20261231zc';
import { trendLight, TL_STATE } from './trend-light.js?v=20261229c';

const DAY = 864e5, num = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null), ms = (d) => Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`);
/** Werktage nach `a` bis einschließlich `b` (Feiertage zählen mit). */
export function weekdaysAfter(a, b) {
  let n = 0;
  for (let t = ms(a) + DAY; t <= ms(b); t += DAY) if (new Date(t).getUTCDay() % 6) n++;
  return n;
}
/** Kreuzung der SMA200: { dir, ago } oder null. `hist` = [Tag, 20, 50, 100, 200, Schluss], neueste zuerst. */
export function cross200At(hist, days = CP.fresh) {
  const s = (Array.isArray(hist) ? hist : []).slice(0, days + 2).map((r) => (num(r?.[4]) && num(r[5]) ? Math.sign(r[5] - r[4]) : 0));
  if (!s[0]) return null;
  const k = s.findIndex((x) => x === -s[0]);
  return k < 0 ? null : { dir: s[0], ago: k - 1 };
}
const LIGHT = { up: 'Aufwärtstrend beginnt', up_risk: 'Aufwärtstrend droht zu kippen', down_turn: 'Abwärtstrend könnte drehen', down: 'Abwärtstrend beginnt' };

/** { kind: 'form'|'light'|'sma'|'build'|'failed', dir: 1|-1|0, ago, icon, text, goal } oder null. `goal` = Ziel der Formation in % zum letzten Kerzenschluss. */
export function cardSignal(c, now = Date.now()) {
  const tv = c?.tv_data, fo = formationOf(c, now), x = fo?.best;
  if (x && x.state !== 'forming') {
    const day = tv?.bar_day, ago = x.ago + (day ? weekdaysAfter(fo.date, day) : 0), dir = x.state === 'up' ? 1 : x.state === 'down' ? -1 : 0;
    if (dir && ago <= CP.fresh) return { kind: 'form', dir, ago, icon: x.kind, slope: x.key, text: `Ausbruch nach ${dir > 0 ? 'oben' : 'unten'}: ${x.name}`, goal: x.goal ? (x.goal / fo.close - 1) * 100 : null, hit: !!x.hit };
  }
  const l = trendLight(c, now), turn = l?.fresh ? Math.sign(TL_STATE[l.key].rank - TL_STATE[l.prev].rank) : 0;
  if (turn) return { kind: 'light', dir: turn, ago: l.since, icon: 'light', text: LIGHT[l.key] ?? (turn > 0 ? 'Abwärtstrend beendet' : 'Aufwärtstrend beendet') };
  const k = cross200At(tv?.sma_hist);
  if (k) return { kind: 'sma', dir: k.dir, ago: k.ago, icon: 'sma', text: k.dir > 0 ? 'Kurs steigt über die SMA200' : 'Kurs fällt unter die SMA200' };
  if (x?.state === 'forming') return { kind: 'build', dir: 0, ago: null, icon: x.kind, slope: x.key, text: `${x.name} im Aufbau` };
  if (x?.state === 'failed') return { kind: 'failed', dir: 0, ago: x.ago, icon: x.kind, slope: x.key, text: `${x.name}: Fehlausbruch` };
  return null;
}
/** Sortierwert: absteigend frische Signale nach oben zuerst, aufsteigend frische nach unten zuerst. */
export function cardSignalSort(c) {
  const s = cardSignal(c);
  return !s ? null : s.dir > 0 ? 300 - s.ago : s.dir < 0 ? s.ago : s.kind === 'build' ? 200 : 100;
}
export const agoText = (n) => (n === 0 ? 'neu' : `vor ${n} T`);
