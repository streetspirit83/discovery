/**
 * Zieländerung der Analysten (seit 24.12.2026), nur Zusatzinfo: Wie stark hat sich das Ø-Kursziel seit einigen Wochen verändert,
 * verglichen mit dem Kurs? Der Scanner kennt keine alten Ziele, deshalb schreibt jede TV-Aktualisierung höchstens einmal je
 * Woche einen Stand mit: `tv_data.pt_hist` = [[Tag, Ø-Ziel, Schlusskurs], …], neueste zuerst, höchstens 15 (rund 3 Monate).
 * Beide Werte in derselben Einheit; Aktiensplits heben sich im Vergleich Ziel gegen Kurs auf.
 */
const DAY = 864e5, MAX = 15, STEP = 7, MIN_AGE = 28, MAX_AGE = 100;
const days = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / DAY);

export function upsertPtHist(hist, pt, close, day) {
  const list = Array.isArray(hist) ? hist.filter((x) => Array.isArray(x) && days(day, x[0]) <= MAX_AGE + STEP) : [];
  if (!(pt > 0) || !(close > 0)) return list;
  if (list.length && days(day, list[0][0]) < STEP) return list;
  return [[day, +(+pt).toPrecision(6), +(+close).toPrecision(6)], ...list].slice(0, MAX);
}

/** { pt, price, diff, days } in % (diff = Prozentpunkte) oder null, solange der älteste Stand jünger als 4 Wochen ist. */
export function ptDrift(tv, now = new Date()) {
  const pt = tv?.pt_average, close = tv?.close, today = now.toISOString().slice(0, 10);
  const old = (tv?.pt_hist ?? []).filter((x) => { const d = days(today, x[0]); return d >= MIN_AGE && d <= MAX_AGE; }).at(-1);
  if (!old || !(pt > 0) || !(close > 0)) return null;
  const a = (pt / old[1] - 1) * 100, b = (close / old[2] - 1) * 100;
  return { pt: a, price: b, diff: a - b, days: days(today, old[0]) };
}
