/* Vortagszustand des Monitor-Laufs (reine Logik, seit 22.12.2026).
 *
 * Die Tagesreihe `tv_data.snapshot` trägt je Eintrag `d` = UTC-Datum des Abrufs. Der Monitor läuft meist nach
 * Mitternacht UTC, sein eigener Stand landete deshalb unter dem Folgetag, und nach einem Wochenende (oder
 * Feiertag) fehlte der letzte Handelstag im Zustand. Dann gewann ein Bucket-Refresh, der während des US-Handels
 * lief, und Score-Deltas, MACD-Dreher und SMA-Kreuzungen rechneten gegen einen Kurs mitten im Handel
 * (Bericht 21.12.2026: 63 von 660 Score-Deltas passten zum Freitag).
 *
 * Regel: Der Monitor-Zustand ist nach Handelstag beschriftet und gilt als Schlussstand. Einträge am oder nach dem
 * aktuellen Handelstag fallen vor der Rechnung weg (der frische Abruf ersetzt sie), so ist der Vortag in `derive`
 * immer der Schluss des letzten berichteten Handelstags.
 */

export const SNAPSHOT_MAX = 5;          // wie tv-enrichment.js
export const SNAP_LABEL = 'trading_day';

export const dayOf = (s) => s?.d ?? (s?.at ? String(s.at).slice(0, 10) : null);

/** Alter Zustand (UTC-Datum): neuesten Eintrag je Titel auf den berichteten Handelstag umbeschriften. */
export function normalizeState(state) {
  const snaps = state?.snapshots ?? {};
  if (state?.snapshot_label === SNAP_LABEL || !state?.report_day) return snaps;
  const out = {};
  for (const [id, list] of Object.entries(snaps)) {
    if (!Array.isArray(list) || !list.length) continue;
    const [head, ...rest] = list;
    out[id] = dayOf(head) > state.report_day
      ? [{ ...head, d: state.report_day }, ...rest.filter((s) => dayOf(s) !== state.report_day)]
      : list;
  }
  return out;
}

/** Tagesreihe aus Monitor-Zustand (a, gewinnt) und Kandidaten-Blob (b) vereinen, nur Tage vor `tradingDay`. */
export function mergeSnapshots(a, b, tradingDay) {
  const byDay = new Map();
  for (const s of [...(b ?? []), ...(a ?? [])]) {
    const d = dayOf(s);
    if (d && (!tradingDay || d < tradingDay)) byDay.set(d, s);
  }
  return [...byDay.entries()].sort((x, y) => (x[0] < y[0] ? 1 : -1)).map(([, s]) => s).slice(0, SNAPSHOT_MAX);
}

/** Zu speichernder Zustand eines Titels: frischer Stand unter dem Handelstag, davor nur ältere Tage. */
export function stateSeries(snapshot, tradingDay) {
  if (!Array.isArray(snapshot) || !snapshot.length) return null;
  const [head, ...rest] = snapshot;
  return [{ ...head, d: tradingDay }, ...rest.filter((s) => dayOf(s) < tradingDay)].slice(0, SNAPSHOT_MAX);
}
